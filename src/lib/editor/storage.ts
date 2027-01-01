import 'server-only';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Octokit } from 'octokit';
import { blogSource, changelogSource, source } from '@/lib/source';
import { gitConfig } from '@/lib/shared';
import { getOAuthApp, getSessionToken } from './session';

export interface EditorFile {
  content: string;
  /** Git blob ID of the content, to detect changes made by others */
  version: string;
}

export interface EditorImage {
  /** path in the repository */
  path: string;
  data: Buffer;
}

export interface EditorStorage {
  read: (file: string) => Promise<EditorFile>;
  /** Throws `ConflictError` when the file is no longer at `version`. */
  write: (file: string, content: string, version: string, images: EditorImage[]) => Promise<void>;
}

export class ConflictError extends Error {
  /** @param current - the file as it is now */
  constructor(readonly current: EditorFile) {
    super('The file was changed by someone else');
  }
}

export type Access =
  | { type: 'granted'; storage: EditorStorage; user?: string }
  | { type: 'login' }
  | { type: 'forbidden'; user: string }
  | { type: 'unconfigured' };

const owner = gitConfig.user;
const repo = gitConfig.repo;
const branch = gitConfig.branch;

/** The repository path of an editable page, from the segments after `/edit`. */
export function getEditablePage(segments: string[]): { file: string; url: string } | undefined {
  const [collection, ...rest] = segments;
  const sources = { docs: source, blog: blogSource, changelog: changelogSource };
  if (!Object.hasOwn(sources, collection)) return;

  // only known pages, so the path cannot point to other files
  const name = rest.join('/');
  const page = sources[collection as keyof typeof sources]
    .getPages()
    .find((page) => page.path === name);
  if (!page) return;

  return {
    file: `content/${collection}/${page.path}`,
    url: collection === 'changelog' ? '/changelog' : page.url,
  };
}

/** What the current visitor may do. Call it before every read and write. */
export async function getAccess(): Promise<Access> {
  if (process.env.NODE_ENV === 'development') return { type: 'granted', storage: localStorage };
  if (!getOAuthApp()) return { type: 'unconfigured' };

  const token = await getSessionToken();
  if (!token) return { type: 'login' };

  const octokit = new Octokit({ auth: token });
  try {
    const { data: user } = await octokit.rest.users.getAuthenticated();
    const canPush = await octokit.rest.repos.get({ owner, repo }).then(
      ({ data }) => data.permissions?.push === true,
      (error) => {
        if (isStatus(error, 403, 404)) return false;
        throw error;
      },
    );

    if (!canPush) return { type: 'forbidden', user: user.login };
    return { type: 'granted', storage: createGitHubStorage(octokit), user: user.login };
  } catch (error) {
    // expired or revoked token
    if (isStatus(error, 401)) return { type: 'login' };
    throw error;
  }
}

function isStatus(error: unknown, ...codes: number[]) {
  return error instanceof Error && 'status' in error && codes.includes(error.status as number);
}

function blobId(content: string) {
  const data = Buffer.from(content);
  return createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex');
}

/** Files on disk, for `next dev`. */
const localStorage: EditorStorage = {
  async read(file) {
    const content = await readFile(resolveLocal(file), 'utf8');
    return { content, version: blobId(content) };
  },
  async write(file, content, version, images) {
    const current = await this.read(file);
    if (current.version !== version) throw new ConflictError(current);

    for (const image of images) {
      const target = resolveLocal(image.path);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, image.data, { flag: 'wx' });
    }
    await writeFile(resolveLocal(file), content);
  },
};

function resolveLocal(file: string) {
  return path.join(/* turbopackIgnore: true */ process.cwd(), file);
}

/** Commits to the repository, as the signed in user. */
function createGitHubStorage(octokit: Octokit): EditorStorage {
  async function read(file: string) {
    const { repository } = await octokit.graphql<{
      repository: {
        ref: { target: { oid: string } } | null;
        object: { oid: string; text: string | null } | null;
      };
    }>(
      `query ($owner: String!, $repo: String!, $ref: String!, $file: String!) {
        repository(owner: $owner, name: $repo) {
          ref(qualifiedName: $ref) { target { oid } }
          object(expression: $file) { ... on Blob { oid text } }
        }
      }`,
      { owner, repo, ref: `refs/heads/${branch}`, file: `${branch}:${file}` },
    );

    if (!repository.ref || typeof repository.object?.text !== 'string')
      throw new Error(`${file} does not exist on ${branch}`);

    return {
      head: repository.ref.target.oid,
      content: repository.object.text,
      version: repository.object.oid,
    };
  }

  return {
    async read(file) {
      const { content, version } = await read(file);
      return { content, version };
    },
    async write(file, content, version, images) {
      const current = await read(file);
      if (current.version !== version)
        throw new ConflictError({ content: current.content, version: current.version });

      // one commit for the page and its images, refused when the branch moved since `read()`
      await octokit.graphql(
        `mutation ($input: CreateCommitOnBranchInput!) {
          createCommitOnBranch(input: $input) { commit { oid } }
        }`,
        {
          input: {
            branch: { repositoryNameWithOwner: `${owner}/${repo}`, branchName: branch },
            expectedHeadOid: current.head,
            message: { headline: `Update ${file}` },
            fileChanges: {
              additions: [
                { path: file, contents: Buffer.from(content).toString('base64') },
                ...images.map((image) => ({
                  path: image.path,
                  contents: image.data.toString('base64'),
                })),
              ],
            },
          },
        },
      );
    },
  };
}

export function getVersion(content: string) {
  return blobId(content);
}
