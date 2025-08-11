const express = require('express');
const fetch = require('node-fetch');
const bodyParser = require('body-parser');
const cors = require('cors');
const dotenv = require('dotenv');
const { initFirebase } = require('./firebase');

dotenv.config();
const app = express();
app.use(cors());
app.use(bodyParser.json());

// Init Firebase Admin
let admin;
try {
  admin = initFirebase();
} catch (e) {
  console.error('Firebase init failed. Make sure FIREBASE_SERVICE_ACCOUNT env var is set.');
}
const db = admin ? admin.firestore() : null;

const VC_URL = process.env.VOLUNTEER_CONNECTOR_URL || 'https://www.volunteerconnector.org/api/search/';

// Helper to call Volunteer Connector
async function queryVolunteerConnector({ lat, lng, radius = 20, q = '' }) {
  // Volunteer Connector expects query params. We'll build a query string.
  const params = new URLSearchParams();
  if (lat) params.append('lat', lat);
  if (lng) params.append('lon', lng);
  if (radius) params.append('radius', radius);
  if (q) params.append('search_text', q);
  // Request JSON
  params.append('format', 'json');

  const url = VC_URL + '?' + params.toString();
  const res = await fetch(url);
  if (!res.ok) {
    const txt = await res.text();
    throw new Error('Volunteer Connector fetch failed: ' + res.status + ' ' + txt);
  }
  const json = await res.json();
  return json;
}

// Normalize entries from Volunteer Connector into our simple schema
function normalizeEntries(raw) {
  // Volunteer Connector returns a variety of structures. We defensively map fields.
  if (!Array.isArray(raw)) return [];
  return raw.map(item => {
    const id = item.id || item.event_id || item.opportunity_id || item.url || JSON.stringify(item).slice(0,40);
    const title = item.title || item.name || item.position || 'Volunteer Opportunity';
    let summary = item.description || item.summary || item.brief || '';
    if (typeof summary !== 'string') summary = JSON.stringify(summary).slice(0,300);
    const website = item.website || item.url || (item.organization && item.organization.website) || null;
    const org = (item.organization && (item.organization.name || item.organization.title)) || item.host || item.provider || null;
    const location = {
      city: item.city || item.location_city || (item.location && item.location.city) || null,
      state: item.state || item.location_state || (item.location && item.location.state) || null,
      lat: item.lat || (item.location && item.location.latitude) || null,
      lng: item.lon || item.lng || (item.location && item.location.longitude) || null,
    };
    return { id, title, summary, website, org, location, raw: item };
  });
}

// GET /api/opportunities?lat=&lng=&radius=&q=
app.get('/api/opportunities', async (req, res) => {
  const { lat, lng, radius = 20, q = '' } = req.query;
  if (!lat || !lng) return res.status(400).json({ error: 'lat & lng required' });
  try {
    const raw = await queryVolunteerConnector({ lat, lng, radius, q });
    const entries = normalizeEntries(raw);
    res.json({ results: entries });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// Middleware to verify Firebase ID token
async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.replace('Bearer ', '').trim();
  if (!token) return res.status(401).json({ error: 'Missing Authorization header with Bearer token' });
  try {
    const decoded = await admin.auth().verifyIdToken(token);
    req.uid = decoded.uid;
    next();
  } catch (e) {
    console.error('Token verification failed', e);
    return res.status(401).json({ error: 'Invalid auth token' });
  }
}

// POST /api/hours  (save a logged hour entry)
app.post('/api/hours', authenticate, async (req, res) => {
  if (!db) return res.status(500).json({ error: 'Firestore not initialized' });
  const uid = req.uid;
  const { opportunityId, date, hours, notes, title, org } = req.body;
  if (!opportunityId || !hours) return res.status(400).json({ error: 'opportunityId and hours required' });
  try {
    const doc = await db.collection('hours').add({
      uid,
      opportunityId,
      date: date || new Date().toISOString(),
      hours,
      notes: notes || null,
      title: title || null,
      org: org || null,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    res.json({ id: doc.id });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// GET /api/hours  (get logged hours for user)
app.get('/api/hours', authenticate, async (req, res) => {
  if (!db) return res.status(500).json({ error: 'Firestore not initialized' });
  const uid = req.uid;
  try {
    const snap = await db.collection('hours').where('uid','==',uid).orderBy('createdAt','desc').get();
    const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    res.json({ hours: items });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Server listening on port', PORT));
