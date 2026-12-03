import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

// 联调测试直连真实后端；可用 VITE_API_BASE 覆盖地址。
const API_BASE = process.env.VITE_API_BASE || 'http://localhost:8080/api/v1'

export default defineConfig({
  plugins: [react()],
  define: {
    // 测试固定走真实 API，不再注入 Mock 数据。
    'import.meta.env.VITE_USE_MOCK': JSON.stringify('false'),
    'import.meta.env.VITE_API_BASE': JSON.stringify(API_BASE),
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
    // 多个测试文件会写同一个 SQLite 演示库，串行执行避免锁冲突。
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: [
        'src/services/api/client.ts',
        'src/services/api/rbac.ts',
        'src/services/api/agent.ts',
        'src/services/api/prompt.ts',
        'src/lib/rbac.ts',
      ],
    },
  },
})
