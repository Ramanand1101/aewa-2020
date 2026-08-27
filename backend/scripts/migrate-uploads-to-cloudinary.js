/**
 * One-time migration: push every locally-stored upload (backend/uploads/**) to
 * Cloudinary and rewrite the DB records to the new absolute URLs.
 *
 * Prereqs: set REAL Cloudinary creds in backend/.env
 *   CLOUDINARY_CLOUD_NAME=<your cloud name, not "Cloud">
 *   CLOUDINARY_API_KEY=...
 *   CLOUDINARY_API_SECRET=...
 *
 * Run:  node scripts/migrate-uploads-to-cloudinary.js
 * Add --delete-local to remove the local files after a successful upload.
 */
const path = require("path");
// Load backend/.env regardless of the current working directory.
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const fs = require("fs");
const mongoose = require("mongoose");
const { v2: cloudinary } = require("cloudinary");

const GalleryItem = require("../src/models/GalleryItem");
const User = require("../src/models/User");

const UPLOAD_ROOT = path.join(__dirname, "..", "uploads");
const DELETE_LOCAL = process.argv.includes("--delete-local");

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true
});

function localRelFromValue(v) {
  if (!v) return null;
  const s = String(v);
  if (s.startsWith("local:")) return s.slice("local:".length); // e.g. gallery/xxx.jpg
  const m = s.match(/\/uploads\/(.+)$/); // absolute or root-relative URL
  if (m) return m[1];
  return null;
}

async function uploadLocal(rel, folder) {
  const abs = path.join(UPLOAD_ROOT, rel);
  if (!abs.startsWith(UPLOAD_ROOT) || !fs.existsSync(abs)) {
    return { error: `file missing: ${rel}` };
  }
  const res = await cloudinary.uploader.upload(abs, {
    folder,
    resource_type: "image",
    overwrite: true
  });
  return { url: res.secure_url, publicId: res.public_id, width: res.width, height: res.height, abs };
}

async function main() {
  if (!process.env.CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME === "Cloud") {
    console.error("✖ CLOUDINARY_CLOUD_NAME is not set to a real value in backend/.env. Aborting.");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("✔ Connected to MongoDB");

  const stats = { gallery: 0, users: 0, skipped: 0, failed: 0 };
  const filesToDelete = [];

  // ---- Gallery items ----
  const items = await GalleryItem.find({
    $or: [{ publicId: /^local:/ }, { imageUrl: /\/uploads\// }]
  });
  console.log(`Found ${items.length} gallery item(s) to migrate.`);

  for (const item of items) {
    const rel = localRelFromValue(item.publicId) || localRelFromValue(item.imageUrl);
    if (!rel) {
      stats.skipped++;
      continue;
    }
    const r = await uploadLocal(rel, "nsct/gallery");
    if (r.error) {
      console.warn(`  ! ${item._id}: ${r.error}`);
      stats.failed++;
      continue;
    }
    item.imageUrl = r.url;
    item.publicId = r.publicId;
    if (r.width) item.width = r.width;
    if (r.height) item.height = r.height;
    await item.save();
    filesToDelete.push(r.abs);
    stats.gallery++;
    process.stdout.write(`\r  migrated gallery: ${stats.gallery}/${items.length}`);
  }
  process.stdout.write("\n");

  // ---- User profile / id-proof photos ----
  const users = await User.find({
    $or: [
      { profilePhotoUrl: /\/uploads\// },
      { idProofUrl: /\/uploads\// }
    ]
  }).select("profilePhotoUrl idProofUrl");

  for (const u of users) {
    for (const field of ["profilePhotoUrl", "idProofUrl"]) {
      const rel = localRelFromValue(u[field]);
      if (!rel) continue;
      const r = await uploadLocal(rel, "nsct/users");
      if (r.error) {
        console.warn(`  ! user ${u._id} ${field}: ${r.error}`);
        stats.failed++;
        continue;
      }
      u[field] = r.url;
      filesToDelete.push(r.abs);
      stats.users++;
    }
    await u.save();
  }

  console.log("\nSummary:", stats);

  if (DELETE_LOCAL && filesToDelete.length) {
    filesToDelete.forEach((f) => {
      try {
        fs.unlinkSync(f);
      } catch {}
    });
    console.log(`Deleted ${filesToDelete.length} local file(s).`);
  } else if (filesToDelete.length) {
    console.log(`Local files kept. Re-run with --delete-local to remove ${filesToDelete.length} file(s).`);
  }

  await mongoose.disconnect();
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
