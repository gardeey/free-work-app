import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { fileURLToPath, URL } from "node:url";

// Build output goes to ../web, which the FastAPI server already serves as static files.
// Hashed asset names + the generated service worker replace the old hand-written sw.js
// and its manual SHELL cache-name bump.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/*.png"],
      manifest: {
        name: "Exertify",
        short_name: "Exert",
        description: "PPL workout tracker",
        display: "standalone",
        start_url: "/",
        scope: "/",
        background_color: "#100f0d",
        theme_color: "#100f0d",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // App shell only. /api/* is never cached — the in-app localStorage cache covers offline.
        globPatterns: ["**/*.{js,css,html,png,svg,woff2}"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: {
    outDir: "../web",
    emptyOutDir: true,
    sourcemap: false,
  },
  server: {
    port: 5173,
    // Point the dev server at whichever API you want: the real service (8100) or a mock.
    proxy: { "/api": process.env.API_ORIGIN ?? "http://127.0.0.1:8100" },
  },
});
