import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Chemins relatifs : le site fonctionne sous /nacre/ sur GitHub Pages comme en local.
  base: './',
  plugins: [react()],
  test: { include: ['tests/**/*.test.ts'] },
})
