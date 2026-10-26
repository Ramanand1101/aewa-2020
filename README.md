# NSCT Website — nsctup.com

Rebuild of National Self Care Team's website, split into two independent projects in
this one folder:

```
nsct-app/
  backend/    → Express + MongoDB + Cloudinary REST API   (deploy on Render/Railway)
  frontend/   → Next.js (UI only, no secrets)              (deploy on Vercel)
```

They talk to each other over plain HTTP — the frontend never touches MongoDB or
Cloudinary directly, only the backend's REST API. This means you can:
- redeploy/scale each one independently
- reuse the same backend for a future mobile app
- keep all DB/Cloudinary secrets only on the backend, never shipped to the browser

## Quick start (local development)

Open two terminals.

**Terminal 1 — backend**
```bash
cd backend
npm install
cp .env.example .env      # then fill in MONGODB_URI, JWT_SECRET, Cloudinary keys
npm run seed               # creates a super_admin login, password printed once to the console
npm run dev                 # http://localhost:5000
```

**Terminal 2 — frontend**
```bash
cd frontend
npm install
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:5000
npm run dev                   # http://localhost:3001
```

Open http://localhost:3001 — register a member, log in, upload a profile photo (goes to
Cloudinary), check the admin panel at `/admin` after logging in as the seeded admin.

## Deploying to nsctup.com
1. **Backend** → Render or Railway (Node web service). Build: `npm install`. Start:
   `npm start`. Set the same env vars as `.env.example`, plus `CORS_ORIGINS` including
   your live frontend domain.
2. **Frontend** → Vercel. Set `NEXT_PUBLIC_API_URL` to the deployed backend's URL.
3. Point `nsctup.com` (and `www.nsctup.com`) at the Vercel deployment in your domain's
   DNS settings.

Full details, API endpoint list, and "what to build next" notes are in each project's
own `README.md`.
