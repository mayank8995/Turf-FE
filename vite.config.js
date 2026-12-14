import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// The app calls the backend directly at VITE_API_URL (see .env), so no dev proxy is needed.
export default defineConfig({
  plugins: [react()],
})
