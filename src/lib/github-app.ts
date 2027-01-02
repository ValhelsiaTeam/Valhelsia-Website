import 'server-only';
import { App, type Octokit } from 'octokit';
import { gitConfig } from './shared';

let octokitPromise: Promise<Octokit> | undefined;

/** Acts as the GitHub App on the repository. Undefined when its private key is not configured. */
export function getAppOctokit(): Promise<Octokit> | undefined {
  const appId = process.env.GITHUB_APP_ID;
  // hosting dashboards often store the line breaks of the key as `\n`
  const privateKey = process.env.GITHUB_APP_PRIVATE_KEY?.replaceAll('\\n', '\n');
  if (!appId || !privateKey) return;

  octokitPromise ??= (async () => {
    const app = new App({ appId, privateKey });
    const { data } = await app.octokit.request('GET /repos/{owner}/{repo}/installation', {
      owner: gitConfig.user,
      repo: gitConfig.repo,
    });
    return app.getInstallationOctokit(data.id);
  })().catch((error) => {
    // let the next call retry
    octokitPromise = undefined;
    throw error;
  });

  return octokitPromise;
}
