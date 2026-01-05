module.exports = {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx,css}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#e9fbec',
          100: '#c8f6cc',
          300: '#49d66d',
          500: '#00a83a',
          600: '#009231',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial'],
      },
      spacing: {
        18: '4.5rem',
      },
      borderRadius: {
        'pill': '999px',
      }
    },
  },
  plugins: [],
};