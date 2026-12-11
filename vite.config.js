import { defineConfig } from 'vite';
import { execSync } from 'node:child_process';

// Build stamp shown in the parent area, so parents can see which version runs.
let commit = 'dev';
try {
  commit = execSync('git rev-parse --short HEAD').toString().trim();
} catch {
  // not a git checkout
}
const stamp = `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · ${commit}`;

export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 2000 },
  define: { __BUILD__: JSON.stringify(stamp) },
});
