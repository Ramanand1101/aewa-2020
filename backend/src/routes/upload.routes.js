const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { saveImage } = require("../config/storage");

const router = express.Router();

// Accepts a base64 data URL (from <input type=file> read via FileReader) and
// stores it (Cloudinary if configured, otherwise local disk), returning the
// public URL to save on the user doc.
router.post("/", requireAuth, async (req, res) => {
  try {
    const { fileDataUrl, folder } = req.body;
    if (!fileDataUrl) return res.status(400).json({ error: "No file provided" });
    const result = await saveImage(fileDataUrl, (folder || "nsct/users").replace(/^nsct\//, ""));
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || "Upload failed" });
  }
});

module.exports = router;
