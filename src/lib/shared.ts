import { createGetUrl } from 'fumadocs-core/source';

export const appName = 'Valhelsia';
/** name of the docs section */
export const wikiName = 'Valhelsia Wiki';
export const siteUrl = 'https://wiki.valhelsia.net';
export const docsRoute = '/docs';
export const docsImageRoute = '/og/docs';

export const gitConfig = {
  user: 'ValhelsiaTeam',
  repo: 'Valhelsia-Website',
  /** where the next version is prepared, and where changes are proposed */
  branch: 'main',
  /** what the site is deployed from */
  liveBranch: 'live',
};

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, 'image.png'];

  return { segments, url: getImageUrl(segments, page.locale) };
}
