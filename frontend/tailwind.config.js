/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/app/**/*.{js,jsx}",
    "./src/components/**/*.{js,jsx}"
  ],
  theme: {
    extend: {
      colors: {
        // Three-colour theme: white · light green · yellow. Every token below
        // resolves to one of those or a shade of them — no other hues.
        navy: "#84AF50",     // the light green — every solid dark surface is now this
        ink: "#20261C",      // near-black (barely green) — body text & photo scrims only
        saffron: "#6E9B3D",  // slightly deeper green — small accent text, focus rings
        green: "#84AF50",    // the light green
        sprout: "#C4DBA8",   // pale green
        cream: "#FCFCFA",    // near-white page background
        paper: "#FFFFFF",    // card surface — white
        mist: "#EEF4E4",     // pale green wash for section bands
        honey: "#FBEBCC",    // pale yellow wash for section bands
        clay: "#F0A93E",     // yellow (was terracotta)
        rust: "#F0A93E",     // yellow — CTA band / announcement bar
        gold: "#F0A93E",     // yellow accent
        rose: "#F0A93E",     // folded → yellow
        sky: "#84AF50"       // folded → green
      },
      boxShadow: {
        card: "0 1px 3px rgba(26,36,17,0.04), 0 14px 34px -18px rgba(26,36,17,0.16)",
        lifted: "0 10px 24px rgba(26,36,17,0.10), 0 30px 60px -22px rgba(26,36,17,0.24)",
        glow: "0 0 0 1px rgba(132,175,80,0.3), 0 16px 40px -14px rgba(110,155,61,0.4)"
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
