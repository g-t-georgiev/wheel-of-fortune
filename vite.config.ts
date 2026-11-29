import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite-plus';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  resolve: {
    alias: {
      '@wheel/shared': path.resolve(__dirname, 'packages/shared/src/index.ts'),
    },
  },
  fmt: {
    printWidth: 100,
    tabWidth: 2,
    useTabs: false,
    semi: true,
    singleQuote: true,
    trailingComma: 'es5',
    endOfLine: 'lf',
    insertFinalNewline: true,
    ignorePatterns: ['dist/**', 'node_modules/**', 'apps/*/dist/**', 'packages/*/dist/**', '_site/**'],
  },
  lint: {
    categories: {
      correctness: 'error',
      suspicious: 'warn',
    },
    rules: {
      'no-unused-vars': 'warn',
      'no-underscore-dangle': 'off',
      'unicorn/no-useless-spread': 'off',
      'unicorn/no-array-sort': 'off',
    },
    ignorePatterns: ['**/dist/**', '**/node_modules/**', '_site/**'],
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
