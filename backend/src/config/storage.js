const crypto = require("crypto");
const { supabase, SUPABASE_BUCKET, supabaseConfigured } = require("./supabase");
const { deleteFromCloudinary } = require("./cloudinary");

const EXT_BY_MIME = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif"
};

// Storage-path publicIds are tagged so deleteImage() can tell them apart from
// legacy Cloudinary public ids left on old records.
const SB_PREFIX = "sb:";

function parseDataUrl(fileSource) {
  const m = /^data:(image\/[a-zA-Z.+-]+);base64,(.+)$/s.exec(fileSource || "");
  if (!m) return null;
  const mime = m[1].toLowerCase();
  return { mime, ext: EXT_BY_MIME[mime] || "bin", buffer: Buffer.from(m[2], "base64") };
}

async function fetchRemote(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fetch ${url} failed: ${res.status}`);
  const mime = (res.headers.get("content-type") || "image/jpeg").split(";")[0].toLowerCase();
  const buffer = Buffer.from(await res.arrayBuffer());
  return { mime, ext: EXT_BY_MIME[mime] || "jpg", buffer };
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

async function deleteImage(publicId) {
  if (!publicId) return;

  if (publicId.startsWith(SB_PREFIX)) {
    if (!supabase) return;
    const path = publicId.slice(SB_PREFIX.length);
    const { error } = await supabase.storage.from(SUPABASE_BUCKET).remove([path]);
    if (error) console.error("Supabase asset delete failed:", error.message);
    return;
  }

  // Legacy: local-disk ids no longer resolve (files gone on redeploy); older
  // Cloudinary ids are cleaned up there if credentials are still present.
  if (publicId.startsWith("local:")) return;
  try {
    await deleteFromCloudinary(publicId);
  } catch (err) {
    console.error("Legacy Cloudinary asset delete failed:", err.message);
  }
}

module.exports = { saveImage, deleteImage, SB_PREFIX, supabaseConfigured };
