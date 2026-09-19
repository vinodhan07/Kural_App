/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        darkBg: '#0F172A',
        darkCard: '#1E293B',
        darkBorder: '#334155',
        primaryOrange: '#FF6B00',
        primaryLight: '#FFA24C',
        textMuted: '#94A3B8',
        accentGreen: '#22C55E'
      }
    },
  },
  plugins: [],
}
