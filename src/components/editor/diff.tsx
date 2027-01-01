'use client';
import { MultiFileDiff } from '@pierre/diffs/react';
import { useTheme } from 'fumadocs-ui/provider/base';
import { useMemo, useSyncExternalStore } from 'react';

const wide = '(min-width: 1024px)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(wide);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** Load it with `next/dynamic`: it is heavy, and only works in the browser. */
export default function Diff({ before, after }: { before: string; after: string }) {
  const { resolvedTheme } = useTheme();
  const isWide = useSyncExternalStore(subscribe, () => window.matchMedia(wide).matches);

  const oldFile = useMemo(() => ({ name: 'page.mdx', contents: before }), [before]);
  const newFile = useMemo(() => ({ name: 'page.mdx', contents: after }), [after]);
  const options = useMemo(
    () => ({
      diffStyle: isWide ? ('split' as const) : ('unified' as const),
      overflow: 'wrap' as const,
      disableFileHeader: true,
      themeType: resolvedTheme === 'dark' ? ('dark' as const) : ('light' as const),
    }),
    [isWide, resolvedTheme],
  );

  return <MultiFileDiff oldFile={oldFile} newFile={newFile} options={options} />;
}
