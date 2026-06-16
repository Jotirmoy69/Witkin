/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  darkMode: 'class',
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Space Grotesk', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        border: 'rgba(0,0,0,0.10)',
        input: 'rgba(0,0,0,0.10)',
        ring: '#131313',
        background: '#ffffff',
        foreground: '#0a0a0a',
        primary: {
          DEFAULT: '#131313',
          foreground: '#ffffff',
        },
        secondary: {
          DEFAULT: '#f5f3f1',
          foreground: '#131313',
        },
        destructive: {
          DEFAULT: '#ef4444',
          foreground: '#fafafa',
        },
        muted: {
          DEFAULT: '#f5f3f1',
          foreground: '#515151',
        },
        accent: {
          DEFAULT: '#131313',
          foreground: '#ffffff',
        },
        popover: {
          DEFAULT: '#131313',
          foreground: '#f5f3f1',
        },
        card: {
          DEFAULT: '#f5f3f1',
          foreground: '#0a0a0a',
        },
      },
      borderRadius: {
        lg: '0.9375rem',
        md: 'calc(0.9375rem - 2px)',
        sm: 'calc(0.9375rem - 4px)',
      },
    },
  },
  plugins: [],
};