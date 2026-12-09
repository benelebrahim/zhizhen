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
          canvas: "#F4F6F9",
          card: "#FFFFFF",
          border: "#E5E7EB",
          blue: "#426EFF",
          blueAlt: "#426EFF",
          blueHover: "#3158D9",
          blueSoft: "#EFF3FF",
          yellow: "#426EFF",
          ink: "#1F2937",
          secondary: "#6B7280",
          muted: "#9CA3AF",
        },
      },
    },
  },
  plugins: [],
};

export default config;
