import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// docs/ é a pasta que o GitHub Pages publica
export default defineConfig({ plugins: [react(), tailwindcss(), viteSingleFile()], build: { outDir: 'docs' } })
