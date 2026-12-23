import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  // viteSingleFile puts the code and styles inside dist/index.html. Browsers
  // refuse to load separate script files from a double-clicked page, so one
  // file is what lets people use the app without installing anything.
  plugins: [react(), viteSingleFile()],
  // Relative paths, because GitHub Pages serves the site from a sub-folder
  // (username.github.io/engineering-tools/) and absolute paths would break there.
  base: "./",
});
