const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { uploadToCloudinary, deleteFromCloudinary } = require("./cloudinary");

const UPLOAD_ROOT = path.join(__dirname, "..", "..", "uploads");

function cloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

const EXT_BY_MIME = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif"
};

let warnedLocalFallback = false;

/**
 * Persist a base64 data URL (or a plain remote URL) and return a stored-asset
 * descriptor: { url, publicId, width, height }.
 *
 * Tries Cloudinary when its env vars look set; if that fails (missing, wrong or
 * placeholder credentials) it falls back to writing the file under
 * backend/uploads/<folder>/ and serving it from /uploads.
 */
async function saveImage(fileSource, folder = "misc") {
  if (cloudinaryConfigured()) {
    try {
      return await uploadToCloudinary(fileSource, `nsct/${folder}`);
    } catch (err) {
      if (!warnedLocalFallback) {
        console.warn(
          `⚠ Cloudinary upload failed (${err.message}). Falling back to local disk storage under backend/uploads/. ` +
            `Set valid CLOUDINARY_* env vars to use Cloudinary.`
        );
        warnedLocalFallback = true;
      }
    }
  }

  const match = /^data:(image\/[a-zA-Z.+-]+);base64,(.+)$/s.exec(fileSource || "");
  if (!match) {
    throw new Error("Local storage fallback only accepts base64 image data URLs.");
  }
  const [, mime, b64] = match;
  const ext = EXT_BY_MIME[mime.toLowerCase()] || "bin";
  const dir = path.join(UPLOAD_ROOT, folder);
  fs.mkdirSync(dir, { recursive: true });

  const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
  fs.writeFileSync(path.join(dir, name), Buffer.from(b64, "base64"));

  // Return a root-relative path; the frontend resolves it against the API URL so
  // it works in any environment without a hardcoded host.
  return {
    url: `/uploads/${folder}/${name}`,
    publicId: `local:${folder}/${name}`,
    width: undefined,
    height: undefined
  };
}

async function deleteImage(publicId) {
  if (!publicId) return;
  if (publicId.startsWith("local:")) {
    const rel = publicId.slice("local:".length);
    const abs = path.join(UPLOAD_ROOT, rel);
    if (abs.startsWith(UPLOAD_ROOT) && fs.existsSync(abs)) fs.unlinkSync(abs);
    return;
  }
  return deleteFromCloudinary(publicId);
}

module.exports = { saveImage, deleteImage, UPLOAD_ROOT, cloudinaryConfigured };
