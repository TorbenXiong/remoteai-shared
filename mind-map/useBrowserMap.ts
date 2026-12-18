import { useEffect, useMemo } from 'react';
import { useBrowserFolders } from '../library/useBrowserFolders';
import { randomUUID } from '../crypto/randomUUID';
import type { LoungeAttachmentManager } from '../lounge/attachmentManager';
import { displayText } from '../localization/messages';
import { browserMapAssets } from './browserAssets';
import { MapLibrary } from './library';
import { MapController } from './controller';
import { bindMapAssets } from './transfer';
import type { MapSync } from './model';

function useMapStorage(scope: string, peers: LoungeAttachmentManager, sync: MapSync | undefined, platform: string) {
  const storage = useMemo<ConstructorParameters<typeof MapLibrary>[0]>(() => {
    const key = 'remoteai.mind-map.device';
    let device = platform + '-' + randomUUID().slice(0, 12);
    try {
      device = localStorage.getItem(key) || device;
      localStorage.setItem(key, device);
    } catch {
      // Storage-restricted browser sessions can still navigate to other Discover tools.
    }
    return { scope, device, peers, ...sync, assets: browserMapAssets(scope),
      newId: randomUUID, keys: () => Object.keys(localStorage), remove: key => localStorage.removeItem(key),
      root: displayText('client.mindMap.root'), read: key => localStorage.getItem(key),
      write: (key, text) => localStorage.setItem(key, text) };
  }, [scope, peers, sync, platform]);
  useEffect(() => bindMapAssets(peers, storage.assets), [peers, storage]);
  return storage;
}

// Existing hosts using a single-workbook editor still expect a controller and the original storage key.
export function useBrowserMap(...args: Parameters<typeof useMapStorage>) {
  const storage = useMapStorage(...args);
  return useMemo(() => new MapController(storage), [storage]);
}

export function useBrowserLibrary(...args: Parameters<typeof useMapStorage>) {
  const storage = useMapStorage(...args);
  const library = useMemo(() => new MapLibrary(storage), [storage]);
  useEffect(() => library.connect(), [library]);
  useBrowserFolders(library.folders, storage.scope, 'mind-map');
  return library;
}
