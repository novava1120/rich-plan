import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ command, isPreview }) => ({
  // GitHub Pages serves the site at https://novava1120.github.io/rich-plan/
  // (dev server stays at http://localhost:5175/ so the launcher URL does not change;
  // `vite preview` mirrors the real path to test the built site)
  base: command === 'build' || isPreview ? '/rich-plan/' : '/',
  plugins: [react(), tailwindcss()],
  server: {
    // This computer only; port differs from nova前線基地 (5173) and family-wallet (5174)
    host: 'localhost',
    port: 5175,
    strictPort: true,
  },
}))
