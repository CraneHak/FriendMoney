/** @type {import('tailwindcss').Config} */
export default {
  // relative: paths resolve from this file, not from the shell's working folder
  content: { relative: true, files: ['./index.html', './src/**/*.ts'] },
  theme: { extend: {} },
  plugins: [],
};
