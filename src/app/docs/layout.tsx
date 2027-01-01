import { source } from '@/lib/source';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { baseOptions } from '@/lib/layout.shared';
import { wikiName } from '@/lib/shared';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { default: wikiName, template: `%s | ${wikiName}` },
};

/** The grid of `<DocsLayout />`, with a row for the cover above the page and its table of contents. */
const gridTemplate = `"sidebar sidebar header . ."
"sidebar sidebar cover cover cover"
"sidebar sidebar toc-popover toc toc"
"sidebar sidebar tabs toc toc"
"sidebar sidebar main toc toc" 1fr / minmax(min-content, 1fr) var(--fd-sidebar-col) minmax(0, calc(var(--fd-layout-width, 97rem) - var(--fd-sidebar-width) - var(--fd-toc-width))) var(--fd-toc-width) minmax(min-content, 1fr)`;

export default function Layout({ children }: LayoutProps<'/docs'>) {
  const { links, ...options } = baseOptions(wikiName);

  return (
    <DocsLayout
      tree={source.getPageTree()}
      {...options}
      containerProps={{ style: { gridTemplate } }}
      // only the icons: the sidebar is for the wiki pages
      links={links?.filter((link) => link.type === 'icon')}
    >
      {children}
    </DocsLayout>
  );
}
