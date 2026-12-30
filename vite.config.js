import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Serves api/*.js during `npm run dev`, the way Vercel does in production.
function devApi() {
  return {
    name: 'dev-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const name = req.url.match(/^\/api\/([a-z]+)(?:\?|$)/)?.[1];
        if (!name) return next();
        try {
          const mod = await server.ssrLoadModule(`/api/${name}.js`);
          const out = await mod.GET(new Request(new URL(req.url, 'http://localhost')));
          res.statusCode = out.status;
          out.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(await out.text());
        } catch (err) {
          next(err);
        }
      });
    },
  };
}

export default defineConfig(({ mode, command }) => {
  if (command === 'serve') {
    for (const [k, v] of Object.entries(loadEnv(mode, process.cwd(), ''))) process.env[k] ??= v;
  }
  return { plugins: [react(), devApi()] };
});
