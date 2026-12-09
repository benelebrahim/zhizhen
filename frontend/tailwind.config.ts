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
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI Variable Text"',
          '"Segoe UI"',
          '"PingFang SC"',
          '"HarmonyOS Sans SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei UI"',
          '"Microsoft YaHei"',
          "sans-serif",
        ],
        mono: [
          '"JetBrains Mono"',
          '"Cascadia Code"',
          '"SFMono-Regular"',
          '"Consolas"',
          "Menlo",
          "monospace",
        ],
      },
      colors: {
        zp: {
          canvas: "#F6F8FB",
          card: "#FFFFFF",
          border: "#E2E8F0",
          blue: "#0050FD",
          blueAlt: "#1D6BFF",
          blueHover: "#003EE0",
          blueSoft: "#EFF4FF",
          yellow: "#FED101",
          ink: "#1E293B",
          secondary: "#475569",
          muted: "#64748B",
        },
      },
    },
  },
  plugins: [],
};

export default config;
