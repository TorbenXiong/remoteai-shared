import { useEffect } from 'react';

interface BrowserLibrary {
  connect(): () => void;
  refresh(): Promise<void>;
  loaded: boolean;
  saving: boolean;
}

/** Keep the replica source available even while its page is closed. */
export function useBrowserLibrary<T extends BrowserLibrary>(library: T) {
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
