# Volunteen Backend (Ready-to-run)

This Node.js + Express backend proxies the Volunteer Connector API for live volunteer opportunities and stores logged volunteer hours in **Firebase Firestore**. Authentication is validated with Firebase ID tokens (Firebase Authentication — Email/Password).

## What's included
- `index.js` — Express server with routes:
  - `GET /api/opportunities?lat=<lat>&lng=<lng>&radius=<km>&q=<keywords>` — proxies Volunteer Connector search
  - `POST /api/hours` — save a logged hour entry (requires Authorization: Bearer <Firebase ID token>)
  - `GET /api/hours` — get logged hours for authenticated user (requires Authorization header)
- `package.json` — dependencies and scripts
- `.env.example` — example environment variables

## Quick start (local)
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` -> `.env` and set values. You must **add a valid Firebase service account JSON** as the `FIREBASE_SERVICE_ACCOUNT` value (see below).
3. Start server:
   ```bash
   npm start
   ```

## Deploying to Replit (recommended for quick free hosting)
1. Create a new Replit Node.js project.
2. Upload the project files or `git clone` from your repo.
3. In Replit Secrets (environment variables) add:
   - `FIREBASE_SERVICE_ACCOUNT` : the full JSON of the Firebase service account (stringified, no newlines). Example: `{"type":"...","project_id":"...","private_key":"-----BEGIN PRIVATE KEY-----...","client_email":"..."}`
   - `VOLUNTEER_CONNECTOR_URL` : `https://www.volunteerconnector.org/api/search/`
   - `PORT` : leave empty (Replit sets it automatically) or set to `3000`.
4. Start the Replit. Your app will be available at the HTTPS URL provided by Replit.

## Firebase setup (step-by-step)
1. Go to https://console.firebase.google.com/ and create a new project (or use an existing one).
2. In **Authentication** -> **Sign-in method**, enable **Email/Password**.
3. In **Firestore Database**, create a database in **Production mode** (or test), and choose a location.
4. Create a **Service Account**:
   - In the Firebase Console, click the gear icon → Project settings → Service accounts.
   - Click "Generate new private key" — this downloads a JSON file.
   - Copy the entire JSON file contents and put it into the `FIREBASE_SERVICE_ACCOUNT` environment variable on Replit (stringified JSON). **Do not commit this file to version control.**
5. Firestore security rules (basic example — requires auth):
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /hours/{docId} {
         allow read, write: if request.auth != null && request.auth.uid == resource.data.uid || request.auth.uid == request.resource.data.uid;
       }
       match /{document=**} {
         allow read: if true;
       }
     }
   }
   ```
   Adjust rules for your needs.

## How frontend should authenticate and call backend
- Frontend (Expo/web) should sign in users using Firebase Auth (Email/Password).
- After login, obtain the Firebase ID token:
  ```js
  const idToken = await firebaseUser.getIdToken();
  ```
- Include it in API requests:
  ```
  Authorization: Bearer <idToken>
  ```
- Examples:
  - `GET /api/opportunities?lat=30.3&lng=-97.7&radius=20`
  - `POST /api/hours` body: `{ opportunityId, date, hours, notes, title, org }` with Authorization header.

## Notes & troubleshooting
- The backend verifies Firebase ID tokens using the Admin SDK — make sure the `FIREBASE_SERVICE_ACCOUNT` is valid.
- Volunteer Connector API is public; if it changes, you may need to update parsing logic in `index.js`.

---
If you want, I can also scaffold the Expo frontend that uses this backend. Say **"Start frontend"** when you want me to create the Expo project files and a simple React Native app.
