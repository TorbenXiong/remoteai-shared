import { useEffect } from 'react';
import type { LibraryFolders } from './folders';
import { isFolderPreference, type LibraryKind, type PreferenceStorage } from './preferences';

export const browserPreferences: PreferenceStorage = {
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: key => localStorage.removeItem(key),
};

export function useBrowserFolders(folders: LibraryFolders, scope: string, kind: LibraryKind) {
  useEffect(() => {
    const changed = ({ key }: StorageEvent) => {
      if (isFolderPreference(kind, scope, key)) folders.refreshLocal();
    };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, [folders, scope, kind]);
}
