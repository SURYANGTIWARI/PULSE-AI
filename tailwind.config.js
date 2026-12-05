/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: {
          DEFAULT: '#101010',
          dark: '#0A0A0A',
          light: '#141414',
        },
        charcoal: {
          DEFAULT: '#191919',
          surface: '#1F1F1F',
          border: '#2A2A2A',
          muted: '#252525',
        },
        gold: {
          DEFAULT: '#D6A344',
          light: '#E5BA67',
          dark: '#B08129',
          muted: 'rgba(214, 163, 68, 0.25)',
          glow: 'rgba(214, 163, 68, 0.15)',
        },
        emerald: {
          bull: '#00D978',
          glow: 'rgba(0, 217, 120, 0.25)',
        },
        crimson: {
          bear: '#FF453A',
          glow: 'rgba(255, 69, 58, 0.25)',
        },
        silver: {
          DEFAULT: '#C8C8C8',
          bright: '#F0F0F0',
          muted: '#7A7A7A',
          dim: '#4A4A4A',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      boxShadow: {
        'gold-glow': '0 0 25px -5px rgba(214, 163, 68, 0.2)',
        'bull-glow': '0 0 25px -5px rgba(0, 217, 120, 0.25)',
        'bear-glow': '0 0 25px -5px rgba(255, 69, 58, 0.25)',
        'card-glass': '0 10px 30px -10px rgba(0, 0, 0, 0.6)',
      }
    },
  },
  plugins: [],
}
