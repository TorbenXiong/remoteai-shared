import { useEffect, useRef, useState } from 'react';
import { isCliVersion, type CliVersionPage } from './installerState';

type Versions = (page: number) => Promise<CliVersionPage>;

/** Read the local cache independently so a slow GitHub response cannot delay an offline switch. */
export function useCliVersions(versions: Versions, current: string | null) {
  const [cached, setCached] = useState<string[]>([]);
  const [published, setPublished] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState('');
  const source = useRef(versions);

  useEffect(() => {
    let cancelled = false;
    if (source.current !== versions) {
      source.current = versions;
      setCached([]); setPublished([]); setPage(1); setSelected(''); setSearch('');
    }
    queueMicrotask(() => {
      if (cancelled) return;
      void versions(0).then(data => {
        if (!cancelled) setCached(data.versions);
      }).catch(() => { /* Keep the current version and the online catalog available. */ });
    });
    return () => { cancelled = true; };
  }, [versions]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setFailed(false);
    queueMicrotask(async () => {
      if (cancelled) return;
      try {
        const data = await versions(page);
        if (cancelled) return;
        setPublished(existing => [...existing, ...data.versions]);
        setHasMore(data.hasMore);
      } catch { if (!cancelled) setFailed(true); }
      finally { if (!cancelled) setLoading(false); }
    });
    return () => { cancelled = true; };
  }, [versions, page, attempt]);

  const query = search.trim().replace(/^v/i, '');
  const entries = [...new Set([...(current ? [current] : []), ...cached, ...published])];
  const choices = entries.filter(version => version.includes(query));
  // Allow typing older tags beyond the loaded pages. The host verifies the exact release before switching.
  const exact = isCliVersion(query) ? query : '';
  if (exact && !choices.includes(exact)) choices.unshift(exact);
  const target = choices.includes(selected) ? selected : exact;
  return { choices, cached, loading, failed, hasMore: hasMore && !exact, search, target, select: setSelected,
    filter: (value: string) => { setSearch(value); setSelected(''); },
    loadMore: () => setPage(value => value + 1), retry: () => setAttempt(value => value + 1) };
}
