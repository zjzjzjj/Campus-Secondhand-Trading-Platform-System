import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#15241d",
          soft: "#32453b",
          muted: "#6b7b72",
        },
        forest: {
          50: "#f1f6f2",
          100: "#dfece3",
          200: "#c2d9ca",
          300: "#99bda6",
          400: "#6d9c80",
          500: "#4d7f62",
          600: "#3a664e",
          700: "#2e513f",
          800: "#264134",
          900: "#1d352b",
          950: "#102019",
        },
        cream: "#f5f2e9",
        paper: "#fffdf8",
        lime: {
          DEFAULT: "#d8f28b",
          dark: "#c4e36b",
          soft: "#effad0",
        },
        coral: {
          DEFAULT: "#ee6a4b",
          soft: "#fde8e2",
        },
        sky: {
          soft: "#e2f1f5",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "PingFang SC",
          "Hiragino Sans GB",
          "Microsoft YaHei",
          "Noto Sans SC",
          "sans-serif",
        ],
        display: [
          "Avenir Next",
          "PingFang SC",
          "Hiragino Sans GB",
          "Microsoft YaHei",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 1px 2px rgba(21,36,29,0.04), 0 12px 32px -16px rgba(21,36,29,0.18)",
        lift: "0 22px 48px -24px rgba(21,36,29,0.35)",
        soft: "0 8px 24px -14px rgba(21,36,29,0.22)",
      },
      borderRadius: {
        "4xl": "2rem",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.45" },
        },
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.45s ease-out both",
        "pulse-soft": "pulse-soft 1.6s ease-in-out infinite",
        marquee: "marquee 28s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;