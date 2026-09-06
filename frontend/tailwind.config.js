/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/app/**/*.{js,jsx}",
    "./src/components/**/*.{js,jsx}"
  ],
  theme: {
    extend: {
      colors: {
        // Fields-and-harvest palette v2: deep forest + vital leaf green,
        // wheat + terracotta warmth as the counterpoint to all the green.
        navy: "#173829",     // deep forest green — primary text & dark surfaces
        ink: "#0E2119",      // near-black forest — deepest surfaces
        saffron: "#2F8F4E",  // primary action green (buttons) — brighter, alive
        green: "#69BE55",    // leaf-green accent / highlights
        sprout: "#9BDB7C",   // bright young-leaf highlight
        cream: "#F6F3EA",    // warm paper background
        paper: "#FCFBF5",    // card surface — a hair lighter than the page
        mist: "#E7F0E1",     // soft green wash for section bands
        honey: "#F3DEB4",    // wheat / harvest tint for section bands
        clay: "#C6784A",     // terracotta — warm secondary accent, used sparingly
        rust: "#D9612B",     // warm orange — CTA band / announcement bar
        gold: "#E0A63C",     // turmeric / grain accent
        rose: "#D9557B",
        sky: "#3E8FD6"
      },
      boxShadow: {
        card: "0 1px 3px rgba(14,33,25,0.04), 0 14px 34px -18px rgba(14,33,25,0.16)",
        lifted: "0 10px 24px rgba(14,33,25,0.10), 0 30px 60px -22px rgba(14,33,25,0.26)",
        glow: "0 0 0 1px rgba(105,190,85,0.28), 0 16px 40px -14px rgba(47,143,78,0.4)"
      },
      fontFamily: {
        display: ["var(--font-onest)", "var(--font-noto-sans-dev)", "ui-sans-serif", "system-ui", "sans-serif"],
        body: ["var(--font-onest)", "var(--font-noto-sans-dev)", "ui-sans-serif", "system-ui", "sans-serif"],
        devanagari: ["var(--font-noto-sans-dev)", "sans-serif"],
        // Latin headings now use the General Sans-style font; Devanagari headings keep the Noto serif.
        serif: ["var(--font-onest)", "var(--font-noto-serif-dev)", "ui-sans-serif", "system-ui", "sans-serif"]
      },
      backgroundImage: {
        chevron:
          "repeating-linear-gradient(135deg, rgba(255,255,255,0.09) 0, rgba(255,255,255,0.09) 2px, transparent 2px, transparent 14px), repeating-linear-gradient(45deg, rgba(255,255,255,0.09) 0, rgba(255,255,255,0.09) 2px, transparent 2px, transparent 14px)",
        diamonds:
          "repeating-linear-gradient(45deg, rgba(34,57,43,0.08) 0, rgba(34,57,43,0.08) 1px, transparent 1px, transparent 20px), repeating-linear-gradient(-45deg, rgba(34,57,43,0.08) 0, rgba(34,57,43,0.08) 1px, transparent 1px, transparent 20px)",
        "diamonds-light":
          "repeating-linear-gradient(45deg, rgba(255,255,255,0.12) 0, rgba(255,255,255,0.12) 1px, transparent 1px, transparent 20px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.12) 0, rgba(255,255,255,0.12) 1px, transparent 1px, transparent 20px)"
      }
    }
  },
  plugins: []
};
