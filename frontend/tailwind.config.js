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
        poker: {
          felt: '#0a4f32',
          'felt-dark': '#063521',
          'felt-light': '#146845',
          gold: '#eab308',
          'gold-light': '#fef08a',
          table: '#1e293b',
          chip: {
            white: '#f8fafc',
            red: '#ef4444',
            blue: '#3b82f6',
            green: '#10b981',
            black: '#18181b',
            purple: '#a855f7'
          }
        }
      },
      boxShadow: {
        'table-inner': 'inset 0 0 40px rgba(0, 0, 0, 0.7)',
        'chip': '0 4px 6px -1px rgba(0, 0, 0, 0.5), 0 2px 4px -2px rgba(0, 0, 0, 0.5)',
        'glow-gold': '0 0 15px rgba(234, 179, 8, 0.6)',
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'deal-card': 'dealCard 0.4s ease-out forwards',
        'fade-in': 'fadeIn 0.3s ease-in forwards',
      },
      keyframes: {
        dealCard: {
          '0%': { transform: 'scale(0.4) translateY(-100px)', opacity: '0' },
          '100%': { transform: 'scale(1) translateY(0)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        }
      }
    },
  },
  plugins: [],
}
