import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

interface NodeIncomingReq {
  method?: string;
  on: (event: string, listener: (chunk?: unknown) => void) => void;
}

interface NodeServerRes {
  statusCode: number;
  setHeader: (name: string, value: string) => void;
  end: (body?: string) => void;
}

function readRequestBody(req: NodeIncomingReq): Promise<string> {
  return new Promise((resolve, reject) => {
    const parts: string[] = [];
    req.on('data', (chunk) => {
      if (chunk !== undefined) parts.push(String(chunk));
    });
    req.on('end', () => resolve(parts.join('')));
    req.on('error', (err) => reject(err));
  });
}

function localLlmProxyPlugin(): Plugin {
  return {
    name: 'local-llm-proxy',
    configureServer(server) {
      server.middlewares.use('/__llm_proxy', async (rawReq, rawRes) => {
        const req = rawReq as unknown as NodeIncomingReq;
        const res = rawRes as unknown as NodeServerRes;
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('Method Not Allowed');
          return;
        }
        try {
          const rawBody = await readRequestBody(req);
          const parsed = JSON.parse(rawBody) as {
            url?: string;
            method?: string;
            headers?: Record<string, string>;
            body?: string;
          };
          if (!parsed.url || !/^https?:\/\//i.test(parsed.url)) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: { message: '无效的目标接口地址' } }));
            return;
          }
          const nodeFetch = (globalThis as unknown as {
            fetch: (
              input: string,
              init?: { method?: string; headers?: Record<string, string>; body?: string },
            ) => Promise<{
              status: number;
              headers: { get: (name: string) => string | null };
              text: () => Promise<string>;
            }>;
          }).fetch;
          const upstream = await nodeFetch(parsed.url, {
            method: parsed.method || 'GET',
            headers: parsed.headers || {},
            body: parsed.method === 'POST' ? parsed.body : undefined,
          });
          const text = await upstream.text();
          res.statusCode = upstream.status;
          res.setHeader(
            'Content-Type',
            upstream.headers.get('content-type') || 'application/json; charset=utf-8',
          );
          res.end(text);
        } catch (error) {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          const message = error instanceof Error ? error.message : '本地代理请求失败';
          res.end(JSON.stringify({ error: { message } }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localLlmProxyPlugin()],
  base: './',
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});