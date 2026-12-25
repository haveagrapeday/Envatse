import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

// Set by .github/workflows/deploy.yml. Lovable and local dev keep the default setup.
const isGitHubPages = process.env["GITHUB_PAGES"] === "true";

export default defineConfig(({ command }) => ({
  base: isGitHubPages ? "/Envatse/" : "/",
  plugins: [
    tailwindcss(),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      // Fail the build if server-only code reaches the client bundle.
      importProtection: {
        behavior: "error",
        client: { files: ["**/server/**"], specifiers: ["server-only"] },
      },
      // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
      server: { entry: "server" },
      // GitHub Pages serves static files only: render every route to HTML at build time.
      // The SPA shell becomes 404.html so unknown URLs still load the app.
      ...(isGitHubPages && {
        prerender: { enabled: true, crawlLinks: false, failOnError: true },
        spa: { enabled: true, maskPath: "/?shell", prerender: { outputPath: "/404.html" } },
      }),
    }),
    // Build only. Targets Cloudflare unless a preset is set, e.g. with NITRO_PRESET.
    command === "build" && !isGitHubPages && nitro({ defaultPreset: "cloudflare-module" }),
    viteReact(),
  ],
  css: { transformer: "lightningcss" },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
      "@tanstack/query-core",
    ],
  },
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
    ],
    ignoreOutdatedRequests: true,
  },
  server: { host: "::", port: 8080 },
}));
