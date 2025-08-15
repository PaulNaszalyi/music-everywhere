/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Original service colors (kept for reference)
        spotify: '#1DB954',
        deezer: '#FF6600',
        youtube: '#FF0000',
        // New design palette
        primary: {
          50: '#FFF8E1',
          100: '#FFE100',
          200: '#FFC900',
          300: '#FF9B00',
          400: '#F57C00',
          500: '#EF6C00',
          600: '#E65100',
          700: '#BF360C',
          800: '#8D2F00',
          900: '#5D1F00',
        },
        accent: {
          50: '#F9F7E8',
          100: '#EBE389',
          200: '#E4D76A',
          300: '#DDCB4B',
          400: '#D6BF2C',
          500: '#CFB30D',
          600: '#B69F0B',
          700: '#9D8B09',
          800: '#847707',
          900: '#6B6305',
        },
        warm: {
          50: '#FFFBF0',
          100: '#FFF3D9',
          200: '#FFE7B3',
          300: '#FFDB8D',
          400: '#FFCF67',
          500: '#FFC341',
          600: '#FFB71B',
          700: '#F5A900',
          800: '#CC8A00',
          900: '#A36B00',
        }
      },
      backgroundImage: {
        // Modern gradients inspired by Turborepo
        'gradient-main': 'linear-gradient(135deg, #FF9B00 0%, #FFE100 50%, #FFC900 100%)',
        'gradient-card': 'linear-gradient(135deg, #FFE100 0%, #EBE389 100%)',
        'gradient-accent': 'linear-gradient(135deg, #FFC900 0%, #FF9B00 100%)',
        'gradient-hero': 'linear-gradient(135deg, rgba(255, 155, 0, 0.1) 0%, rgba(255, 225, 0, 0.1) 50%, rgba(255, 201, 0, 0.1) 100%)',
        'gradient-glass': 'linear-gradient(135deg, rgba(255, 255, 255, 0.25) 0%, rgba(255, 255, 255, 0.1) 100%)',
        'gradient-blur': 'linear-gradient(135deg, rgba(255, 155, 0, 0.05) 0%, rgba(255, 225, 0, 0.05) 100%)',
      },
      boxShadow: {
        'warm': '0 4px 20px rgba(255, 155, 0, 0.15)',
        'warm-lg': '0 10px 40px rgba(255, 155, 0, 0.2)',
        'warm-xl': '0 20px 60px rgba(255, 155, 0, 0.25)',
        'glass': '0 8px 32px rgba(31, 38, 135, 0.37)',
        'modern': '0 4px 16px rgba(0, 0, 0, 0.1)',
        'modern-lg': '0 8px 32px rgba(0, 0, 0, 0.12)',
      },
      backdropBlur: {
        'xs': '2px',
      },
      animation: {
        'float': 'float 6s ease-in-out infinite',
        'pulse-warm': 'pulse-warm 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'pulse-warm': {
          '0%, 100%': { opacity: 1 },
          '50%': { opacity: 0.7 },
        }
      }
    },
  },
  plugins: [],
}