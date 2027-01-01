import { diff3Merge } from 'node-diff3';

/** Lines that merged, or lines changed on both sides. */
export type MergeRegion = string[] | { theirs: string[]; mine: string[] };

/** Three-way merge by line. */
export function mergeChanges(base: string, theirs: string, mine: string): MergeRegion[] {
  const lines = (text: string) => text.split('\n');

  return diff3Merge(lines(theirs), lines(base), lines(mine), { excludeFalseConflicts: true }).map(
    ({ ok, conflict }) => (conflict ? { theirs: conflict.a, mine: conflict.b } : (ok ?? [])),
  );
}
