/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx,html}"
  ],
  theme: {
    // Strictly override default Tailwind colors (no indigo, violet, purple, slate, emerald, etc.)
    colors: {
      transparent: "transparent",
      current: "currentColor",
      white: "#fdfcf9",
      ink: {
        50: "#f6f5f1",
        100: "#ece9e0",
        200: "#dad5c7",
        300: "#bfb8a5",
        400: "#968e7a",
        500: "#6b6454",
        600: "#524c3f",
        700: "#3d3a32",
        800: "#2b2822",
        900: "#1a1814",
      },
      ember: {
        50: "#fdf3ef",
        100: "#fae2d9",
        200: "#f5c2b0",
        300: "#ee9d82",
        400: "#e8775a",
        500: "#d96240",
        600: "#c45530",
        700: "#9e4122",
        800: "#7d341c",
        900: "#5e2715",
      },
      moss: {
        50: "#f2f5f0",
        100: "#e1e8dc",
        200: "#c4d3ba",
        400: "#739162",
        600: "#4c663e",
        700: "#3a4f2f",
        900: "#23301c",
      },
    },
    fontFamily: {
      display: ['"Fraunces"', "Georgia", "serif"],
      sans: ['"IBM Plex Sans"', "system-ui", "sans-serif"],
      mono: ['"IBM Plex Mono"', "ui-monospace", "monospace"],
    },
    extend: {
      letterSpacing: {
        editorial: "-0.025em",
        eyebrow: "0.14em",
      },
      lineHeight: {
        tightish: "1.08",
        relaxedbody: "1.65",
      },
    },
  },
  plugins: [],
};
