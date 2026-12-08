import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // razvoj: klici /api gredo na Gateway (isti izvor, brez CORS)
  server: { proxy: { '/api': 'http://localhost:8080' } },
})
