import type { Metadata } from 'next';
import { buttonVariants } from 'fumadocs-ui/components/ui/button';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { PageEditor } from '@/components/editor/client';
import { type Access, getAccess, getEditablePage } from '@/lib/editor/storage';
import { gitConfig } from '@/lib/shared';

export const metadata: Metadata = {
  title: 'Edit page',
  robots: { index: false, follow: false },
};

export default async function Page(props: PageProps<'/edit/[...path]'>) {
  const segments = (await props.params).path.map(decodeURIComponent);
  const page = getEditablePage(segments);
  if (!page) notFound();

  const access = await getAccess();
  if (access.type !== 'granted')
    return <NoAccess access={access} path={`/edit/${segments.join('/')}`} url={page.url} />;

  const { content, version, proposalUrl } = await access.storage.read(page.file);
  return (
    <PageEditor
      segments={segments}
      content={content}
      version={version}
      url={page.url}
      mode={access.mode}
      proposalUrl={proposalUrl}
      user={access.user}
    />
  );
}

function NoAccess({
  access,
  path,
  url,
}: {
  access: Exclude<Access, { type: 'granted' }>;
  path: string;
  url: string;
}) {
  let title: string;
  let description: string;
  let action: ReactNode;

  if (access.type === 'login') {
    title = 'Sign in to edit';
    description = 'The team publishes changes directly. Changes from everyone else are reviewed first, in a pull request.';
    action = (
      // a plain link: signing in leaves the site
      <a
        href={`/api/editor/login?next=${encodeURIComponent(path)}`}
        className={buttonVariants({ variant: 'primary' })}
      >
        Sign in with GitHub
      </a>
    );
  } else if (access.type === 'forbidden') {
    title = 'You cannot edit this page';
    description = `${access.user} does not have write access to ${gitConfig.user}/${gitConfig.repo}.`;
    action = (
      <form action="/api/editor/logout" method="post">
        <button type="submit" className={buttonVariants({ variant: 'secondary' })}>
          Use another account
        </button>
      </form>
    );
  } else {
    title = 'The editor is not set up';
    description = 'Editing on the site needs a GitHub App. The steps are in the README.';
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-3 px-4 py-16">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-fd-muted-foreground">{description}</p>
      <div className="mt-3 flex gap-3">
        {action}
        <a href={url} className={buttonVariants({ variant: 'outline' })}>
          Back to the page
        </a>
      </div>
    </main>
  );
}
