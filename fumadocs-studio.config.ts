import { defineConfig } from '@fumadocs-editor/studio';

export default defineConfig({
  // wiki pages, blog posts and changelog entries
  root: 'content',
  server: './studio.server.ts',
  media: {
    // store new images in `public/wiki`, where the site serves them
    async upload(file) {
      const res = await fetch('/__upload', {
        method: 'POST',
        headers: { 'x-filename': encodeURIComponent(file.name) },
        body: file,
      });
      if (!res.ok) throw new Error(await res.text());
      return ((await res.json()) as { src: string }).src;
    },
    onError(error) {
      alert(error instanceof Error ? error.message : 'Upload failed');
    },
  },
});
