import { useMemo } from 'react';
import { parseUnifiedDiff } from '../chat/diffParser';
import type { DiffFile } from './diff';
import type { TurnReview } from './detailsContext';
import type { SavedReviewFile } from './savedReview';
import { reviewPathKey, useReviewFiles } from './useReviewFiles';

export function fileInfo(file: SavedReviewFile): Pick<DiffFile, 'path' | 'previousPath' | 'kind'> {
  const header = file.header && parseUnifiedDiff(file.header)[0];
  return header || { path: file.kind?.movePath ?? file.path ?? '', kind: file.kind?.type ?? 'update',
    previousPath: file.kind?.movePath ? file.path : undefined };
}

type SavedRow = Pick<DiffFile, 'path' | 'kind' | 'previousPath'> & {
  added?: number; removed?: number; savedIndex?: number; preview?: DiffFile;
};

/** Keep host indices stable when working-copy previews replace or extend a paged result. */
export function useSavedReviewRows(saved: SavedReviewFile[], review?: TurnReview): SavedRow[] {
  const { observed } = useReviewFiles(undefined, review);
  return useMemo(() => {
    const rows = saved.map((file, savedIndex) => ({
      ...fileInfo(file), savedIndex, added: file.added, removed: file.removed,
    }));
    if (!observed.length) return rows;
    const key = reviewPathKey(review?.cwd);
    const paths = new Set(rows.flatMap(row => [key(row.path), ...(row.previousPath ? [key(row.previousPath)] : [])]));
    const renamed = new Set(rows.flatMap(row => row.previousPath ? [key(row.path), key(row.previousPath)] : []));
    const previews = observed.filter(file => !paths.has(key(file.path)) || (!!file.raw && !renamed.has(key(file.path))));
    const replaced = new Set(previews.map(file => key(file.path)));
    return [...rows.filter(row => !replaced.has(key(row.path))
      && !(row.previousPath && replaced.has(key(row.previousPath)))), ...previews.map(file => ({
      path: file.path, kind: file.kind, added: file.added, removed: file.removed, preview: file,
    }))];
  }, [saved, observed, review?.cwd]);
}
