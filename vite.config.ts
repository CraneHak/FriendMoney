import { defineConfig } from 'vite';

// Relative base so the build also works inside the Android WebView (file:// assets).
export default defineConfig({ base: './' });
