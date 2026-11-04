import type { Config } from 'tailwindcss';
const config: Config = { content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'], theme: { extend: { colors: { navy: '#112747', azure: '#2478e5', mist: '#f3f6fa', teal: '#119c88' }, boxShadow: { soft: '0 12px 32px rgba(17,39,71,.06)' } } }, plugins: [] };
export default config;
