import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({base:'/field/',plugins:[react(),tailwindcss()],server:{allowedHosts:["terminal.local"]},build:{chunkSizeWarningLimit:1200}});
