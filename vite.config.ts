import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';
import { onRequestPost } from './functions/api/describir-cuadro';

/**
 * Ejecuta localmente `POST /api/describir-cuadro` durante `npm run dev`
 * leyendo `GEMINI_API_KEY` en caliente desde `.env` (sin exponerla jamás al navegador).
 */
function apiLocalIAPlugin(mode: string): Plugin {
  return {
    name: 'avg-api-local-ia',
    configureServer(server) {
      server.middlewares.use('/api/describir-cuadro', async (req, res, next) => {
        if (req.method !== 'POST') return next();
        try {
          const env = loadEnv(mode, process.cwd(), '');
          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const bodyBuffer = Buffer.concat(chunks);

          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (Array.isArray(v)) headers.set(k, v.join(', '));
            else if (typeof v === 'string') headers.set(k, v);
          }

          const webReq = new Request('http://localhost/api/describir-cuadro', {
            method: 'POST',
            headers,
            body: bodyBuffer,
          });

          const webRes = await onRequestPost({
            request: webReq,
            env: {
              GEMINI_API_KEY: env.GEMINI_API_KEY || process.env.GEMINI_API_KEY,
              VITE_SUPABASE_URL: env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL,
              VITE_SUPABASE_ANON_KEY: env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY,
            },
          });

          res.statusCode = webRes.status;
          webRes.headers.forEach((valor, clave) => res.setHeader(clave, valor));
          const texto = await webRes.text();
          res.end(texto);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=UTF-8');
          res.end(JSON.stringify({ error: (err as Error).message || 'Error interno en servidor local de IA.' }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), apiLocalIAPlugin(mode)],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
}));
