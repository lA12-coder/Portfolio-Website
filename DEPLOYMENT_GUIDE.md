# Deployment Guide

This project is configured for independent deployments:

- Frontend: Vercel
- Backend API: Render, Railway, Fly.io, or another Node server host
- Database: Firebase Firestore
- Files: Firebase Storage

The frontend must know the backend URL through `VITE_API_URL`. The backend must allow the frontend origin through `FRONTEND_URL` and `CORS_ORIGINS`.

## Architecture

```txt
Browser
  -> Frontend on Vercel
  -> Backend API on Render/Railway
  -> Firebase Firestore / Storage
```

Important runtime URLs:

```txt
Frontend URL: https://your-frontend.vercel.app
Backend URL:  https://your-backend.onrender.com
tRPC API:     https://your-backend.onrender.com/api/trpc
Health API:   https://your-backend.onrender.com/api/health
Admin URL:    https://your-frontend.vercel.app/admin
```

## Required Versions

Recommended:

```txt
Node.js: 24.x
pnpm: 10.x
```

The project currently uses `pnpm` and ESM modules.

## Local Pre-Deployment Checks

Run these before deploying:

```bash
pnpm install
pnpm run check
pnpm run build:client
pnpm run build:backend
```

Optional Firebase connection check:

```bash
pnpm run db:push
```

Only run `db:push` against the Firebase project you intend to use.

## Frontend Deployment: Vercel

Import the GitHub repository into Vercel and use these settings.

### Build and Output Settings

```txt
Framework Preset: Vite
Install Command: pnpm install --frozen-lockfile
Build Command: pnpm run build:client
Output Directory: dist/public
Root Directory: ./
```

The repository includes [vercel.json](./vercel.json), which keeps Vercel frontend-only and sends all non-file routes to `index.html` for the React SPA. This is required for direct visits to client-side routes such as `/admin`, `/blog`, and `/blog/my-post`.

### Vercel Environment Variables

Set these in Vercel Project Settings -> Environment Variables.

Required:

```txt
VITE_API_URL=https://your-backend.onrender.com
VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
PUBLIC_SITE_URL=https://your-frontend.vercel.app
```

Optional analytics:

```txt
VITE_ANALYTICS_ENDPOINT=https://cloud.umami.is/script.js
VITE_ANALYTICS_WEBSITE_ID=your-umami-website-id
```

Optional Google Maps frontend proxy settings:

```txt
VITE_FRONTEND_FORGE_API_URL=your-forge-proxy-url
VITE_FRONTEND_FORGE_API_KEY=your-forge-public-key
```

Do not set these on Vercel:

```txt
FIREBASE_PRIVATE_KEY
FIREBASE_SERVICE_ACCOUNT_JSON
FIREBASE_CLIENT_EMAIL
DATABASE_URL
GOOGLE_SERVICE_ACCOUNT_JSON
GOOGLE_SHEETS_PRIVATE_KEY
JWT_SECRET
GOOGLE_CLIENT_SECRET
GROQ_API_KEY
HUGGINGFACE_API_KEY
SMTP_PASSWORD
NODE_ENV
```

`VITE_*` variables are bundled into browser JavaScript. Never put private secrets in `VITE_*`.

## Backend Deployment: Render

Create a new Render Web Service from the same GitHub repository.

### Render Service Settings

```txt
Environment: Node
Region: choose closest to your users/database
Branch: main
Root Directory: ./
Build Command: pnpm install --frozen-lockfile && pnpm run build:backend
Start Command: pnpm run start:backend
Health Check Path: /api/health
Auto Deploy: Yes
```

If Render asks for a Node version, set:

```txt
NODE_VERSION=24
```

Render automatically provides `PORT`. Do not hard-code the backend port in production.

### Render Environment Variables

Required core variables:

```txt
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_CLIENT_EMAIL=your-service-account@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_STORAGE_BUCKET=your-firebase-project-id.appspot.com
JWT_SECRET=generate-a-long-random-secret
FRONTEND_URL=https://your-frontend.vercel.app
CORS_ORIGINS=https://your-frontend.vercel.app
PUBLIC_SITE_URL=https://your-frontend.vercel.app
```

