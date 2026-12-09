import { fileURLToPath } from 'node:url';

// Point Tailwind at its config by file path, so `vite` works from any working folder.
const config = fileURLToPath(new URL('./tailwind.config.js', import.meta.url));
export default { plugins: { tailwindcss: { config }, autoprefixer: {} } };
