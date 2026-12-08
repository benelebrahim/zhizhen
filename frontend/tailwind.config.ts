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
        sans: [
          '"PingFang SC"',
          '"Microsoft YaHei"',
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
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
        zp: {
          canvas: "#F4F6F9",
          card: "#FFFFFF",
          border: "#E5E7EB",
          blue: "#0052FF",
          blueAlt: "#1D6BFF",
          blueHover: "#003EE0",
          blueSoft: "#F0F5FF",
          yellow: "#FFD200",
          ink: "#222222",
          secondary: "#666666",
          muted: "#8C95A6",
        },
      },
    },
  },
  plugins: [],
};

export default config;
