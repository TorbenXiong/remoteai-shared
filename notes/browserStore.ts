import { browserStore } from '../replicas/browserStore';
import type { NoteBody } from './model';

export const browserNotes = (scope: string) => browserStore<NoteBody>('remoteai-notes', scope);
