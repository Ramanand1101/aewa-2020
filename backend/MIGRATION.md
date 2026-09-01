# MongoDB → Supabase (Postgres) migration runbook

The backend now uses **Prisma + Postgres** and **Supabase Storage** instead of
Mongoose/MongoDB and Cloudinary. The frontend is unchanged.

## 1. Fill in `backend/.env`

```
DATABASE_URL   = Supabase "Transaction pooler" URI  (…:6543/postgres?pgbouncer=true)
DIRECT_URL     = Supabase "Direct connection" URI   (…:5432/postgres)
SUPABASE_URL   = https://usqenevlrzahgakyxwrb.supabase.co   (already set)
SUPABASE_SERVICE_KEY = Settings → API Keys → `service_role` secret
SUPABASE_BUCKET = aewa            (create this bucket, make it Public)
MONGODB_URI    = (kept only for the one-time data copy — delete after)
CLOUDINARY_*   = (kept only for the one-time asset copy — delete after)
```

Replace `[YOUR-PASSWORD]` in both DB URLs with your database password
(Supabase → Settings → Database → reset it if unknown).

## 2. Install + create the tables

```
cd backend
npm install
npx prisma db push          # creates every table in Supabase from schema.prisma
```

## 3. Copy the data

```
npm run migrate:data        # MongoDB  → Postgres   (idempotent, upserts by id)
```
Any rows it can't insert are listed at the end — check them.

## 4. Copy the images

```
# if any rows still use local "/uploads/..." paths, also set:
#   OLD_API_URL=https://your-old-backend-host
npm run migrate:assets      # Cloudinary / uploads → Supabase Storage, rewrites URLs
```

## 5. Run it

```
npm run dev
```
Smoke-test: login as admin, open every admin page, register a test member,
upload a gallery image, check the public homepage.

## 6. Cutover

- Set the same env vars on the backend host (Render/Railway/etc.).
- Deploy.
- Remove `MONGODB_URI`, `CLOUDINARY_*`, `mongoose`, `cloudinary` once happy.

## Rollback

The old MongoDB is untouched by this process. To roll back, redeploy the
previous commit and point `MONGODB_URI` back.
