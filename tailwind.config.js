/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./App.{js,jsx,ts,tsx}",
    "./src/**/*.{js,jsx,ts,tsx}"
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#D32F2F",
          light: "#FF6659",
          dark: "#9A0007"
        },
        secondary: {
          DEFAULT: "#FFC107",
          light: "#FFF350",
          dark: "#C79100"
        },
        kmtBg: "#F8F9FA",
        darkBg: "#121212",
        darkCard: "#1E1E1E"
      }
    },
  },
  plugins: [],
}
