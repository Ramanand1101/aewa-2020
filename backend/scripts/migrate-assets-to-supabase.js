/**
 * One-time asset migration: pull every image URL referenced in the database
 * (Cloudinary or old /uploads paths) into Supabase Storage and rewrite the
 * stored URL + publicId to point at the bucket.
 *
 * Run AFTER migrate:data:
 *   npm run migrate:assets
 *
 *   SUPABASE_URL, SUPABASE_SERVICE_KEY, SUPABASE_BUCKET — target
 *   OLD_API_URL — base URL of the still-running old backend, only needed if
 *                 any rows use relative "/uploads/..." paths (local storage).
 *
 * Idempotent: URLs already on the Supabase domain are left alone.
 */
require("dotenv").config();
const crypto = require("crypto");
const prisma = require("../src/prisma");
const { supabase, SUPABASE_BUCKET, supabaseConfigured } = require("../src/config/supabase");

const SB_PREFIX = "sb:";
const OLD_API_URL = (process.env.OLD_API_URL || "").replace(/\/+$/, "");
const EXT_BY_MIME = {
  "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png",
  "image/webp": "webp", "image/gif": "gif", "image/avif": "avif"
};

let moved = 0;
let skipped = 0;
const errors = [];

function isSupabaseUrl(u) {
  return u && process.env.SUPABASE_URL && u.startsWith(process.env.SUPABASE_URL);
}

function resolveUrl(u) {
  if (!u) return null;
  if (/^https?:\/\//i.test(u)) return u;
  if (u.startsWith("/uploads/")) {
    if (!OLD_API_URL) throw new Error(`relative path needs OLD_API_URL: ${u}`);
    return OLD_API_URL + u;
  }
  return null;
}

async function upload(url, folder, key) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download ${url} → ${res.status}`);
  const mime = (res.headers.get("content-type") || "image/jpeg").split(";")[0].toLowerCase();
  const ext = EXT_BY_MIME[mime] || "jpg";
  const buf = Buffer.from(await res.arrayBuffer());
  const path = `migrated/${folder}/${key}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  const { error } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .upload(path, buf, { contentType: mime, upsert: true });
  if (error) throw new Error(`upload ${path} → ${error.message}`);
  const { data } = supabase.storage.from(SUPABASE_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, publicId: SB_PREFIX + path };
}

// Move one image field on one row. `fields` = { url: "imageUrl", pid: "publicId" }.
async function moveField(model, row, fields, folder) {
  const current = row[fields.url];
  if (!current || isSupabaseUrl(current)) {
    skipped += 1;
    return;
  }
  try {
    const src = resolveUrl(current);
    if (!src) {
      errors.push(`${model}/${row.id}: unresolvable ${fields.url}=${current}`);
      return;
    }
    const out = await upload(src, folder, `${row.id}-${fields.url}`);
    const patch = { [fields.url]: out.url };
    if (fields.pid) patch[fields.pid] = out.publicId;
    await prisma[model].update({ where: { id: row.id }, data: patch });
    moved += 1;
  } catch (err) {
    errors.push(`${model}/${row.id} (${fields.url}): ${err.message}`);
  }
}

async function main() {
  if (!supabaseConfigured()) throw new Error("SUPABASE_URL / SUPABASE_SERVICE_KEY not set");

  const gallery = await prisma.galleryItem.findMany();
  for (const row of gallery) await moveField("galleryItem", row, { url: "imageUrl", pid: "publicId" }, "gallery");

  const slides = await prisma.siteSlide.findMany();
  for (const row of slides) await moveField("siteSlide", row, { url: "imageUrl", pid: "publicId" }, "site");

  const cfg = await prisma.paymentConfig.findUnique({ where: { id: "singleton" } });
  if (cfg) await moveField("paymentConfig", cfg, { url: "qrImageUrl", pid: "qrPublicId" }, "payment");

  const users = await prisma.user.findMany({
    where: {
      OR: [
        { paymentScreenshotUrl: { not: null } },
        { profilePhotoUrl: { not: null } },
        { idProofUrl: { not: null } }
      ]
    }
  });
  for (const row of users) {
    await moveField("user", row, { url: "paymentScreenshotUrl" }, "payment-screenshots");
    await moveField("user", row, { url: "profilePhotoUrl" }, "users");
    await moveField("user", row, { url: "idProofUrl" }, "users");
  }

  await prisma.$disconnect();
  console.log(`\n✔ ${moved} asset(s) moved, ${skipped} already on Supabase.`);
  if (errors.length) {
    console.log(`⚠ ${errors.length} failed:`);
    for (const e of errors) console.log("  " + e);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
