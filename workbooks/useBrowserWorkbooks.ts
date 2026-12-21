import { useMemo } from 'react';
import { randomUUID } from '../crypto/randomUUID';
import { folderPreferences } from '../library/preferences';
import { browserPreferences, useBrowserFolders } from '../library/useBrowserFolders';
import type { ReplicaDirectory } from '../replicas/model';
import { useBrowserLibrary } from '../replicas/useBrowserLibrary';
import { browserWorkbookFiles } from './browserFiles';
import { browserWorkbooks } from './browserStore';
import { createWorkbookLibrary, WorkbookLibrary } from './library';
import { localStore } from './store';
import { recentScope } from './recent';
import type { WorkbookPeers } from './transfer';

/** Existing page-only hosts still open the same local collection during a staggered upgrade. */
export function localBrowserWorkbooks(scope: string, owner: string) {
  // Edits to account workbooks must invalidate the published key even on a local-only host.
  const newSalt = scope && scope !== 'local' ? randomUUID : undefined;
  return new WorkbookLibrary({
    recentDb: browserWorkbooks(recentScope(scope)),
    scope, preferences: folderPreferences('workbooks', browserPreferences),
    store: localStore(browserWorkbooks(scope), newSalt), files: browserWorkbookFiles(owner), randomId: randomUUID,
  });
}

export function useBrowserWorkbooks(scope: string, owner: string, peers: WorkbookPeers, directory?: ReplicaDirectory) {
  const library = useMemo(() => directory ? createWorkbookLibrary({
    recentDb: browserWorkbooks(recentScope(scope)),
    scope, preferences: folderPreferences('workbooks', browserPreferences),
    db: browserWorkbooks(scope), files: browserWorkbookFiles(owner), peers, directory, randomId: randomUUID,
  }) : localBrowserWorkbooks(scope, owner), [scope, owner, peers, directory]);
  useBrowserFolders(library.folders, scope, 'workbooks');
  return useBrowserLibrary(library);
}
