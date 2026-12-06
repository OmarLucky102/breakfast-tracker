/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        cream: {
          50: '#FDFBF7',
          100: '#FAF5ED',
          200: '#F5EBD9',
          300: '#EDDEC1',
        },
        breakfast: {
          honey: '#F59E0B',
          amber: '#D97706',
          warm: '#EA580C',
          egg: '#FBBF24',
          yolk: '#F59E0B',
          bread: '#78350F',
          crust: '#451A03',
        }
      }
    },
  },
  plugins: [],
}
