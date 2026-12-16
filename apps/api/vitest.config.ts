import { defineConfig } from 'vitest/config'
export default defineConfig({
  test: {
    env: { NODE_ENV: 'test', OWNER_PASSWORD: 'Owner-Test-Pass-2026x', DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'mysql://ptt:ptt@127.0.0.1:3306/ptt_test' },
    testTimeout: 30000,
    hookTimeout: 60000,
    fileParallelism: false,
  },
})
