/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#050816',
        panel: '#0d1224',
        line: '#2a2f54',
        cyan: '#41e6ff',
        magenta: '#f556ff',
        gold: '#ffcc4d',
      },
      boxShadow: {
        glass: '0 20px 65px rgba(0, 0, 0, 0.35)',
        neon: '0 0 0 1px rgba(255,255,255,0.08), 0 0 24px rgba(123, 92, 255, 0.28)',
      },
      backgroundImage: {
        mesh: 'radial-gradient(circle at top left, rgba(65, 230, 255, 0.18), transparent 28%), radial-gradient(circle at top right, rgba(245, 86, 255, 0.16), transparent 25%), linear-gradient(180deg, rgba(255,255,255,0.04), transparent)',
      },
      fontFamily: {
        display: ['Rajdhani', 'sans-serif'],
        body: ['Space Grotesk', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
