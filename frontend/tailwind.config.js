/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/app/**/*.{js,jsx}",
    "./src/components/**/*.{js,jsx}"
  ],
  theme: {
    extend: {
      colors: {
        // SewaSetu-style palette: leaf green + deep forest + warm orange
        navy: "#22392B",     // deep forest green — primary text & dark surfaces
        saffron: "#43922F",  // primary action green (buttons)
        green: "#5AA84B",     // leaf-green accent / highlights
        cream: "#F7F5EF",    // warm off-white background
        rust: "#E4632A",     // warm orange — CTA band / announcement bar
        gold: "#D99A3D",
        rose: "#E0577A",
        sky: "#3E8FD6"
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
