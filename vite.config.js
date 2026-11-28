import { defineConfig } from 'vite';

// Rutas relativas para que dist/ funcione en cualquier subcarpeta (itch.io, GitHub Pages).
export default defineConfig({ base: './' });
