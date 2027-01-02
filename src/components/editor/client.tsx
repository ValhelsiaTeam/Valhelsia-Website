'use client';
import { type MdxEditorRef, MdxEditor, useEditorMode, useSourceText } from '@fumadocs-editor/ui';
import '@fumadocs-editor/ui/styles.css';
import { ArrowLeftIcon } from 'lucide-react';
import { buttonVariants } from 'fumadocs-ui/components/ui/button';
import { useEffect, useEffectEvent, useRef, useState, useTransition } from 'react';
import { type SaveResult, savePage } from '@/lib/editor/actions';
import { type MergeRegion, mergeChanges } from '@/lib/editor/merge';
import type { EditorMode } from '@/lib/editor/storage';
import { MergeDialog, ReviewDialog } from './review';

export interface PageEditorProps {
  segments: string[];
  content: string;
  version: string;
  /** URL of the published page */
  url: string;
  mode: EditorMode;
  /** the open pull request with earlier changes of the user */
  proposalUrl?: string;
  /** GitHub login, undefined when editing local files */
  user?: string;
}

const extensions: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};
/** below the limit of server actions, see `next.config.mjs` */
const maxUploadSize = 3.5 * 1024 * 1024;

interface SavedPage {
  content: string;
  version: string;
}

type Dialog =
  | { type: 'review'; before: string; after: string; merged?: boolean }
  | { type: 'merge'; regions: MergeRegion[]; theirs: SavedPage };

const saveLabels: Record<EditorMode, string> = {
  local: 'Save',
  publish: 'Publish',
  propose: 'Propose',
};

