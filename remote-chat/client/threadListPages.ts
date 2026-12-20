import type { ThreadListCache, ThreadListQuery } from './threadListCache';

const CURSOR_PREFIX = 'memory-thread-list:';
interface Position { offset: number; after?: string; scope: string }
export interface ThreadPageOptions {
  pageSize: number;
  force?: boolean;
  phoneId?: string;
  include?: (id: string) => boolean;
}

function position(query: ThreadListQuery, phoneId?: string): Position {
  const scope = JSON.stringify([query.search ?? '', query.archived, ...(phoneId ? ['phone', phoneId] : [])]);
  if (!query.cursor) return { offset: 0, scope };
  if (!query.cursor.startsWith(CURSOR_PREFIX)) throw new Error('Invalid request');
  const parsed: unknown = JSON.parse(query.cursor.slice(CURSOR_PREFIX.length));
  if (!parsed || typeof parsed !== 'object') throw new Error('Invalid request');
  const value = parsed as Partial<Position>;
  if (!Number.isSafeInteger(value.offset) || value.offset! < 0 || typeof value.after !== 'string'
    || value.scope !== scope) throw new Error('Invalid request');
  return value as Position;
}

/** Serve bounded remote pages from the same summaries used by the local sidebar. */
export async function readThreadListPage(cache: ThreadListCache, query: ThreadListQuery, options: ThreadPageOptions) {
  const include = options.include ?? (() => true);
  // A client connected before this host upgraded may still hold a backend cursor.
  if (query.cursor && !query.cursor.startsWith(CURSOR_PREFIX)) {
    const snapshot = await cache.read({ ...query, limit: options.pageSize }, options.force);
    return { ...snapshot, data: snapshot.data.slice(-options.pageSize).filter(thread => include(thread.id)) };
  }
  const target = position(query, options.phoneId);
  const { cursor: _cursor, ...rest } = query;
  const scope = { ...rest, limit: options.pageSize };
  let snapshot = await cache.read(scope, options.force);
  const cursors = new Set<string>();
  // Operate on the host's complete cache. Cursors anchor to unfiltered rows, even for a sparse phone history.
  const matches: number[] = [];
  let end = cache.offsetAfter(query, target.after, target.offset);
  for (;;) {
    while (end < snapshot.data.length && matches.length < options.pageSize) {
      if (include(snapshot.data[end].id)) matches.push(end);
      end++;
    }
    if (matches.length === options.pageSize || !snapshot.nextCursor || cursors.has(snapshot.nextCursor)) break;
    cursors.add(snapshot.nextCursor);
    const previous = snapshot.data[end - 1]?.id;
    snapshot = await cache.read({ ...scope, cursor: snapshot.nextCursor });
    if (snapshot.data[end - 1]?.id !== previous) {
      // A live insert/removal invalidated the offsets we were collecting between reads.
      matches.length = 0;
      end = cache.offsetAfter(query, target.after, target.offset);
    }
  }
  const data = matches.map(index => snapshot.data[index]);
  let next = end;
  while (next < snapshot.data.length && !include(snapshot.data[next].id)) next++;
  const nextCursor = data.length && (next < snapshot.data.length || snapshot.nextCursor)
    ? CURSOR_PREFIX + JSON.stringify({ offset: end, after: data.at(-1)!.id, scope: target.scope }) : null;
  return { data, nextCursor };
}
