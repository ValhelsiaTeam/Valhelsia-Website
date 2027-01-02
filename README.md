# Valhelsia Website

The [Valhelsia](https://valhelsia.net) wiki, blog and changelog, built with
[Fumadocs](https://fumadocs.dev) on Next.js.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Content

| Folder              | Route        | Notes                                                               |
| ------------------- | ------------ | ------------------------------------------------------------------- |
| `content/docs`      | `/docs`      | Wiki pages. `meta.json` files set the order of the sidebar.         |
| `content/blog`      | `/blog`      | Posts with `title`, `description`, `date`, `tags` and `authors`.    |
| `content/changelog` | `/changelog` | Entries with `title` and `date`.                                    |
| `public/wiki`       | `/wiki`      | Images of the wiki.                                                 |

Blog authors are listed in `blogAuthors` in `src/lib/source.ts`.

### Page covers

To show a wide image above a wiki page, set its `cover` at the top of the file. `coverPosition` picks the
part to show, from `0` (top) to `100` (bottom), `50` by default.

```yaml
cover: /wiki/temple-wide.webp
coverPosition: 50
```

### Icons

Pages can use the icons of [Phosphor](https://phosphoricons.com), by their name on that site:

```mdx
<Icon name="sword" />
<Icon name="heart" weight="fill" color="#e5484d" />
<Card title="Servers" icon={<Icon name="hard-drives" />} href="/docs" />
```

`weight` is `thin`, `light`, `regular` (the default), `bold`, `fill` or `duotone`. Add a `label` when the
icon stands alone, for screen readers.

For an icon in the sidebar, set `icon: sword` at the top of a page, or `"icon": "sword"` in the `meta.json`
of a folder. An unknown name shows no icon, and the editor on the site refuses to save it.

### Editor on the site

Wiki pages, blog posts and changelog entries have an **Edit** button. It opens
[Fumadocs Editor](https://editor.fumadocs.dev) at `/edit/...`:

- With `npm run dev`, it saves to the files in `content/` and needs no sign in.
- On the deployed site, editors sign in with GitHub:
  - Accounts with write access to the repository publish: each save is a commit on `live` in their name.
    `live` is then merged into `main`, so both keep the same pages. When that merge has conflicts, the
    editor says so, and the merge is left to do on GitHub.
  - Everyone else proposes: each save opens a pull request to `main`, or adds to the one they have open
    for the page. A person can have 5 open at once. Pages can contain code that runs on the server, so
    read all the changes before merging. Merge `main` into `live` to publish them.

**Save** first shows what changed, with [Diffs](https://diffs.com). When someone else changed the page in
the meantime, their changes are merged with yours, and you choose what to keep where both touched the
same lines.

It edits existing pages. Use Studio or your code editor to create, rename or delete them.

To turn it on for the deployed site, [create a GitHub App](https://github.com/settings/apps/new):

1. Set the callback URL to `https://<your domain>/api/editor/callback`.
2. Give it the repository permission **Contents: Read and write**. For the feedback below, add
   **Discussions: Read and write**. For pull requests from people without write access, add
   **Pull requests: Read and write**. It needs no webhook.
3. Install the app on this repository. For pull requests, also make it public in its **Advanced**
   settings: only members of the organization can sign in to a private app.
4. Set its client ID and a client secret as `GITHUB_APP_CLIENT_ID` and `GITHUB_APP_CLIENT_SECRET`.
5. For pull requests, generate a private key, then set `GITHUB_APP_ID` and `GITHUB_APP_PRIVATE_KEY`.
   Without them, only accounts with write access can edit.

The branches are set by `gitConfig` in `src/lib/shared.ts`.

### Studio

```bash
npm run editor
```

Opens [Fumadocs Studio](https://editor.fumadocs.dev/studio), the same editor with a file list, on
`content/` at http://localhost:5180. New images are stored in `public/wiki`. Edits are saved to the
files, so commit them to publish. It needs Node.js 24, which the script downloads by itself when
needed. It has no login: use it on your computer, do not expose it.

## Feedback

Readers can rate a page, or select text to comment on it. By default the feedback is only written to
the server logs. To receive it in GitHub Discussions:

1. Enable Discussions on the repository and create a category named `Docs Feedback`.
2. Create a GitHub App with read and write access to Discussions, or use the one of the editor, and
   install it on the repository.
3. Generate a private key, then set `GITHUB_APP_ID` and `GITHUB_APP_PRIVATE_KEY`, see `.env.example`.

The repository is set by `gitConfig` in `src/lib/shared.ts`.

## Deployment

Deploy it as a Next.js app, for example on Vercel. Feedback, search and the editor need a server, so a static
export is not enough. The site URL is `siteUrl` in `src/lib/shared.ts`. URLs of the previous GitBook wiki redirect to
`/docs`, see `next.config.mjs`.
