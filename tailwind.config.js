export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#05050A', 900: '#0A0A12', 800: '#10101B', 700: '#181826' },
        violet: { glow: '#8B5CF6' }, volt: '#4F7CFF',
      },
      fontFamily: { display: ['-apple-system','BlinkMacSystemFont','"SF Pro Display"','Inter','system-ui','sans-serif'], sans: ['Inter', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
}
