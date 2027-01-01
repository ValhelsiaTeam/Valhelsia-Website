import { llms, loader } from 'fumadocs-core/source';
import { defineCollections, defineDocs } from 'fumadocs-mdx/macro';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import { z } from 'zod';
import { type BlogAuthor, blogPageSchema } from './blog';
import { docsRoute } from './shared';

const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    schema: pageSchema,
  },
  meta: {
    schema: metaSchema,
  },
});

// See https://fumadocs.dev/docs/headless/source-api for more info
export const source = loader(docs.toFumadocsSource(), {
  baseUrl: docsRoute,
});

export const docsLlms = llms(source, {
  renderPage: async (page) => `# ${page.data.title} (${page.url})

${await page.data.getText('processed')}`,
});

const blog = defineCollections({
  type: 'doc',
  dir: 'content/blog',
  schema: blogPageSchema,
});

export const blogSource = loader(blog.toFumadocsSource(), {
  baseUrl: '/blog',
});

/** Authors that posts refer to by key in their `authors` frontmatter. */
export const blogAuthors: Record<string, BlogAuthor> = {
  valhelsia: {
    name: 'Valhelsia Team',
  },
};

export const changelogPageSchema = pageSchema.extend({
  date: z.iso.date().or(z.date()),
});

const changelog = defineCollections({
  type: 'doc',
  dir: 'content/changelog',
  // the timeline renders every entry, so load them upfront
  async: false,
  schema: changelogPageSchema,
});

export const changelogSource = loader(changelog.toFumadocsSource(), {
  baseUrl: '/changelog',
});
