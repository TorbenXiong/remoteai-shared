import { useCallback, useEffect, useRef, useState } from 'react';
import type { CleanupCategory, CleanupResult, CleanupScan, CleanupService } from './types';
import type { MessageKey } from '../localization/messages';

export function useCleanup(service: CleanupService) {
  const [scan, setScan] = useState<CleanupScan | null>(null);
  const [selected, setSelected] = useState<CleanupCategory[]>([]);
  const [phase, setPhase] = useState<'idle' | 'scanning' | 'cleaning'>('idle');
  const [error, setError] = useState<MessageKey | ''>('');
  const [result, setResult] = useState<CleanupResult | null>(null);
  const running = useRef(false);
  const mounted = useRef(false);
  const refresh = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setPhase('scanning'); setError(''); setResult(null); setScan(null); setSelected([]);
    try {
      const next = await service.scan();
      if (mounted.current) { setScan(next); setSelected(next.groups.filter(group => group.files > 0).map(group => group.id)); }
    } catch (failure) { if (mounted.current) setError(errorKey(failure)); }
    finally { running.current = false; if (mounted.current) setPhase('idle'); }
  }, [service]);
  useEffect(() => { mounted.current = true; void refresh(); return () => { mounted.current = false; }; }, [refresh]);
  const clean = async () => {
    if (running.current || !scan || selected.length === 0) return;
    running.current = true; setPhase('cleaning'); setError(''); setResult(null);
    try {
      const outcome = await service.clean({ scanId: scan.scanId, categories: selected });
      if (mounted.current) { setResult(outcome); setScan(null); setSelected([]); }
    } catch (failure) {
      // An uncertain response is never retried with the old scan.
      if (mounted.current) { setError(errorKey(failure)); setScan(null); setSelected([]); }
    } finally { running.current = false; if (mounted.current) setPhase('idle'); }
  };
  return { scan, selected, setSelected, phase, error, result, refresh, clean };
}

function errorKey(failure: unknown): MessageKey {
  const message = failure instanceof Error ? failure.message : String(failure);
  if (message === 'client.cleanup.busy' || message === 'client.cleanup.expired'
    || message === 'client.cleanup.invalidSelection') return message;
  return 'client.cleanup.unavailable';
}
