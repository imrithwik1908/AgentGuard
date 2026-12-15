import type { Config } from "tailwindcss";

/**
 * AgentGuard design tokens.
 *
 * - "cyan" is remapped to the product accent (ultramarine) so existing
 *   `text-cyan-*` / `bg-cyan-*` usages pick up the brand colour everywhere.
 * - Verdict colours (ship / review / block) stay on emerald / amber / red and
 *   are reserved for release outcomes and check results.
 */
const accent = {
  50: "#eff1fe",
  100: "#e1e5fd",
  200: "#c5ccfb",
  300: "#9da8f7",
  400: "#6e7cf1",
  500: "#4a57e8",
  600: "#3541d6",
  700: "#2b33b2",
  800: "#262d8e",
  900: "#232a70",
  950: "#151944"
};

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'Manrope Variable'", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono Variable'", "ui-monospace", "SFMono-Regular", "monospace"]
      },
      colors: {
        cyan: accent,
        accent,
        paper: "#f4f5f9",
        line: "#e3e5ee",
        ink: {
          950: "#12141d",
          900: "#1b1e2a",
          800: "#262a38",
          700: "#363b4d",
          600: "#4a5064"
        },
        signal: {
          ok: "#0e8a5f",
          warn: "#b76e00",
          error: "#d1343e"
        }
      },
      boxShadow: {
        panel: "0 1px 2px rgb(18 20 29 / 0.06), 0 8px 24px -12px rgb(18 20 29 / 0.12)",
        lift: "0 1px 2px rgb(18 20 29 / 0.05), 0 18px 40px -18px rgb(43 51 178 / 0.28)"
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.125rem"
      }
    }
  },
  plugins: []
};

export default config;
