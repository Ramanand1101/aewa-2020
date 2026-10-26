# NSCT Backend — Express + MongoDB + Cloudinary

REST API for nsctup.com. Deploy separately from the frontend (Render, Railway,
or a VPS all work well for a plain Express app).

## Endpoints
```
POST   /api/auth/register        register a member, returns { token, user }
POST   /api/auth/login           login, returns { token, user }
GET    /api/auth/me              current user (requires Authorization header)

GET    /api/users                public member directory (?category&district&q&page)
GET    /api/users/:id            single member (public fields)
PATCH  /api/users/:id            update self, or admin updates anyone
POST   /api/users                admin-only: create a member directly
GET    /api/users/admin/pending  admin-only: members awaiting approval
GET    /api/users/admin/summary  admin-only: active/pending counts

GET    /api/sahyog               public transparency list of assistance disbursed
POST   /api/sahyog                admin-only: add a record

GET    /api/kanyadan             kanyadan applications (own, or all if admin)
POST   /api/kanyadan             submit an application (requires login)
PATCH  /api/kanyadan/:id         admin-only: update application status

POST   /api/contact              public contact form submission

POST   /api/upload               requires login: uploads a base64 image to Cloudinary

GET    /api/stats                public category counts (A/B/C/D) for the home page
GET    /health                   uptime check
```

Every protected route expects `Authorization: Bearer <token>`.

## 1. Install
```bash
npm install
```

## 2. Environment variables
Copy `.env.example` to `.env` and fill in:
- `MONGODB_URI` — from MongoDB Atlas
- `JWT_SECRET` — any long random string
- `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` — from your
  Cloudinary dashboard
- `CORS_ORIGINS` — comma-separated list of frontend URLs allowed to call this API
  (include your local `http://localhost:3001` and your production frontend domain)

## 3. Seed an admin account
```bash
npm run seed
```
Creates a `super_admin` account and prints a one-time random password to the
console — set `ADMIN_SEED_PASSWORD` first if you want to choose it yourself.
Change the password immediately after first login either way.

## 4. Run locally
```bash
npm run dev
```
Runs on http://localhost:5000 (or `PORT` from `.env`).

## 5. Deploy
- Push to GitHub.
- Import into **Render** or **Railway** as a Node web service.
- Build command: `npm install`. Start command: `npm start`.
- Add all the same environment variables there.
- Copy the deployed URL (e.g. `https://nsct-backend.onrender.com`) into the frontend's
  `NEXT_PUBLIC_API_URL`.

## Security notes already in place
- Passwords hashed with bcrypt, never stored or returned in plaintext.
- JWT-based auth, 30-day expiry.
- `helmet` for standard security headers, `cors` locked to `CORS_ORIGINS`.
- Rate limiting on `/api/auth/*` (50 requests / 15 min) to slow brute-force attempts.

## Recommended next steps
1. Payment gateway (Razorpay/Cashfree) for membership fees instead of manual bank
   transfer + screenshot.
2. SMS/WhatsApp OTP verification at registration.
3. "Forgot password" flow.
4. Scope `district_admin` role to only see/approve members in their own district
   (currently any district_admin can see all districts — add a `district` check in
   `users.routes.js`).
