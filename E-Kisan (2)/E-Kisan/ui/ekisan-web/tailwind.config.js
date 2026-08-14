/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                emerald: {
                    50: '#ecfdf5',
                    100: '#d1fae5',
                    500: '#10b981',
                    600: '#059669',
                    700: '#047857',
                    900: '#064e3b',
                },
                leaf: '#4ade80',
                soil: '#8d6e63',
            },
            backgroundImage: {
                'hero-pattern': "url('https://images.unsplash.com/photo-1625246333195-bf7913253e75?q=80&w=2070&auto=format&fit=crop')",
            }
        },
    },
    plugins: [],
}
