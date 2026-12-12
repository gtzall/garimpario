import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1.25rem", md: "2rem", lg: "3rem" },
      screens: { "2xl": "1440px" },
    },
    extend: {
      fontFamily: {
        display: ["Fraunces", "Georgia", "serif"],
        body: ["Literata", "Georgia", "serif"],
        note: ["Literata", "Georgia", "serif"],
        type: ["\"Courier Prime\"", "\"Courier New\"", "monospace"],
      },
      colors: {
        linen: "hsl(var(--linen) / <alpha-value>)",
        paper: "hsl(var(--paper) / <alpha-value>)",
        ink: "hsl(var(--ink) / <alpha-value>)",
        bottle: "hsl(var(--bottle) / <alpha-value>)",
        kraft: "hsl(var(--kraft) / <alpha-value>)",
        stamp: "hsl(var(--stamp) / <alpha-value>)",
        mustard: "hsl(var(--mustard) / <alpha-value>)",
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
} satisfies Config;
