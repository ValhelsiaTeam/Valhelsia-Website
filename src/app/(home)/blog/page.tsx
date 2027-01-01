import type { Metadata } from 'next';
import { blogAuthors, blogSource } from '@/lib/source';
import { getPosts } from '@/lib/blog';
import { BlogCards } from '@/components/blog';

export const metadata: Metadata = {
  title: 'Blog',
  description: 'News and announcements from the Valhelsia team.',
};

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-(--fd-layout-width) px-4 py-12">
      <h1 className="mb-2 text-3xl font-semibold">Blog</h1>
      <p className="mb-8 text-fd-muted-foreground">
        News and announcements from the Valhelsia team.
      </p>
      <BlogCards posts={getPosts(blogSource.getPages(), blogAuthors)} />
    </div>
  );
}
