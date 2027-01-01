import { source } from '@/lib/source';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { baseOptions } from '@/lib/layout.shared';
import { wikiName } from '@/lib/shared';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { default: wikiName, template: `%s | ${wikiName}` },
};

export default function Layout({ children }: LayoutProps<'/docs'>) {
  const { links, ...options } = baseOptions(wikiName);

  return (
    <DocsLayout
      tree={source.getPageTree()}
      {...options}
      // only the icons: the sidebar is for the wiki pages
      links={links?.filter((link) => link.type === 'icon')}
    >
      {children}
    </DocsLayout>
  );
}
