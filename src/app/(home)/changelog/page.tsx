import type { Metadata } from 'next';
import { Card, Cards } from 'fumadocs-ui/components/card';
import { changelogSource } from '@/lib/source';
import { getMDXComponents } from '@/components/mdx';
import { EditLink } from '@/components/editor/link';
import { ChangelogTimeline, type ChangelogTimelineEntry } from '@/components/changelog';

const patchNotes = [
  { title: 'Valhelsia 7', href: '/docs/modpacks/valhelsia-7/changelog' },
  { title: 'Valhelsia 6', href: '/docs/modpacks/valhelsia-6/changelog' },
  { title: 'Valhelsia 5', href: '/docs/modpacks/valhelsia-5/changelog' },
  { title: 'Valhelsia 3', href: '/docs/modpacks/valhelsia-3/changelog' },
  {
    title: 'Valhelsia: Enhanced Vanilla',
    href: '/docs/modpacks/valhelsia-enhanced-vanilla/changelog',
  },
  { title: 'Valhelsia Structures', href: '/docs/mods/valhelsia-structures/changelog' },
  { title: 'Valhelsia Furniture', href: '/docs/mods/valhelsia-furniture/changelog' },
];

export const metadata: Metadata = {
  title: 'Changelog',
  description: 'What changed on the wiki, and patch notes for our modpacks and mods.',
};

export default function Page() {
  const entries: ChangelogTimelineEntry[] = changelogSource
    .getPages()
    .map((page) => {
      const MDX = page.data.body;

      return {
        id: page.url,
        title: page.data.title,
        date: new Date(page.data.date),
        body: (
          <>
            <MDX components={getMDXComponents()} />
            <EditLink file={`changelog/${page.path}`} />
          </>
        ),
      };
    })
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  return (
    <div className="mx-auto w-full max-w-[900px] px-4 py-12">
      <h1 className="mb-2 text-3xl font-semibold">Changelog</h1>
      <p className="mb-8 text-fd-muted-foreground">What changed on the wiki, and patch notes for our modpacks and mods.</p>
      <ChangelogTimeline entries={entries} />
      <h2 className="mt-12 mb-4 text-xl font-semibold">Modpack and mod patch notes</h2>
      <Cards>
        {patchNotes.map((item) => (
          <Card key={item.href} {...item} />
        ))}
      </Cards>
    </div>
  );
}