Admin sign-in:

```txt
ADMIN_USERNAME=your-admin-username
ADMIN_PASSWORD=your-admin-password
```

AI chat and RAG:

```txt
GROQ_API_URL=https://api.groq.com/openai/v1
GROQ_API_KEY=your-groq-api-key
GROQ_MODEL=llama-3.3-70b-versatile
HUGGINGFACE_API_KEY=your-huggingface-api-key
HUGGINGFACE_EMBEDDING_MODEL=sentence-transformers/all-MiniLM-L6-v2
HUGGINGFACE_EMBEDDING_URL=https://api-inference.huggingface.co/models/sentence-transformers/all-MiniLM-L6-v2
```

Weather:

```txt
OPENWEATHER_API_KEY=your-openweather-api-key
```

Email/contact/newsletter notifications:

```txt
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-email-app-password
EMAIL_FROM=your-email@gmail.com
CONTACT_EMAIL_TO=recipient@example.com
```

Optional Manus/Forge integrations:

```txt
BUILT_IN_FORGE_API_URL=your-forge-api-url
BUILT_IN_FORGE_API_KEY=your-forge-api-key
```

Backend-only production flag:

```txt
SERVE_STATIC_FRONTEND=false
```

Google Sheets backup, used when Neon is unavailable:

```txt
GOOGLE_SERVICE_ACCOUNT_JSON={"client_email":"...","private_key":"..."}
GOOGLE_SHEETS_SPREADSHEET_ID=your-private-spreadsheet-id
```

You can set `GOOGLE_SHEETS_CLIENT_EMAIL` and `GOOGLE_SHEETS_PRIVATE_KEY` instead of the JSON blob. Share the spreadsheet with the service-account email as Editor, keep it private, and do not add these values on Vercel.

Do not set `NODE_ENV` manually unless the platform requires it. The `start:backend` script already runs the server in production mode.

## Backend Deployment: Railway Alternative

Create a Railway service from the GitHub repository.

Use these commands:

```txt
Build Command: pnpm install --frozen-lockfile && pnpm run build:backend
Start Command: pnpm run start:backend
```

Set the same backend environment variables listed in the Render section.

Health endpoint:

```txt
/api/health
```

## Database Setup

