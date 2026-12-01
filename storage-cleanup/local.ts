import { hasLocalBackend, invoke, isHostedWebApp } from '../platform/localBackend';
import { browserCleanup } from './browser';
import type { CleanupService } from './types';

export const localCleanup: CleanupService = hasLocalBackend ? {
  scope: isHostedWebApp ? 'host' : 'computer',
  scan: () => invoke('scan_storage_cleanup'),
  clean: request => invoke('clean_storage_cleanup', { request }),
} : browserCleanup;
