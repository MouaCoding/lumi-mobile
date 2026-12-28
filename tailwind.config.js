/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
    "./features/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  // Dark mode follows the in-app toggle. Without this, setColorScheme() throws on
  // web and the app never gets past its error screen.
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Lumi design system — warm copper + deep teal.
        // Light-mode hex values are exact conversions of the web app's HSL
        // tokens in lumi-news-digest/src/index.css. Keep in sync with
        // constants/theme.ts (which exposes the same palette to JS code).
        background: "#faf7f5",        // hsl(30 33% 97%)
        foreground: "#2a2522",        // hsl(20 10% 15%)

        primary: {
          DEFAULT: "#174145",         // hsl(185 50% 18%)
          light: "#2e666b",           // hsl(185 40% 30%)
          foreground: "#faf7f5",      // hsl(30 33% 97%)
        },
        accent: {
          DEFAULT: "#d18147",         // hsl(25 60% 55%)
          light: "#dba270",           // hsl(28 60% 65%)
          dark: "#995833",            // hsl(22 50% 40%)
          foreground: "#faf7f5",
        },
        card: {
          DEFAULT: "#f8f5f2",         // hsl(30 30% 96%)
          foreground: "#2a2522",
        },
        muted: {
          DEFAULT: "#f1edea",         // hsl(30 20% 93%)
          foreground: "#8a7c75",      // hsl(20 8% 50%)
        },
        border: "#e6e0da",            // hsl(30 20% 88%)
        input: "#eae5e0",             // hsl(30 20% 90%)

        // Semantic state tokens
        success: {
          DEFAULT: "#3a7a52",
          light: "#4a9a65",
          foreground: "#faf7f5",
        },
        warning: {
          DEFAULT: "#d97706",
          foreground: "#faf7f5",
        },
        destructive: {
          DEFAULT: "#ef4444",         // hsl(0 84% 60%) — match web red-500
          dark: "#c62828",            // behind text: 5:1 with the foreground
          foreground: "#faf7f5",
        },

        // Domain tokens
        premium: {
          DEFAULT: "#c9900c",
          light: "#d4a827",
          foreground: "#faf7f5",
        },
        companion: {
          DEFAULT: "#2a5d65",
          foreground: "#faf7f5",
        },
        citation: {
          DEFAULT: "#4a6785",
          foreground: "#faf7f5",
        },

        // Semantic aliases — match web's --copper/--teal/--cream variables
        teal: {
          DEFAULT: "#174145",         // hsl(185 50% 18%)
          light: "#2e666b",           // hsl(185 40% 30%)
          lighter: "#47979e",         // hsl(185 38% 45%) — used in dark progress bars
        },
        copper: {
          DEFAULT: "#c87941",         // hsl(25 55% 52%)
          light: "#dba270",           // hsl(28 60% 65%)
          dark: "#995833",            // hsl(22 50% 40%)
        },
        cream: {
          DEFAULT: "#faf7f5",         // hsl(30 33% 97%)
          dark: "#f0ebe6",            // hsl(30 25% 92%)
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
