import type { Config } from "tailwindcss";

export default {
  // a finger leaves no hover behind
  future: { hoverOnlyWhenSupported: true },
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1.25rem", md: "2rem", lg: "3rem" },
      screens: { "2xl": "1440px" },
    },
    extend: {
      fontFamily: {
        display: ["Caprasimo", "\"Cooper Black\"", "Georgia", "serif"],
        body: ["\"Literata Variable\"", "Georgia", "serif"],
        type: ["\"Courier Prime\"", "\"Courier New\"", "monospace"],
      },
      colors: {
        // ground and ink always travel as a pair; .panel, .night and the item tint swap both
        ground: "rgb(var(--ground) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        alert: "rgb(var(--alert) / <alpha-value>)",
        // fixed colours
        tangerine: "rgb(var(--tangerine) / <alpha-value>)",
        night: "rgb(var(--night) / <alpha-value>)",
        blue: "rgb(var(--blue) / <alpha-value>)",
        panel: "rgb(var(--panel) / <alpha-value>)",
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
} satisfies Config;
