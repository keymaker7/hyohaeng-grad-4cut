import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// 효행초등학교 졸업네컷 웹 포토부스 Vite 설정 (상대 경로 빌드로 어디든 배포 가능)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
  },
});
