import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import process from "node:process";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    react(),
    // The shared copy (ED_SHARE=1) keeps its own data, apart from the test data.
    cloudflare({ persistState: process.env.ED_SHARE ? { path: ".wrangler/share-state" } : true }),
  ],
  // Allow the temporary share link (a trycloudflare.com address) to reach the preview.
  preview: { allowedHosts: [".trycloudflare.com"] },
});
