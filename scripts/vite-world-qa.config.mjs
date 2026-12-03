import { defineConfig } from 'vite';

// A separate review server stays stable while other work edits the shared workspace.
export default defineConfig({ server: { hmr: false, watch: null, strictPort: true } });
