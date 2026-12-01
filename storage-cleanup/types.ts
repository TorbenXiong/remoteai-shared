export type CleanupCategory = 'oldCli' | 'temporary' | 'logs' | 'browserCache';
export interface CleanupGroup { id: CleanupCategory; bytes: number; files: number; skipped: number }
export interface CleanupScan { scanId: string; groups: CleanupGroup[] }
export interface CleanupRequest { scanId: string; categories: CleanupCategory[] }
export interface CleanupResult { freedBytes: number; removedFiles: number; skippedFiles: number; failedFiles: number }
export interface CleanupService {
  scope: 'computer' | 'host' | 'browser';
  scan: () => Promise<CleanupScan>;
  clean: (request: CleanupRequest) => Promise<CleanupResult>;
}
