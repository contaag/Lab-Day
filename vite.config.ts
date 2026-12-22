import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base './' sorgt dafuer, dass GitHub Pages unter jedem Repo-Namen funktioniert.
export default defineConfig({
  plugins: [react()],
  base: './',
});
