import { createGetUrl } from 'fumadocs-core/source';

export const appName = 'Valhelsia';
/** name of the docs section */
export const wikiName = 'Valhelsia Wiki';
export const siteUrl = 'https://wiki.valhelsia.net';
export const docsRoute = '/docs';
export const docsImageRoute = '/og/docs';

export const gitConfig = {
  user: 'JimmyGhedinMiretek',
  repo: 'Valhelsia-Website',
  branch: 'main',
};

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, 'image.png'];

  return { segments, url: getImageUrl(segments, page.locale) };
}
