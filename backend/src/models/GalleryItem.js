const mongoose = require("mongoose");

const GALLERY_CATEGORIES = ["news_cutting", "event", "photo", "about"];

const GalleryItemSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true },
    imageUrl: { type: String, required: true },
    publicId: { type: String }, // Cloudinary id, used for deletion
    category: { type: String, enum: GALLERY_CATEGORIES, default: "photo" },
    publication: { type: String, trim: true }, // newspaper / source name for news cuttings
    publishedDate: { type: Date },
    width: { type: Number },
    height: { type: Number },
    order: { type: Number, default: 0 }, // lower shows first
    visible: { type: Boolean, default: true }
  },
  { timestamps: true }
);

GalleryItemSchema.index({ category: 1, visible: 1, order: 1, createdAt: -1 });

module.exports = mongoose.models.GalleryItem || mongoose.model("GalleryItem", GalleryItemSchema);
module.exports.GALLERY_CATEGORIES = GALLERY_CATEGORIES;
