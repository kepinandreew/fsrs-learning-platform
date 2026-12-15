import colors from 'tailwindcss/colors';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Warm paper neutrals & Deep Teal accent menggantikan Tailwind slate/blue bawaan.
        slate: {
          ...colors.stone,
          50: '#f7f6f2',
          200: '#e7e5e0',
        },
        blue: {
          ...colors.teal,
          600: '#0f766e',
          700: '#115e59',
        },
      },
    },
  },
  plugins: [],
};
