import os from "node:os";
import { defineConfig, type Plugin } from "vite";

/** Print the phone URL loudly once the dev server is up. */
function lanBanner(): Plugin {
  return {
    name: "burnedin-lan-banner",
    configureServer(server) {
      server.httpServer?.once("listening", () => {
        const port = (server.httpServer?.address() as { port: number } | null)?.port ?? server.config.server.port ?? 5173;
        const urls: string[] = [];
        for (const list of Object.values(os.networkInterfaces())) {
          for (const nic of list ?? []) {
            if (nic.family === "IPv4" && !nic.internal) urls.push(`http://${nic.address}:${port}/`);
          }
        }
        const line = "=".repeat(64);
        const out = [
          "",
          line,
          "  BURNEDIN greybox (Three.js)",
          "",
          urls.length
            ? "  PLAY ON YOUR PHONE (same Wi-Fi), open one of:\n" + urls.map((u) => `      ${u}`).join("\n")
            : "  No LAN address found. Check you are on Wi-Fi.",
          "",
          `  On this computer: http://localhost:${port}/`,
          "  If the phone cannot connect, allow Node.js through Windows Firewall (Private networks).",
          line,
          "",
        ];
        setTimeout(() => console.log(out.join("\n")), 50);
      });
    },
  };
}

export default defineConfig({
  plugins: [lanBanner()],
  server: { host: true, port: 5173, strictPort: false },
  preview: { host: true, port: 4173 },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks: (id) => (id.includes("node_modules") && id.includes("three") ? "three" : undefined),
      },
    },
  },
});
