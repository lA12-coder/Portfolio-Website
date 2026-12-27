# Lidet Admassu — Portfolio

Personal site for **Lidet Admassu**, a software engineer and penetration tester based in Addis Ababa. It is a React SPA with an Express + tRPC API, Firebase for content, username and password admin access, and a RAG chat over resume/knowledge-base chunks.

## Features

- Full-screen one-page portfolio with a 3D background and an icon dock that groups the sections: About, Development, Security, Career, Work, Blog, Contact (blog articles have their own pages)
- Admin dashboard (`/admin`) for projects, skills, experience, certificates, blog, testimonials, contacts, RAG chunks, and chat logs
- Contact form, testimonials/feedback, and newsletter signup
- Floating AI chat with embedding search (Groq + Hugging Face)
- Resume download and a job-description match analyzer
- Google Sheets backup of portfolio data, resume PDF, and uploaded images, used automatically if Neon is unavailable
- Dark/light theme, SEO tags, sitemap, and `robots.txt`

## Stack

| Layer | Tech |
| --- | --- |
| Frontend | React 19, Vite, Tailwind, Wouter, tRPC client |
| Backend | Express, tRPC, TypeScript |
| Database | Firebase Firestore |
| File storage | Firebase Storage |
| Auth | Username and password + JWT cookie |
| AI | Groq (chat), Hugging Face (embeddings) |

Recommended runtime: **Node.js 24.x** and **pnpm 10.x**.

## Project layout

```txt
client/     React app (pages, UI, tRPC hooks)
server/     Express + tRPC API and Firebase access
shared/     Types and constants used by both sides
scripts/    One-time Postgres → Firebase migration
```

## Local setup

1. Clone the repo and install dependencies:

```bash
pnpm install
```

2. Copy or edit `.env` in the project root. At minimum set:

```txt
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_CLIENT_EMAIL=your-service-account@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_STORAGE_BUCKET=your-firebase-project-id.appspot.com
JWT_SECRET=a-long-random-secret
ADMIN_USERNAME=your-admin-username
ADMIN_PASSWORD=your-admin-password
```

You can also paste the full service-account JSON into `FIREBASE_SERVICE_ACCOUNT_JSON`.

Leave `VITE_API_URL` empty locally so the Vite-served app talks to the same origin.

Firebase setup: create a project, enable Cloud Firestore and Storage, then generate a service-account key from Project settings → Service accounts.

3. Start the dev server:

```bash
pnpm dev
```

The app is at [http://localhost:3000](http://localhost:3000). Sign in at `/admin` with `ADMIN_USERNAME` and `ADMIN_PASSWORD`.

Optional:

- `GROQ_API_KEY` and `HUGGINGFACE_API_KEY` — AI chat / RAG
- SMTP variables — contact and newsletter email
- `POSTGRES_URL` — only if you are migrating old Postgres data
- Google Sheets backup variables — keep a private copy of the database and serve from it if Neon is down

### Google Sheets backup

The backend can copy every database table, including the resume PDF and image data URLs, into a private Google Sheet. If Neon is unavailable, the API reads and writes that sheet instead. When Neon comes back, pending sheet writes are restored first, then the sheet is refreshed.

1. In Google Cloud, enable the Google Sheets API and Google Drive API.
2. Create a service account and download its JSON key.
3. Put either the full JSON in `GOOGLE_SERVICE_ACCOUNT_JSON`, or set `GOOGLE_SHEETS_CLIENT_EMAIL` and `GOOGLE_SHEETS_PRIVATE_KEY`.
4. Run `pnpm run backup:sheets`. If `GOOGLE_SHEETS_SPREADSHEET_ID` is empty, the script creates a spreadsheet and shares it with `ADMIN_GOOGLE_EMAIL`.
5. Copy the printed spreadsheet ID into `GOOGLE_SHEETS_SPREADSHEET_ID` on the Render backend.

Keep the spreadsheet private. It contains contact messages, newsletter emails, and chat logs.

## Scripts

```bash
pnpm dev              # development server (API + Vite)
pnpm test             # unit tests
pnpm run check        # TypeScript
pnpm run build        # client + server production build
pnpm start            # run the production server (serves the SPA)
pnpm run db:push      # verify the Firebase connection
pnpm run db:migrate   # copy Postgres data into Firestore
pnpm run backup:sheets # copy Neon data into the Google Sheets backup
```

### Postgres → Firebase (optional)

If you still have the previous PostgreSQL database:

```bash
POSTGRES_URL='postgresql://user:password@host:port/database' \
pnpm run db:migrate
```

## Deployment

Production is split:

- Frontend → Vercel
- Backend → Render (or Railway / Fly.io)
- Database → Firebase Firestore
- Files → Firebase Storage

Set `VITE_API_URL` on the frontend to the backend origin, and `FRONTEND_URL` / `CORS_ORIGINS` on the backend to the frontend origin.

Full platform settings, env vars, and troubleshooting: **[DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)**.

## License

MIT
