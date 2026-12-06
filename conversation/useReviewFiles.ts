import { useMemo } from 'react';
import type { DiffFile } from '../chat/diff';
import { mergeReviewFiles } from '../chat/reviewFiles';
import type { TurnReview } from './detailsContext';

export { reviewPathKey } from '../chat/reviewFiles';

const EMPTY: readonly DiffFile[] = [];

export function useReviewFiles(recorded: readonly DiffFile[] = EMPTY, review?: TurnReview) {
  const observation = review?.observation;
  const cwd = review?.cwd;
  return useMemo(() => mergeReviewFiles(recorded, observation, cwd), [recorded, observation, cwd]);
}
