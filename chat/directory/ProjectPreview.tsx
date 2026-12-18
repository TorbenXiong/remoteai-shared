import { useEffect, useRef, type RefObject } from 'react';
import { GroupPageButton } from './GroupPageButton';
import { previewGap, type ProjectPages } from './useProjectPages';
import { uiText } from '../../localization/uiText';

/** Keep the same section in view after its expanded rows disappear. */
export function keepProjectVisible(button: HTMLButtonElement) {
  const section = button.closest('section');
  if (!section) return;
  requestAnimationFrame(() => {
    if (section.isConnected) section.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  });
}

/** Only reserve the missing preview rows. A collapsed or distant section never requests a page on its own. */
export function ProjectPreview({ id, pages, compact = false }: {
  id: string; pages: ProjectPages; compact?: boolean;
}) {
  const count = previewGap(pages.entries.get(id));
  if (!count) return null;
  if (pages.failed.has(id)) return <button type="button" style={{ padding: '0.75em', width: '100%' }}
    disabled={!pages.enabled || pages.busy.has(id)} onClick={() => void pages.retry(id)}>
    {uiText('client.chat.couldNotLoadSelectToRetry')}
  </button>;
  return <div aria-hidden="true" data-project-preview={id}
    style={{ color: 'var(--gui-muted, var(--chat-muted, currentColor))', opacity: 0.12 }}>
    {Array.from({ length: count }, (_, index) => <div key={index} style={{ display: 'flex', alignItems: 'center',
      paddingInline: '1.5em', minHeight: compact ? 46 : 'calc(1.5em + 22px)' }}>
      <span style={{ height: '0.62em', width: ['62%', '78%', '55%'][index % 3],
        background: 'currentColor', borderRadius: '0.4em' }} />
    </div>)}
  </div>;
}

export function ProjectMore({ pages, id, className }: { pages: ProjectPages; id: string; className?: string }) {
  return <GroupPageButton enabled={pages.enabled && pages.canPage(id)} busy={pages.busy.has(id)}
    className={className} load={() => pages.more(id)} />;
}

export function useProjectViewport(list: RefObject<HTMLDivElement | null>, pages: ProjectPages,
  layout: readonly { id: string; collapsed?: boolean }[]) {
  const active = pages.enabled;
  const visible = useRef(new Set<string>());
  const preview = useRef(pages.preview);
  preview.current = pages.preview;
  const keys = active ? JSON.stringify(layout.filter(item => !item.collapsed
    && previewGap(pages.entries.get(item.id))).map(item => item.id)) : '';
  useEffect(() => {
    const node = list.current;
    if (!active || !node || !keys || keys === '[]' || typeof IntersectionObserver === 'undefined') return;
    const current = visible.current;
    let observer: IntersectionObserver;
    const measure = () => {
      observer?.disconnect();
      current.clear();
      observer = new IntersectionObserver(changes => {
        for (const item of changes) {
          const key = (item.target as HTMLElement).dataset.projectPreview!;
          if (item.isIntersecting) current.add(key); else current.delete(key);
        }
        preview.current([...current]);
      }, { root: node, rootMargin: '0px 0px ' + Math.ceil(node.clientHeight * pages.screens) + 'px' });
      node.querySelectorAll('[data-project-preview]').forEach(item => observer.observe(item));
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(node);
    return () => { resize.disconnect(); observer.disconnect(); current.clear(); };
  }, [list, active, keys, pages.screens]);
  useEffect(() => { if (active) pages.preview([...visible.current]); }, [active, pages.preview]);
}
