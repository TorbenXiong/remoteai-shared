import { useMemo } from 'react';
import { useBrowserLibrary } from '../replicas/useBrowserLibrary';
import { randomUUID } from '../crypto/randomUUID';
import { browserNotes } from './browserStore';
import { NoteLibrary } from './library';
import type { NoteDirectory, NoteOptions } from './model';
import { notePreferences } from './preferences';

const preferences = notePreferences({
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: key => localStorage.removeItem(key),
});

export function useBrowserNotes(scope: string, peers: NoteOptions['peers'], directory?: NoteDirectory) {
  const library = useMemo(() => new NoteLibrary({ scope, peers, directory, preferences, newId: randomUUID,
    store: browserNotes(scope) }), [scope, peers, directory]);
  return useBrowserLibrary(library);
}
