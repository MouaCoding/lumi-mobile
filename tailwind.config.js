/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
    "./features/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // Lumi design system — warm copper + deep teal
        background: "#f9f5f0",
        foreground: "#26211d",

        primary: {
          DEFAULT: "#0f3438",
          light: "#1a4f55",
          foreground: "#f9f5f0",
        },
        accent: {
          DEFAULT: "#c47c3a",
          light: "#d49558",
          dark: "#9e5f28",
          foreground: "#f9f5f0",
        },
        card: {
          DEFAULT: "#f7f3ee",
          foreground: "#26211d",
        },
        muted: {
          DEFAULT: "#ede8e1",
          foreground: "#7a726c",
        },
        border: "#e0d8d0",
        input: "#e8e2d9",

        // Semantic state tokens
        success: {
          DEFAULT: "#3a7a52",
          light: "#4a9a65",
          foreground: "#f9f5f0",
        },
        warning: {
          DEFAULT: "#d97706",
          foreground: "#f9f5f0",
        },
        destructive: {
          DEFAULT: "#dc2626",
          foreground: "#f9f5f0",
        },

        // Domain tokens
        premium: {
          DEFAULT: "#c9900c",
          light: "#d4a827",
          foreground: "#f9f5f0",
        },
        companion: {
          DEFAULT: "#2a5d65",
          foreground: "#f9f5f0",
        },
        citation: {
          DEFAULT: "#4a6785",
          foreground: "#f9f5f0",
        },

        // Semantic aliases
        teal: {
          DEFAULT: "#0f3438",
          light: "#1a4f55",
          lighter: "#2d6b73",
        },
        copper: {
          DEFAULT: "#c47c3a",
          light: "#d49558",
          dark: "#9e5f28",
        },
        cream: {
          DEFAULT: "#f9f5f0",
          dark: "#ede8e1",
        },

        // Dark mode surface tokens
        dark: {
          background: "#151b22",
          foreground: "#e8dfd6",
          card: "#1c2229",
          muted: "#252d35",
          "muted-foreground": "#8a8278",
          border: "#2d3740",
          input: "#252d35",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["PlayfairDisplay", "Georgia", "serif"],
      },
      borderRadius: {
        sm: "8px",
        md: "14px",
        "2xl": "16px",
        "3xl": "24px",
        pill: "9999px",
      },
      fontSize: {
        "display-xl": ["36px", { lineHeight: "40px", fontWeight: "600" }],
        "display-lg": ["30px", { lineHeight: "34px", fontWeight: "600" }],
        "body-lg": ["17px", { lineHeight: "29px", fontWeight: "400" }],
        caption: ["12px", { lineHeight: "17px", fontWeight: "500" }],
        button: ["15px", { lineHeight: "15px", fontWeight: "600" }],
      },
      spacing: {
        xs: "4px",
        sm: "8px",
        md: "12px",
        lg: "16px",
        xl: "24px",
        "2xl": "32px",
      },
    },
  },
  plugins: [],
};
