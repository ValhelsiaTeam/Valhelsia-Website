'use client';
import { buttonVariants } from 'fumadocs-ui/components/ui/button';
import dynamic from 'next/dynamic';
import { Component, type ReactNode, useEffect, useRef, useState } from 'react';
import type { MergeRegion } from '@/lib/editor/merge';
import type { EditorMode } from '@/lib/editor/storage';

const Diff = dynamic(() => import('./diff'), {
  ssr: false,
  loading: () => <p className="p-4 text-sm text-fd-muted-foreground">Loading the changes…</p>,
});

/** A failed comparison must not take down the editor, and the unsaved changes with it. */
class DiffBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <p className="p-4 text-sm text-fd-muted-foreground">
        The changes could not be displayed. You can still continue.
      </p>
    );
  }
}

function Changes({ before, after }: { before: string; after: string }) {
  return (
    <div className="shrink-0 overflow-hidden rounded-lg border">
      <DiffBoundary>
        <Diff before={before} after={after} />
      </DiffBoundary>
    </div>
  );
}

function Modal({
  title,
  description,
  footer,
  onClose,
  children,
}: {
  title: string;
  description: string;
  footer: ReactNode;
  /** leave it out while the dialog cannot be closed */
  onClose?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="editor-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        // browsers close the dialog on a second Escape, even when canceled
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose?.();
        }
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's')
          event.preventDefault();
      }}
      className="m-auto max-h-[90dvh] w-[min(80rem,calc(100vw-2rem))] max-w-none flex-col overflow-hidden rounded-xl border bg-fd-background text-fd-foreground shadow-lg backdrop:bg-black/50 open:flex"
    >
      <header className="border-b p-4">
        <h2 id="editor-dialog-title" className="font-semibold">
          {title}
        </h2>
        <p className="text-sm text-fd-muted-foreground">{description}</p>
      </header>
      <div className="flex min-h-0 flex-col gap-6 overflow-y-auto p-4">{children}</div>
      <footer className="flex flex-wrap items-center justify-end gap-2 border-t p-4">{footer}</footer>
    </dialog>
  );
}

const saveTexts: Record<EditorMode, { effect: string; action: string; pending: string }> = {
  local: {
    effect: 'Saving writes them to the file.',
    action: 'Save changes',
    pending: 'Saving…',
  },
  publish: {
    effect: 'They will be on the site a few minutes after you publish.',
    action: 'Publish changes',
    pending: 'Publishing…',
  },
  propose: {
    effect: 'The team reviews them in a public pull request, with your GitHub name.',
    action: 'Propose changes',
    pending: 'Sending…',
  },
};

export function ReviewDialog({
  before,
  after,
  merged,
  mode,
  error,
  isSaving,
  onSave,
  onClose,
}: {
  before: string;
  after: string;
  /** whether changes of someone else were merged in */
  merged?: boolean;
  mode: EditorMode;
  error?: string;
  isSaving: boolean;
  onSave: () => void;
  onClose: () => void;
}) {
  const { effect, action, pending } = saveTexts[mode];

  return (
    <Modal
      title="Review your changes"
      description={
        merged
          ? `Someone else changed this page. Their version is kept, with your changes on top. ${effect}`
          : effect
      }
      onClose={isSaving ? undefined : onClose}
      footer={
        <>
          {error && (
            <p role="alert" className="me-auto text-sm whitespace-pre-wrap text-fd-error">
              {error}
            </p>
          )}
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className={buttonVariants({ variant: 'outline' })}
          >
            Keep editing
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={onSave}
            className={buttonVariants({ variant: 'primary' })}
          >
            {isSaving ? pending : action}
          </button>
        </>
      }
    >
      <Changes before={before} after={after} />
    </Modal>
  );
}

/** ends with a line break, or the comparison points out that it is missing */
function toText(lines: string[]) {
  return lines.map((line) => `${line}\n`).join('');
}

const choices = { theirs: 'Keep theirs', mine: 'Keep mine', both: 'Keep both' };
type Choice = keyof typeof choices;

/** Ask which lines to keep where both sides changed the same ones. */
export function MergeDialog({
  regions,
  error,
  onMerge,
  onClose,
}: {
  regions: MergeRegion[];
  error?: string;
  onMerge: (content: string) => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<Record<number, Choice>>({});
  const conflicts = regions.flatMap((region, index) =>
    Array.isArray(region) ? [] : [{ ...region, index }],
  );
  const left = conflicts.filter(({ index }) => !picked[index]).length;

  function merge() {
    const lines = regions.flatMap((region, index) => {
      if (Array.isArray(region)) return region;
      const choice = picked[index];
      return choice === 'both' ? [...region.theirs, ...region.mine] : region[choice];
    });
    onMerge(lines.join('\n'));
  }

  return (
    <Modal
      title="Someone else changed the same lines"
      description="Choose what to keep. You can review the result before saving."
      onClose={onClose}
      footer={
        <>
          <p className="me-auto text-sm text-fd-muted-foreground">
            {left === 0 ? 'All choices made' : `${left} left to choose`}
          </p>
          {error && (
            <p role="alert" className="text-sm text-fd-error">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={onClose}
            className={buttonVariants({ variant: 'outline' })}
          >
            Keep editing
          </button>
          <button
            type="button"
            disabled={left > 0}
            onClick={merge}
            className={buttonVariants({ variant: 'primary' })}
          >
            Continue
          </button>
        </>
      }
    >
      {conflicts.map(({ index, theirs, mine }, i) => (
        <fieldset key={index} className="min-w-0 shrink-0">
          <legend className="mb-2 text-sm font-medium">
            Change {i + 1} of {conflicts.length}: theirs in red, yours in green
          </legend>
          <Changes before={toText(theirs)} after={toText(mine)} />
          <div className="mt-2 flex flex-wrap gap-4 text-sm">
            {Object.entries(choices).map(([choice, label]) => (
              <label key={choice} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={`conflict-${index}`}
                  className="accent-fd-primary"
                  checked={picked[index] === choice}
                  onChange={() => setPicked((prev) => ({ ...prev, [index]: choice as Choice }))}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </Modal>
  );
}
