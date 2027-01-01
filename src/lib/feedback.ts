import { App, type Octokit } from 'octokit';
import {
  type ActionResponse,
  type BlockFeedback,
  blockFeedback,
  type PageFeedback,
  pageFeedback,
} from '@/components/feedback/schema';
import { gitConfig } from './shared';

const owner = gitConfig.user;
const repo = gitConfig.repo;
const categoryName = 'Docs Feedback';

export async function onPageFeedbackAction(input: PageFeedback): Promise<ActionResponse> {
  'use server';
  const feedback = pageFeedback.parse(input);

  return send(
    new URL(feedback.url).pathname,
    `[${feedback.opinion}] ${feedback.message}\n\n> Forwarded from user feedback.`,
  );
}

export async function onBlockFeedbackAction(input: BlockFeedback): Promise<ActionResponse> {
  'use server';
  const feedback = blockFeedback.parse(input);
  const url = new URL(feedback.url);
  url.hash = feedback.blockId;

  return send(
    url.pathname,
    `> ${feedback.blockBody.replaceAll('\n', '\n> ')}\n\n${feedback.message}\n\n> [Forwarded from user feedback](${url.href}).`,
  );
}

let octokitPromise: Promise<Octokit> | undefined;

/** Undefined when the GitHub App is not configured. */
function getOctokit(): Promise<Octokit> | undefined {
  const appId = process.env.GITHUB_APP_ID;
  // hosting dashboards often store the line breaks of the key as `\n`
  const privateKey = process.env.GITHUB_APP_PRIVATE_KEY?.replaceAll('\\n', '\n');
  if (!appId || !privateKey) return;

  octokitPromise ??= (async () => {
    const app = new App({ appId, privateKey });
    const { data } = await app.octokit.request('GET /repos/{owner}/{repo}/installation', {
      owner,
      repo,
    });
    return app.getInstallationOctokit(data.id);
  })().catch((error) => {
    // let the next feedback retry
    octokitPromise = undefined;
    throw error;
  });

  return octokitPromise;
}

/** Add the feedback to the GitHub discussion of its page, or log it without a GitHub App. */
async function send(page: string, body: string): Promise<ActionResponse> {
  const octokit = await getOctokit();
  if (!octokit) {
    console.log(`[feedback] ${page}\n${body}`);
    return {};
  }

  const title = `Feedback for ${page}`;
  const { repository, search } = await octokit.graphql<{
    repository: {
      id: string;
      discussionCategories: { nodes: { id: string; name: string }[] };
    };
    search: { nodes: { id: string; title: string }[] };
  }>(
    `query ($owner: String!, $repo: String!, $search: String!) {
      repository(owner: $owner, name: $repo) {
        id
        discussionCategories(first: 25) { nodes { id name } }
      }
      search(type: DISCUSSION, query: $search, first: 10) {
        nodes { ... on Discussion { id title } }
      }
    }`,
    { owner, repo, search: `${JSON.stringify(title)} in:title repo:${owner}/${repo} author:@me` },
  );

  const discussion = search.nodes.find((node) => node.title === title);
  if (discussion) {
    const { addDiscussionComment } = await octokit.graphql<{
      addDiscussionComment: { comment: { url: string } };
    }>(
      `mutation ($id: ID!, $body: String!) {
        addDiscussionComment(input: { discussionId: $id, body: $body }) { comment { url } }
      }`,
      { id: discussion.id, body },
    );
    return { githubUrl: addDiscussionComment.comment.url };
  }

  const category = repository.discussionCategories.nodes.find((node) => node.name === categoryName);
  if (!category) {
    throw new Error(`Create a "${categoryName}" category in the GitHub Discussions of ${owner}/${repo}`);
  }

  const { createDiscussion } = await octokit.graphql<{
    createDiscussion: { discussion: { url: string } };
  }>(
    `mutation ($repositoryId: ID!, $categoryId: ID!, $title: String!, $body: String!) {
      createDiscussion(
        input: { repositoryId: $repositoryId, categoryId: $categoryId, title: $title, body: $body }
      ) { discussion { url } }
    }`,
    { repositoryId: repository.id, categoryId: category.id, title, body },
  );
  return { githubUrl: createDiscussion.discussion.url };
}
