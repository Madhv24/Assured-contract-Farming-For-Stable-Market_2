/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Dark teal / deep cyan theme
        // (Overrides are intentional so existing utility classes map to the new system)
        black: '#020C0D',
        white: '#0B3A3C', // used heavily for card surfaces via bg-white
        gray: {
          50: '#020C0D',  // app background base
          100: '#071A1B', // subtle elevated surface
          200: '#0B3A3C', // card surface / panels
          300: '#0F4E50', // borders / dividers
          400: '#2A787A', // icons / subtle accents
          500: '#3A8F91', // secondary text on dark
          600: '#9FBDBC', // muted text
          700: '#CBE3E1', // light text
          800: '#E6F4F3', // primary text
          900: '#E6F4F3', // headings (kept same for readability)
        },
        primary: {
          // Accent teal scale (CTA + focus rings)
          50:  '#062022',
          100: '#083033',
          200: '#0B3A3C',
          300: '#0F4E50',
          400: '#137173',
          500: '#1FA4A9',
          600: '#3AD1C8',
          700: '#6BE4DD',
          800: '#A6F2ED',
          900: '#E6F4F3',
        },
        secondary: {
          // Muted amber (warnings) - calm, accessible
          50:  '#201A08',
          100: '#2B230B',
          200: '#3B300F',
          300: '#5A4716',
          400: '#7A5F1F',
          500: '#A87B2C',
          600: '#D6A24A',
          700: '#E7C37A',
          800: '#F1D9A6',
          900: '#F6E9CD',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
