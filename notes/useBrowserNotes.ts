import { useEffect, useMemo } from 'react';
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
  useEffect(() => library.connect(), [library]);
  useEffect(() => {
    const reconnect = () => { if (library.loaded) void library.refresh(); };
    const protectChanges = (event: BeforeUnloadEvent) => {
      if (library.saving) { event.preventDefault(); event.returnValue = true; }
    };
    window.addEventListener('online', reconnect);
    window.addEventListener('beforeunload', protectChanges);
    return () => {
      window.removeEventListener('online', reconnect);
      window.removeEventListener('beforeunload', protectChanges);
    };
  }, [library]);
  return library;
}