Use [Firebase](https://console.firebase.google.com).

1. Create a Firebase project.
2. Enable **Cloud Firestore** in production or test mode.
3. Enable **Storage** for resume PDFs and uploaded images.
4. Open **Project settings -> Service accounts** and generate a new private key.
5. Copy `project_id`, `client_email`, and `private_key` into the backend environment variables.

Set the backend environment variables:

```txt
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_CLIENT_EMAIL=your-service-account@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_STORAGE_BUCKET=your-firebase-project-id.appspot.com
```

`FIREBASE_SERVICE_ACCOUNT_JSON` can hold the full downloaded JSON instead of the separate fields.

Then verify the connection from your local machine or a deployment shell:

```bash
pnpm run db:push
```

### Copy existing Postgres data

If you still have the old PostgreSQL database:

```bash
POSTGRES_URL='postgresql://user:password@host:port/database' \
pnpm run db:migrate
```

This copies each collection, preserves numeric IDs, and advances Firestore counters so new rows do not collide.

## Admin Sign-In

Set `ADMIN_USERNAME` and `ADMIN_PASSWORD` on the backend. Open `/admin` and sign in with those values.

## CORS and Cookies

Because frontend and backend are on different domains, the backend must allow the frontend origin.

Set on backend:

```txt
FRONTEND_URL=https://your-frontend.vercel.app
CORS_ORIGINS=https://your-frontend.vercel.app
```

For a custom domain:

```txt
FRONTEND_URL=https://lidetadmassu.dev
CORS_ORIGINS=https://lidetadmassu.dev,https://your-frontend.vercel.app
PUBLIC_SITE_URL=https://lidetadmassu.dev
```

The frontend sends API requests with credentials enabled, so the backend CORS configuration must allow credentials.

## Custom Domain Setup

If your public site is:

```txt
https://lidetadmassu.dev
```

Set on Vercel:

```txt
PUBLIC_SITE_URL=https://lidetadmassu.dev
VITE_API_URL=https://your-backend.onrender.com
```

Set on backend:

```txt
PUBLIC_SITE_URL=https://lidetadmassu.dev
FRONTEND_URL=https://lidetadmassu.dev
CORS_ORIGINS=https://lidetadmassu.dev,https://your-frontend.vercel.app
```

## Post-Deployment Verification

After backend deploy:

```txt
https://your-backend.onrender.com/api/health
```

Expected:

```json
{
  "ok": true,
  "service": "lidet-portfolio-api"
}
```

After frontend deploy, open browser DevTools -> Network and confirm:

```txt
GET/POST https://your-backend.onrender.com/api/trpc/...
```

No API request should go to:

```txt
https://your-frontend.vercel.app/api/trpc
```

Also test direct SPA routes in a fresh tab:

```txt
https://your-frontend.vercel.app/admin
https://your-frontend.vercel.app/blog
```

Test these flows:

- Home page loads
- Projects, skills, certificates, blog posts, and testimonials fetch
- Contact form submits
- Newsletter subscribe works
- AI chat works
- Admin login accepts the configured username and password
- Admin image uploads work
- Uploaded images display from backend URLs

## Troubleshooting

### `Unexpected token '<', "<!doctype "... is not valid JSON`

The frontend is calling the frontend domain instead of the backend.

Fix:

```txt
VITE_API_URL=https://your-backend.onrender.com
```

Then redeploy the frontend.

### `Unexpected token 'A', "A server e"... is not valid JSON`

The backend returned a platform error page.

Fix:

- Check backend deployment logs.
- Confirm `pnpm run build:backend` succeeds.
- Confirm `pnpm run start:backend` is the start command.
- Confirm required backend env vars are set.

### CORS Error

Fix backend env:

```txt
FRONTEND_URL=https://your-frontend.vercel.app
CORS_ORIGINS=https://your-frontend.vercel.app
```

Redeploy backend.

### Admin Sign-In Fails

Confirm the backend has `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and `JWT_SECRET`. Restart or redeploy the backend after changing those values.

### Database Queries Return Empty Arrays

Check:

```txt
FIREBASE_PROJECT_ID
FIREBASE_CLIENT_EMAIL
FIREBASE_PRIVATE_KEY
FIREBASE_STORAGE_BUCKET
pnpm run db:push
```

Confirm the service account belongs to the same Firebase project, Firestore and Storage are enabled, and the private key still contains the original line breaks.

Also confirm the deployed backend is using the same Firebase project where you added content.

### Uploaded Images Do Not Show

New uploaded project, blog, and certificate images are stored in Firebase Storage, and the matching Firestore record keeps a `/api/files/...` URL. After choosing an image in the admin dashboard, save the project, blog post, or certificate so the file is written to Firebase.

Older records that still point to `/uploads/...` may fail after redeploys on hosts with ephemeral filesystems. Re-upload and save those images once so they are stored in Firebase.

## Security Notes

Never expose these in frontend/Vercel `VITE_*` variables:

```txt
FIREBASE_PRIVATE_KEY
FIREBASE_SERVICE_ACCOUNT_JSON
FIREBASE_CLIENT_EMAIL
DATABASE_URL
GOOGLE_SERVICE_ACCOUNT_JSON
GOOGLE_SHEETS_PRIVATE_KEY
JWT_SECRET
GOOGLE_CLIENT_SECRET
GROQ_API_KEY
HUGGINGFACE_API_KEY
SMTP_PASSWORD
OPENWEATHER_API_KEY
```

If any private key or password was pasted into chat, committed to Git, or exposed in build logs, rotate it before production launch.

Keep `.env` local-only and do not commit it.
