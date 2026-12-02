import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  define: {
    // 测试固定使用 Mock 数据，不受本地 .env.local（VITE_USE_MOCK=false）影响
    'import.meta.env.VITE_USE_MOCK': JSON.stringify('true'),
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'happy-dom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: [
        'src/lib/rbac.ts',
        'src/services/mock/rbac.ts',
        'src/services/api/client.ts',
      ],
    },
  },
})
