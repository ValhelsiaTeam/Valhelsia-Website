'use server';
import { compile } from '@mdx-js/mdx';
import { frontmatter } from 'fumadocs-core/content/md/frontmatter';
import { pageSchema } from 'fumadocs-core/source/schema';
import { z } from 'zod';
import { blogPageSchema } from '@/lib/blog';
import { changelogPageSchema } from '@/lib/source';
import {
  ConflictError,
  type EditorFile,
  type EditorImage,
  getAccess,
  getEditablePage,
  getVersion,
} from './storage';

export type SaveResult =
  | { version: string; committed: boolean }
  /** someone else changed the page, `conflict` is their version */
  | { conflict: EditorFile }
  | { error: string };

const schemas: Record<string, z.ZodType> = {
  docs: pageSchema,
  blog: blogPageSchema,
  changelog: changelogPageSchema,
};

const imagePattern = /^\/wiki\/[a-z0-9-]+\.(png|jpg|jpeg|webp|gif|avif)$/;

/** @param form - new images by their URL. The content is not in it: forms turn line breaks into CRLF. */
export async function savePage(
  segments: string[],
  content: string,
  version: string,
  form: FormData,
): Promise<SaveResult> {
  const page =
    Array.isArray(segments) && segments.every((segment) => typeof segment === 'string')
      ? getEditablePage(segments)
      : undefined;
  if (!page || typeof content !== 'string' || typeof version !== 'string' || !(form instanceof FormData))
    return { error: 'Invalid request.' };

  const access = await getAccess();
  if (access.type === 'login') return { error: 'Your session has expired. Sign in again.' };
  if (access.type !== 'granted') return { error: 'You cannot edit this site.' };

  const images: EditorImage[] = [];
  for (const [src, file] of form) {
    if (!(file instanceof File)) continue;
    if (!imagePattern.test(src)) return { error: 'Unsupported image.' };
    images.push({ path: `public${src}`, data: Buffer.from(await file.arrayBuffer()) });
  }

  // a page that does not compile would break the build of the whole site
  const problem = await validate(content, schemas[segments[0]]);
  if (problem) return { error: problem };

  try {
    await access.storage.write(page.file, content, version, images);
    return { version: getVersion(content), committed: access.user !== undefined };
  } catch (error) {
    if (error instanceof ConflictError) return { conflict: error.current };
    console.error(error);
    return { error: 'Could not save the page. Try again.' };
  }
}

async function validate(content: string, schema: z.ZodType): Promise<string | undefined> {
  try {
    const { data, content: body } = frontmatter(content);
    const result = schema.safeParse(data);
    if (!result.success) return `Invalid frontmatter: ${z.prettifyError(result.error)}`;
    await compile(body);
  } catch (error) {
    return `The page has a syntax error: ${error instanceof Error ? error.message : error}`;
  }
}
