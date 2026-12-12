/** @type {import('tailwindcss').Config} */
export default {
    content: ['./index.html', './src/**/*.{js,jsx}'],
    theme: {
        extend: {
            fontFamily: {
                sans: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
                serif: ['"Instrument Serif"', 'Georgia', 'serif'],
                mono: ['"JetBrains Mono"', 'monospace'],
            },
            colors: {
                bone: '#F4F3EE',
                ink: '#0D0D0D',
                acid: '#D4FF00',
                cobalt: '#2541FF',
                mint: '#00E08E',
                coral: '#FF4438',
            },
            boxShadow: {
                brutal: '4px 4px 0px #0D0D0D',
                'brutal-sm': '2px 2px 0px #0D0D0D',
                'brutal-lg': '6px 6px 0px #0D0D0D',
            },
        },
    },
    plugins: [],
};
