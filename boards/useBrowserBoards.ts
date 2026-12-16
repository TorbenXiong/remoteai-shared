import { useMemo } from 'react';
import { randomUUID } from '../crypto/randomUUID';
import { browserStore } from '../replicas/browserStore';
import type { ReplicaDirectory } from '../replicas/model';
import { useBrowserLibrary } from '../replicas/useBrowserLibrary';
import { BoardLibrary, type BoardBody, type BoardOptions } from './library';

export function useBrowserBoards(scope: string, peers: BoardOptions['peers'], directory?: ReplicaDirectory) {
  const library = useMemo(() => new BoardLibrary({
    scope, peers, directory, newId: randomUUID, store: browserStore<BoardBody>('remoteai-boards', scope),
  }), [scope, peers, directory]);
  return useBrowserLibrary(library);
}
