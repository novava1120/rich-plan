import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // This computer only; port differs from nova前線基地 (5173) and family-wallet (5174)
    host: 'localhost',
    port: 5175,
    strictPort: true,
  },
})
