// Turns a picked image file into the base64 data URL the upload APIs take,
// scaled down first: phone photos and screenshots arrive at several MB
// (officials' photos were ~2.4 MB PNGs), which then load slowly for every
// visitor. Larger images are redrawn at most `maxSide` px on the long edge
// as JPEG; GIFs and files that wouldn't get smaller are sent unchanged.

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function imageFileToDataUrl(file, maxSide = 1920, quality = 0.85) {
  const original = await readAsDataUrl(file);
  if (!/^image\/(jpe?g|png|webp)$/i.test(file.type)) return original;
  try {
    const img = await loadImage(original);
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * scale);
    const h = Math.round(img.naturalHeight * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff"; // JPEG has no transparency
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const smaller = canvas.toDataURL("image/jpeg", quality);
    return smaller.length < original.length ? smaller : original;
  } catch {
    return original;
  }
}
