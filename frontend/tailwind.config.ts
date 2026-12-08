import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        interface: ['"Segoe UI"', '"Microsoft YaHei"', '"Nirmala UI"', '"Tahoma"', "sans-serif"],
        sans: [
          '"PingFang SC"',
          '"Microsoft YaHei"',
          '"Noto Sans SC"',
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
        mono: [
          '"Cascadia Code"',
          '"Consolas"',
          '"SFMono-Regular"',
          "Menlo",
          "monospace",
        ],
      },
      colors: {
        dossier: {
          page: "var(--zz-page)",
          paper: "var(--zz-paper)",
          inset: "var(--zz-inset)",
          line: "var(--zz-line)",
          ink: "var(--zz-ink)",
          secondary: "var(--zz-secondary)",
          muted: "var(--zz-muted)",
        },
        brand: {
          DEFAULT: "#1D4ED8",
          hover: "#1E40AF",
          soft: "#EFF6FF",
        },
        surface: {
          light: "#F8FAFC",
          card: "#FFFFFF",
          border: "#E5E7EB",
        },
      },
    },
  },
  plugins: [],
};

export default config;
