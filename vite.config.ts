import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// relative paths, so it works under any GitHub Pages repo name
export default defineConfig({ base: './', plugins: [react()] })
