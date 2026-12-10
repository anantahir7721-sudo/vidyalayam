import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vitejs.dev/config/
const buildGeminiKeys = Array.from(
  new Set(
    [
      ...(process.env.GEMINI_API_KEYS || '').split(','),
      ...(process.env.VITE_GEMINI_API_KEYS || '').split(','),
      process.env.GEMINI_API_KEY || '',
      process.env.VITE_GEMINI_API_KEY || '',
      process.env.GEMINI_API_KEY_1 || '',
      process.env.GEMINI_API_KEY_2 || '',
      process.env.VITE_GEMINI_API_KEY_2 || '',
      process.env.GEMINI_API_KEY_3 || '',
      process.env.VITE_GEMINI_API_KEY_3 || '',
      process.env.GEMINI_API_KEY_4 || '',
      process.env.VITE_GEMINI_API_KEY_4 || '',
      process.env.GEMINI_API_KEY_5 || '',
    ]
      .map((k) => k.trim())
      .filter(Boolean)
  )
);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    'import.meta.env.VITE_GEMINI_API_KEY': JSON.stringify(buildGeminiKeys[0] || ''),
    'import.meta.env.VITE_GEMINI_API_KEYS': JSON.stringify(buildGeminiKeys.join(',')),
  },
  server: {
    port: 3000,
    host: true,
    hmr: false,
  },
});
