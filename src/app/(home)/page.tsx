import { Card, Cards } from 'fumadocs-ui/components/card';
import { buttonVariants } from 'fumadocs-ui/components/ui/button';
import Image from 'next/image';
import Link from 'next/link';
import temple from '../../../public/wiki/temple-wide.webp';

const sections = [
  { title: 'Valhelsia 7', href: '/docs/modpacks/valhelsia-7', description: 'Modpack' },
  { title: 'Valhelsia 6', href: '/docs/modpacks/valhelsia-6', description: 'Modpack' },
  {
    title: 'Valhelsia: Enhanced Vanilla',
    href: '/docs/modpacks/valhelsia-enhanced-vanilla',
    description: 'Modpack',
  },
  {
    title: 'Valhelsia Structures',
    href: '/docs/mods/valhelsia-structures',
    description: 'Mod',
  },
  { title: 'Valhelsia Furniture', href: '/docs/mods/valhelsia-furniture', description: 'Mod' },
  {
    title: 'Forbidden and Arcanus',
    href: '/docs/external-mods/forbidden-and-arcanus',
    description: 'External mod',
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-(--fd-layout-width) flex-1 flex-col gap-10 px-4 py-10">
      <Image
        src={temple}
        alt="A temple in a Valhelsia world"
        priority
        placeholder="blur"
        sizes="(max-width: 1400px) 100vw, 1400px"
        className="max-h-80 w-full rounded-xl object-cover"
      />
      <div>
        <h1 className="mb-3 text-3xl font-semibold">Welcome to Valhelsia</h1>
        <p className="mb-6 max-w-2xl text-fd-muted-foreground">
          Find information about our modpacks and mods, some of the mods present in our packs, and
          the changes we have made to them.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/docs" className={buttonVariants({ variant: 'primary' })}>
            Open the wiki
          </Link>
          <Link
            href="/docs/navigation/common-questions"
            className={buttonVariants({ variant: 'outline' })}
          >
            Common questions
          </Link>
        </div>
      </div>
      <Cards>
        {sections.map((section) => (
          <Card key={section.href} {...section} />
        ))}
      </Cards>
    </main>
  );
}
