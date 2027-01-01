import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { StudioServerConfig } from '@fumadocs-editor/studio';

const publicDir = path.resolve('public');
const maxBytes = 10 * 1024 * 1024;

type Plugin = NonNullable<NonNullable<StudioServerConfig['vite']>['plugins']>[number];

/** Saves the images added in the editor to `public/wiki`. */
const upload: Plugin = {
  name: 'wiki-upload',
  configureServer(server) {
    server.middlewares.use('/__upload', async (req, res) => {
      const fail = (status: number, message: string) => {
        res.statusCode = status;
        res.end(message);
      };

      try {
        // browsers only send this header from the editor itself, not from other sites
        const header = req.headers['x-filename'];
        if (req.method !== 'POST' || typeof header !== 'string') return fail(400, 'Bad request');

        const { name, ext } = path.parse(decodeURIComponent(header).toLowerCase());
        if (!/^\.(png|jpe?g|webp|gif|avif)$/.test(ext)) return fail(415, 'Unsupported image type');

        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > maxBytes) return fail(413, 'Images are limited to 10 MB');
          chunks.push(chunk);
        }

        const slug = name.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'image';
        const file = `${slug}-${Date.now().toString(36)}${ext}`;
        await mkdir(path.join(publicDir, 'wiki'), { recursive: true });
        await writeFile(path.join(publicDir, 'wiki', file), Buffer.concat(chunks), { flag: 'wx' });

        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ src: `/wiki/${file}` }));
      } catch (error) {
        fail(500, error instanceof Error ? error.message : 'Upload failed');
      }
    });
  },
};

const config: StudioServerConfig = {
  vite: { publicDir, plugins: [upload] },
};

export default config;
