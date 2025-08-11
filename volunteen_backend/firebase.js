// Helper to initialize Firebase Admin SDK using service account JSON from env
const admin = require('firebase-admin');

function initFirebase() {
  if (admin.apps.length) return admin;
  let svc = {};
  try {
    svc = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}');
  } catch (e) {
    console.error('FIREBASE_SERVICE_ACCOUNT parsing failed. Make sure it is valid JSON.');
    throw e;
  }
  if (!svc || !svc.client_email) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is missing or invalid.');
  }
  admin.initializeApp({
    credential: admin.credential.cert(svc)
  });
  return admin;
}

module.exports = { initFirebase };
