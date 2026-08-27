# NSCT Frontend — Next.js

Pure frontend for nsctup.com. Talks to the `nsct-backend` Express API over HTTP —
no database or server secrets live in this project, so it's safe to deploy on Vercel.

## Pages
Home, About, User's List, Sahyog List, Kanyadan, Vyawastha Shulk, Niyamawali, Contact,
Login, Register, Dashboard (member profile + Cloudinary photo upload), Admin (member
approval panel).

## 1. Install
```bash
npm install
```

## 2. Environment variables
Copy `.env.example` to `.env.local`:
```
NEXT_PUBLIC_API_URL=http://localhost:5000   # or your deployed backend URL
```

## 3. Run locally
Make sure `nsct-backend` is running first (see its own README), then:
```bash
npm run dev
```
Visit http://localhost:3001

## 4. Deploy
- Push to GitHub, import into **Vercel**.
- Set `NEXT_PUBLIC_API_URL` in Vercel's Project Settings → Environment Variables to your
  deployed backend's URL (e.g. `https://nsct-backend.onrender.com`).
- Point `nsctup.com` at the Vercel deployment.

## How auth works here
Since frontend and backend are on different origins/domains, login/register store the
JWT returned by the backend in `localStorage` (see `src/lib/api.js`). Every subsequent
request attaches it as `Authorization: Bearer <token>`. Dashboard/Admin pages are client
components that check for a token on mount and redirect to `/login` if missing or invalid.

## Folder structure
```
src/
  app/            → pages only (no API routes — those live in nsct-backend)
  components/     → Navbar, Footer, forms, upload widget
  lib/api.js      → fetch wrapper + JWT/session helpers
```
