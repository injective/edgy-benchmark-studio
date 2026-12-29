import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const proxy = {
  '/api/library': 'http://127.0.0.1:4175',
  '/api/ai-studio': 'http://127.0.0.1:4175',
  '/api': 'http://127.0.0.1:4174',
};

export default defineConfig({
  plugins: [react()],
  server: { strictPort: true, proxy },
  preview: { strictPort: true, proxy },
});