export function PageEditor({
  segments,
  content,
  version,
  url,
  mode,
  proposalUrl,
  user,
}: PageEditorProps) {
  const editorRef = useRef<MdxEditorRef>(null);
  const savedRef = useRef({ content, version });
  /** the text of the MDX tab, while it is open */
  const draftRef = useRef<string>(undefined);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<{
    text: string;
    error?: boolean;
    /** a pull request to link to */
    link?: string;
  } | undefined>(
    proposalUrl
      ? { text: 'You are editing the version you proposed, it is waiting for review.', link: proposalUrl }
      : undefined,
  );
  const [isSaving, startSaving] = useTransition();
  const [dialog, setDialog] = useState<Dialog>();
  const { media, images } = useState(createImageStore)[0];

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  function review() {
    const editor = editorRef.current;
    if (!editor || dialog) return;

    const markdown = draftRef.current ?? editor.getMarkdown();
    if (markdown === savedRef.current.content) {
      setDirty(false);
      return;
    }

    setMessage(undefined);
    setDialog({ type: 'review', before: savedRef.current.content, after: markdown });
  }

  /** Continue from the version of someone else, with the changes of the user on top. */
  async function applyMerge(merged: string, theirs: SavedPage) {
    try {
      await editorRef.current?.setMarkdown(merged);
    } catch {
      setMessage({ text: 'Merged this way, the page has a syntax error.', error: true });
      return;
    }
    savedRef.current = theirs;

    const before = theirs.content;
    const changed = merged !== before;
    setDirty(changed);
    setDialog(changed ? { type: 'review', before, after: merged, merged: true } : undefined);
    if (!changed) setMessage({ text: 'Nothing left to save, the page is up to date.' });
  }

  function save(markdown: string) {
    if (isSaving) return;

    setMessage(undefined);
    const form = new FormData();
    let size = markdown.length;
    const sent: string[] = [];
    for (const [src, image] of images) {
      if (image.saved || !markdown.includes(src)) continue;
      size += image.file.size;
      form.set(src, image.file);
      sent.push(src);
    }
    if (size > maxUploadSize) {
      setMessage({ text: 'The new images are too large, keep them under 3.5 MB.', error: true });
      return;
    }

    startSaving(async () => {
      let result: SaveResult;
      try {
        result = await savePage(segments, markdown, savedRef.current.version, form);
      } catch {
        result = { error: 'Could not reach the server. Try again.' };
      }

      if ('error' in result) {
        setMessage({ text: result.error, error: true });
        return;
      }

      if ('conflict' in result) {
        const theirs = result.conflict;
        const regions = mergeChanges(savedRef.current.content, theirs.content, markdown);
        if (regions.every((region) => Array.isArray(region)))
          await applyMerge(regions.flat().join('\n'), theirs);
        else setDialog({ type: 'merge', regions, theirs });
        return;
      }

      savedRef.current = { content: markdown, version: result.version };
      editorRef.current?.markSaved(markdown);
      for (const src of sent) images.get(src)!.saved = true;
      setDirty(false);
      setDialog(undefined);
      if (mode === 'local') setMessage({ text: 'Saved' });
      else if (mode === 'propose')
        setMessage({ text: 'Thank you! Your changes are waiting for review.', link: result.proposalUrl });
      else
        setMessage({
          text: result.notMerged
            ? 'Published, the site updates in a few minutes. Merge the live branch into main on GitHub: it could not be done automatically.'
            : 'Published, the site updates in a few minutes.',
        });
    });
  }

  return (
    <div
      onKeyDown={(event) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
          event.preventDefault();
          review();
        }
      }}
    >
      <MdxEditor
        ref={editorRef}
        variant="page"
        defaultValue={content}
        media={{
          ...media,
          onError: (error) =>
            setMessage({
              text: error instanceof Error ? error.message : 'Could not add the image.',
              error: true,
            }),
        }}
        onChange={(markdown) => {
          const changed = markdown !== savedRef.current.content;
          setDirty(changed);
          if (changed) setMessage(undefined);
        }}
        header={{
          start: (
            <a href={url} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
              <ArrowLeftIcon className="me-1.5 size-4" />
              Back
            </a>
          ),
          end: (
            <>
              <SourceDraft
                onChange={(draft) => {
                  draftRef.current = draft;
                  if (draft !== undefined) setDirty(draft !== savedRef.current.content);
                }}
              />
              {user && (
                <form action="/api/editor/logout" method="post" className="max-sm:hidden">
                  <button
                    type="submit"
                    title={`Signed in as ${user}`}
                    className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                  >
                    Sign out
                  </button>
                </form>
              )}
              <button
                type="button"
                disabled={!dirty}
                onClick={review}
                className={buttonVariants({ variant: 'primary', size: 'sm' })}
              >
                {saveLabels[mode]}
              </button>
            </>
          ),
        }}
      />
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-20">
        {message && !dialog && (
          <p
            className={`pointer-events-auto mx-auto w-fit max-w-xl rounded-lg border bg-fd-popover px-4 py-2 text-sm whitespace-pre-wrap shadow-lg ${message.error ? 'text-fd-error' : 'text-fd-popover-foreground'}`}
          >
            {message.text}
            {message.link && (
              <a href={message.link} target="_blank" rel="noreferrer" className="ms-2 whitespace-nowrap underline">
                View pull request
              </a>
            )}
          </p>
        )}
      </div>
      {dialog?.type === 'review' && (
        <ReviewDialog
          before={dialog.before}
          after={dialog.after}
          merged={dialog.merged}
          mode={mode}
          error={message?.error ? message.text : undefined}
          isSaving={isSaving}
          onSave={() => save(dialog.after)}
          onClose={() => {
            setDialog(undefined);
            setMessage(undefined);
          }}
        />
      )}
      {dialog?.type === 'merge' && (
        <MergeDialog
          regions={dialog.regions}
          error={message?.error ? message.text : undefined}
          onMerge={(merged) => applyMerge(merged, dialog.theirs)}
          onClose={() => {
            setDialog(undefined);
            setMessage(undefined);
          }}
        />
      )}
    </div>
  );
}

/** Reports the text of the MDX tab. `getMarkdown()` leaves out what does not parse yet. */
function SourceDraft({ onChange }: { onChange: (draft: string | undefined) => void }) {
  const { mode } = useEditorMode();
  const { value } = useSourceText();
  const draft = mode === 'source' ? value : undefined;

  const onDraft = useEffectEvent(onChange);
  useEffect(() => onDraft(draft), [draft]);
  return null;
}

/** Keeps new images in the browser until the page is saved. */
function createImageStore() {
  const images = new Map<string, { file: File; preview: string; saved?: boolean }>();

  return {
    images,
    media: {
      async upload(file: File) {
        const extension = extensions[file.type];
        if (!extension) throw new Error('Use a PNG, JPEG, WebP, GIF or AVIF image.');
        if (file.size > maxUploadSize) throw new Error('Images are limited to 3.5 MB.');

        const name = file.name
          .replace(/\.[^.]+$/, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        const src = `/wiki/${name || 'image'}-${crypto.randomUUID().slice(0, 8)}.${extension}`;
        images.set(src, { file, preview: URL.createObjectURL(file) });
        return src;
      },
      resolve: (src: string) => images.get(src)?.preview ?? src,
    },
  };
}
