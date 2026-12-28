import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // A visitor on another device (demo client, LAN user) opens the app at this
  // PC's IP: the app then calls its own origin for the API — this proxy passes
  // those calls to the Python backend on port 8010 (8000 is taken by another
  // local app). host: true makes Vite listen on the LAN address too (it
  // otherwise binds localhost only).
  server: {
    host: true,
    proxy: {
      '/api': 'http://localhost:8010',
    },
  },
})
