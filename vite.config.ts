import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const API_ORIGIN = "https://converter-backend-f6iw.onrender.com";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // Same-origin /api so the SameSite=Strict session cookie stays first-party.
  const apiProxy: ProxyOptions = {
    target: env.VITE_DEV_API_PROXY || API_ORIGIN,
    changeOrigin: true,
    secure: true,
    configure: (proxy) => {
      proxy.on("proxyRes", (proxyRes) => {
        const cookies = proxyRes.headers["set-cookie"];
        if (!cookies) return;
        proxyRes.headers["set-cookie"] = cookies.map((cookie) =>
          cookie.replace(/;\s*Secure/gi, "").replace(/;\s*SameSite=Strict/gi, "; SameSite=Lax"),
        );
      });
    },
  };
  return {
    plugins: [react(), tailwindcss()],
    server: { port: 5173, strictPort: true, proxy: { "/api": apiProxy } },
    preview: { port: 5173, strictPort: true, proxy: { "/api": apiProxy } },
  };
});
