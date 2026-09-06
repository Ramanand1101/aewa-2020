/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/app/**/*.{js,jsx}",
    "./src/components/**/*.{js,jsx}"
  ],
  theme: {
    extend: {
      colors: {
        // Fields-and-harvest palette: deep forest + leaf green + warm harvest tones
        navy: "#1B3A2C",     // deep forest green — primary text & dark surfaces
        ink: "#122419",      // near-black forest — deepest surfaces
        saffron: "#2E7D46",  // primary action green (buttons)
        green: "#5EAF4C",    // leaf-green accent / highlights
        sprout: "#8BCB6B",   // bright young-leaf highlight
        cream: "#F7F5EE",    // warm paper background
        mist: "#EAF1E7",     // soft green wash for section bands
        honey: "#F2D7A8",    // warm harvest tint for section bands
        rust: "#E0612A",     // warm orange — CTA band / announcement bar
        gold: "#DFA43E",     // turmeric / grain accent
        rose: "#D9557B",
        sky: "#3E8FD6"
      },
      boxShadow: {
        card: "0 1px 2px rgba(18,36,25,0.05), 0 10px 28px -14px rgba(18,36,25,0.18)",
        lifted: "0 6px 16px rgba(18,36,25,0.10), 0 22px 48px -18px rgba(18,36,25,0.28)",
        glow: "0 0 0 1px rgba(94,175,76,0.25), 0 12px 32px -12px rgba(46,125,70,0.35)"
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
