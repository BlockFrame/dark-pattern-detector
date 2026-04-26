/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: 'class',
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                brand: {
                    obsidian: '#111827',
                    cyan: '#00D7C7',
                    warning: '#F97316',
                    coral: '#FF6B6B',
                    mint: '#9AF5C9',
                    ink: '#172033',
                }
            },
            backdropBlur: {
                xs: '2px',
            },
            fontFamily: {
                sans: ['Aptos', 'Manrope', 'ui-sans-serif', 'sans-serif'],
                mono: ['JetBrains Mono', 'SFMono-Regular', 'monospace'],
            },
            keyframes: {
                slide: {
                    '0%': { transform: 'translateX(-100%)' },
                    '100%': { transform: 'translateX(100%)' },
                }
            },
            animation: {
                slide: 'slide 2s linear infinite',
            }
        },
    },
    plugins: [],
}
