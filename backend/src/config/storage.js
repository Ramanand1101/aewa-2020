const crypto = require("crypto");
const { supabase, SUPABASE_BUCKET, supabaseConfigured } = require("./supabase");

const EXT_BY_MIME = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif"
};

// Every stored publicId is the bucket path tagged with this prefix.
const SB_PREFIX = "sb:";

// The real type from the file's first bytes — the declared data-URL/HTTP
// content type is whatever the client says it is. Anything that isn't one
// of these raster formats (SVG with script, HTML, executables renamed .jpg)
// is refused rather than stored in the public bucket.
function sniffImageMime(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (/^GIF8[79]a$/.test(buf.toString("ascii", 0, 6))) return "image/gif";
  if (buf.toString("ascii", 4, 8) === "ftyp" && /^avi[fs]$/.test(buf.toString("ascii", 8, 12))) return "image/avif";
  return null;
}

function checkedImage(buffer) {
  const mime = sniffImageMime(buffer);
  if (!mime) throw Object.assign(new Error("Only JPEG, PNG, WebP, GIF or AVIF images can be uploaded."), { status: 400 });
  return { mime, ext: EXT_BY_MIME[mime], buffer };
}

function parseDataUrl(fileSource) {
  const m = /^data:(image\/[a-zA-Z.+-]+);base64,(.+)$/s.exec(fileSource || "");
  if (!m) return null;
  return checkedImage(Buffer.from(m[2], "base64"));
}

async function fetchRemote(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fetch ${url} failed: ${res.status}`);
  return checkedImage(Buffer.from(await res.arrayBuffer()));
}

/**
 * Persist a base64 data URL (or a plain remote URL) to Supabase Storage and
 * return a stored-asset descriptor: { url, publicId, width, height }.
 * `folder` becomes the first path segment inside the bucket.
 */
async function saveImage(fileSource, folder = "misc") {
  if (!supabaseConfigured()) {
    throw new Error(
      "Supabase Storage is not configured — set SUPABASE_URL and SUPABASE_SERVICE_KEY in .env"
    );
  }

  let file = parseDataUrl(fileSource);
  if (!file) {
    if (/^https?:\/\//i.test(fileSource || "")) file = await fetchRemote(fileSource);
    else throw new Error("saveImage() expects a base64 image data URL or an http(s) URL.");
  }

  const cleanFolder = String(folder).replace(/^\/+|\/+$/g, "").replace(/[^a-zA-Z0-9/_-]/g, "") || "misc";
  const path = `${cleanFolder}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${file.ext}`;

  const { error } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .upload(path, file.buffer, { contentType: file.mime, upsert: false });
  if (error) throw new Error(`Supabase upload failed: ${error.message}`);

  const { data } = supabase.storage.from(SUPABASE_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, publicId: SB_PREFIX + path, width: undefined, height: undefined };
}

// Is `url` a payment screenshot this API itself stored (see the
// /payment-screenshot upload route), rather than any URL a client typed in?
// Without Supabase configured (local dev) there's nothing to compare to.
function isOwnPaymentScreenshotUrl(url) {
  if (!process.env.SUPABASE_URL) return true;
  const base = `${process.env.SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/object/public/${SUPABASE_BUCKET}/payment-screenshots/`;
  const s = String(url || "");
  return s.startsWith(base) && /^\d+-[0-9a-f]{12}\.(jpg|png|webp|gif|avif)$/.test(s.slice(base.length));
}

async function deleteImage(publicId) {
  if (!publicId || !publicId.startsWith(SB_PREFIX) || !supabase) return;
  const path = publicId.slice(SB_PREFIX.length);
  const { error } = await supabase.storage.from(SUPABASE_BUCKET).remove([path]);
  if (error) console.error("Supabase asset delete failed:", error.message);
}

module.exports = { saveImage, deleteImage, sniffImageMime, isOwnPaymentScreenshotUrl, SB_PREFIX, supabaseConfigured };
