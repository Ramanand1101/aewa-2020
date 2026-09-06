/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/app/**/*.{js,jsx}",
    "./src/components/**/*.{js,jsx}"
  ],
  theme: {
    extend: {
      colors: {
        // Bhumi-style palette: warm marigold + leaf green on cream, warm near-black ink
        navy: "#0D0901",     // warm near-black — primary text & dark surfaces
        ink: "#000000",      // pure black — deepest surfaces / overlays
        saffron: "#F5911E",  // marigold — primary action (buttons, CTAs)
        green: "#75AC39",    // leaf-green accent / highlights
        sprout: "#96D158",   // bright young-leaf highlight
        cream: "#F7F6F0",    // warm paper background
        mist: "#EDF6E1",     // soft green wash for section bands
        honey: "#FCEBCD",    // warm pale-yellow tint for section bands
        peach: "#FFE4C2",    // warm peach tint
        rust: "#F0743E",     // coral — CTA band / announcement bar
        gold: "#FFBA00",     // bright turmeric yellow accent
        rose: "#F45A3E",
        sky: "#5ED7FF"
      },
      boxShadow: {
        card: "0 1px 2px rgba(13,9,1,0.05), 0 10px 28px -14px rgba(13,9,1,0.16)",
        lifted: "0 6px 16px rgba(13,9,1,0.09), 0 22px 48px -18px rgba(13,9,1,0.24)",
        glow: "0 0 0 1px rgba(245,145,30,0.28), 0 12px 32px -12px rgba(245,145,30,0.4)"
      },
      fontFamily: {
        display: ["var(--font-display)", "var(--font-onest)", "var(--font-noto-sans-dev)", "ui-sans-serif", "system-ui", "sans-serif"],
        body: ["var(--font-onest)", "var(--font-noto-sans-dev)", "ui-sans-serif", "system-ui", "sans-serif"],
        devanagari: ["var(--font-noto-sans-dev)", "sans-serif"],
        // Headings — Bricolage Grotesque (Latin) / Halant (Devanagari).
        serif: ["var(--font-display)", "var(--font-noto-serif-dev)", "var(--font-onest)", "ui-sans-serif", "system-ui", "sans-serif"]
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
