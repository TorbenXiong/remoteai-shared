import { useState, type SetStateAction } from 'react';
import type { LoungeDraft } from './types';

interface ComposerDraft extends LoungeDraft {
  submission?: symbol;
  failed?: { message: LoungeDraft; error: string };
}
export interface ComposerDraftState { draft: ComposerDraft; change: (draft: SetStateAction<ComposerDraft>) => void }

/** Keep asynchronous image preparation and sends scoped to the composer that started them. */
export function useComposerDraft(external?: ComposerDraftState) {
  const [local, setLocal] = useState<ComposerDraft>({ text: '', images: [] });
  const draft = external?.draft ?? local;
  const change = (update: (current: ComposerDraft) => ComposerDraft) => {
    if (external) external.change(update);
    else setLocal(update);
  };
  const setText = (value: SetStateAction<string>) => change(current => ({ ...current,
    text: typeof value === 'function' ? value(current.text) : value }));
  const setImages = (value: SetStateAction<string[]>) => change(current => ({ ...current,
    images: typeof value === 'function' ? value(current.images) : value }));
  const clearForSend = (message: LoungeDraft) => {
    const cleared: ComposerDraft = { text: '', images: [], submission: Symbol(), failed: draft.failed };
    change(current => current === draft ? cleared : current);
    return (error: string) => change(current => {
      if (current === cleared) return draft;
      // Keep a failed send separate from the new input. A deleted or replaced draft no longer owns it.
      if (current.submission !== cleared.submission) return current;
      return { ...current, failed: { message, error } };
    });
  };
  const clearFailure = () => change(current => current.failed === draft.failed
    ? { ...current, failed: undefined } : current);
  return { text: draft.text, images: draft.images, setText, setImages, clearForSend, failed: draft.failed, clearFailure };
}
