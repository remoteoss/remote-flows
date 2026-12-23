---
targets:
  ocr:
    include:
      - '**/*.test.ts'
      - '**/*.test.tsx'
      - '**/*.css'
      - '**/*.md'
      - '.opencodereview/**'
      - 'src/tests/**'
      - 'src/**/tests/**'
      - 'src/**/__tests__/**'
      - 'example/e2e/**/*.{ts,tsx}'
      - 'apps/angular/e2e/**/*.{ts,tsx}'
    exclude:
      - '**/node_modules/**'
      - '**/dist/**'
      - '**/coverage/**'
      - '**/out/**'
      - 'packages/core/src/client/**/*.gen.ts'
      - 'pnpm-lock.yaml'
      - 'snapshots/**'
      - 'docs/screenshots/**'
      - 'CHANGELOG.md'
      - '**/*.svg'
      - '**/*.png'
      - '**/*.jpg'
      - '**/*.jpeg'
      - '**/*.gif'
      - '**/*.webp'
      - '**/*.woff'
      - '**/*.woff2'
      - 'example/pnpm-lock.yaml'
---
