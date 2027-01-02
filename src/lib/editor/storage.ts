import 'server-only';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Octokit } from 'octokit';
import { blogSource, changelogSource, source } from '@/lib/source';
import { getAppOctokit } from '@/lib/github-app';
import { gitConfig } from '@/lib/shared';
import { getOAuthApp, getSessionToken } from './session';

export interface EditorFile {
  content: string;
  /** Git blob ID of the content, to detect changes made by others */
  version: string;
  /** the open pull request this content comes from */
  proposalUrl?: string;
}

export interface WriteResult {
  /** the pull request with the changes, when they were not published */
  proposalUrl?: string;
  /** published, but the live branch could not be merged back */
  notMerged?: boolean;
}

export interface EditorImage {
  /** path in the repository */
  path: string;
  data: Buffer;
}

export interface EditorStorage {
  read: (file: string) => Promise<EditorFile>;
  /** Throws `ConflictError` when the file is no longer at `version`. */
  write: (
    file: string,
    content: string,
    version: string,
    images: EditorImage[],
  ) => Promise<WriteResult>;
}

export class ConflictError extends Error {
  /** @param current - the file as it is now */
  constructor(readonly current: EditorFile) {
    super('The file was changed by someone else');
  }
}

/** The person has too many open pull requests. */
export class ProposalLimitError extends Error {}

/** What saving does: write the file, commit to the live branch, or open a pull request. */
export type EditorMode = 'local' | 'publish' | 'propose';

export type Access =
  | { type: 'granted'; mode: EditorMode; storage: EditorStorage; user?: string }
  | { type: 'login' }
  | { type: 'forbidden'; user: string }
  | { type: 'unconfigured' };

const owner = gitConfig.user;
const repo = gitConfig.repo;
const { branch, liveBranch } = gitConfig;
/** open pull requests by person */
export const maxProposals = 5;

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
  if (process.env.NODE_ENV === 'development') return { type: 'granted', mode: 'local', storage: localStorage };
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

    if (canPush)
      return {
        type: 'granted',
        mode: 'publish',
        storage: createLiveStorage(octokit),
        user: user.login,
      };

    const appOctokit = await getAppOctokit();
    if (!appOctokit) return { type: 'forbidden', user: user.login };
    return {
      type: 'granted',
      mode: 'propose',
      storage: createProposalStorage(appOctokit, user),
      user: user.login,
    };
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
    return {};
  },
};

function resolveLocal(file: string) {
  return path.join(/* turbopackIgnore: true */ process.cwd(), file);
}

/** The head of a branch, and a file on it. */
async function readBranch(octokit: Octokit, branch: string, file: string) {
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

/** One commit for the page and its images, refused when the branch is no longer at `head`. */
async function commit(
  octokit: Octokit,
  branch: string,
  head: string,
  message: { headline: string; body?: string },
  file: string,
  content: string,
  images: EditorImage[],
) {
  await octokit.graphql(
    `mutation ($input: CreateCommitOnBranchInput!) {
      createCommitOnBranch(input: $input) { commit { oid } }
    }`,
    {
      input: {
        branch: { repositoryNameWithOwner: `${owner}/${repo}`, branchName: branch },
        expectedHeadOid: head,
        message,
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
}

/** Commits to the live branch as the signed in user, for people with write access. */
function createLiveStorage(octokit: Octokit): EditorStorage {
  return {
    async read(file) {
      const { content, version } = await readBranch(octokit, liveBranch, file);
      return { content, version };
    },
    async write(file, content, version, images) {
      const { head, ...current } = await readBranch(octokit, liveBranch, file);
      if (current.version !== version) throw new ConflictError(current);

      await commit(octokit, liveBranch, head, { headline: `Update ${file}` }, file, content, images);

      // the page is published at this point, so a failure here must not look like a failed save
      try {
        await octokit.rest.repos.merge({
          owner,
          repo,
          base: branch,
          head: liveBranch,
          // trying again does not solve conflicts
          request: { retries: 0 },
        });
        return {};
      } catch (error) {
        console.error(`Could not merge ${liveBranch} into ${branch}`, error);
        return { notMerged: true };
      }
    },
  };
}

/**
 * Opens pull requests as the GitHub App, for people without write access. Each person has one pull
 * request by page: while it is open, they continue from it and add to it.
 */
function createProposalStorage(octokit: Octokit, user: { login: string; id: number | bigint }): EditorStorage {
  const prefix = `wiki-edit/${user.login}/`;

  async function getOpenProposals() {
    const pulls = await octokit.paginate(octokit.rest.pulls.list, {
      owner,
      repo,
      state: 'open',
      base: branch,
      per_page: 100,
    });
    // anyone can name a branch like this in a fork
    return pulls.filter(
      ({ head }) => head.repo?.full_name === `${owner}/${repo}` && head.ref.startsWith(prefix),
    );
  }

  function getBranch(file: string) {
    const name = file
      .replace(/^content\//, '')
      .replace(/\.mdx?$/, '')
      .replace(/[^a-zA-Z0-9]+/g, '-');
    // the hash tells apart files that get the same name
    return `${prefix}${name}-${createHash('sha1').update(file).digest('hex').slice(0, 8)}`;
  }

  async function read(file: string) {
    const proposals = await getOpenProposals();
    const proposal = proposals.find(({ head }) => head.ref === getBranch(file));
    const current = await readBranch(octokit, proposal?.head.ref ?? branch, file);
    return { current, proposal, count: proposals.length };
  }

  return {
    async read(file) {
      const { current, proposal } = await read(file);
      return {
        content: current.content,
        version: current.version,
        proposalUrl: proposal?.html_url,
      };
    },
    async write(file, content, version, images) {
      const { current, proposal, count } = await read(file);
      const { head, ...page } = current;
      if (page.version !== version) throw new ConflictError(page);

      const target = getBranch(file);
      if (!proposal) {
        if (count >= maxProposals) throw new ProposalLimitError();
        await resetBranch(octokit, target, head);
      }

      await commit(
        octokit,
        target,
        head,
        {
          headline: `Update ${file}`,
          body: `Co-authored-by: ${user.login} <${user.id}+${user.login}@users.noreply.github.com>`,
        },
        file,
        content,
        images,
      );
      if (proposal) return { proposalUrl: proposal.html_url };

      const { data } = await octokit.rest.pulls.create({
        owner,
        repo,
        base: branch,
        head: target,
        title: `Update ${file}`,
        body: `Proposed by @${user.login} with the editor of the site.\n\nPages can contain code that runs on the server: read all the changes before merging.`,
      });
      return { proposalUrl: data.html_url };
    },
  };
}

/** Create the branch, or move the one left by a pull request that was merged or closed. */
async function resetBranch(octokit: Octokit, name: string, sha: string) {
  try {
    await octokit.rest.git.createRef({ owner, repo, ref: `refs/heads/${name}`, sha });
  } catch (error) {
    if (!isStatus(error, 422)) throw error;
    await octokit.rest.git.updateRef({ owner, repo, ref: `heads/${name}`, sha, force: true });
  }
}

export function getVersion(content: string) {
  return blobId(content);
}
