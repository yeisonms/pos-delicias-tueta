import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

/**
 * Middleware exclusivo de desarrollo local (`npm run dev`) para simular
 * las funciones Serverless de Vercel ubicadas en `/api/*` usando las variables de `.env`.
 */
function localVercelApiPlugin(mode: string): Plugin {
  return {
    name: "local-vercel-api",
    configureServer(server) {
      const env = loadEnv(mode, process.cwd(), "");
      for (const [k, v] of Object.entries(env)) {
        if (process.env[k] === undefined) {
          process.env[k] = v;
        }
      }

      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/api/reconcile-transfers")) {
          return next();
        }

        try {
          const parsedUrl = new URL(req.url, "http://localhost");
          const query: Record<string, string> = {};
          parsedUrl.searchParams.forEach((v, k) => {
            query[k] = v;
          });

          let rawBody = "";
          if (req.method === "POST") {
            await new Promise<void>((resolve, reject) => {
              req.on("data", (chunk) => {
                rawBody += chunk;
              });
              req.on("end", () => resolve());
              req.on("error", reject);
            });
          }

          const vercelReq = Object.assign(req, {
            query,
            body: rawBody ? JSON.parse(rawBody) : {},
          });

          const vercelRes = Object.assign(res, {
            status(code: number) {
              res.statusCode = code;
              return vercelRes;
            },
            json(payload: unknown) {
              if (!res.headersSent) {
                res.setHeader("Content-Type", "application/json; charset=utf-8");
              }
              res.end(JSON.stringify(payload));
              return vercelRes;
            },
          });

          const mod = await server.ssrLoadModule("/api/reconcile-transfers.ts");
          await mod.default(vercelReq, vercelRes);
        } catch (err: any) {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(
            JSON.stringify({
              error: err?.message || "Error ejecutando /api/reconcile-transfers en local",
            })
          );
        }
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    mode === "development" && localVercelApiPlugin(mode),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: [
        "favicon.ico",
        "favicon-32x32.png",
        "apple-touch-icon.png",
        "logo-tueta.png",
        "tueta-mascota.jpg",
        "og-tueta.jpg",
      ],
      workbox: {
        navigateFallbackDenylist: [/^\/~oauth/, /^\/api\//],
      },
      manifest: {
        name: "Las Delicias de Tueta",
        short_name: "Delicias Tueta",
        description: "Sistema de gestión POS y tienda online para Las Delicias de Tueta — Heladería y Frutería.",
        theme_color: "#AE3264",
        background_color: "#FEF8FA",
        display: "standalone",
        orientation: "portrait",
        scope: "/",
        start_url: "/",
        icons: [
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
