import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { SidebarDragSession, type DragPoint } from '../chat/groups/sidebarDragSensor';
import type { TreeView } from './actions';

const expandDelay = 650;

export function useTreeDrag(view: TreeView) {
  const session = useRef<SidebarDragSession>();
  const latest = useRef(view);
  latest.current = view;
  const [preview, update] = useState<{ title: string; point: DragPoint; folder: boolean; to?: string }>();
  const enabled = view.active && !view.dialog && !view.busy;
  useEffect(() => () => session.current?.dispose(), [view.tree.library]);
  useEffect(() => { if (!enabled) session.current?.cancel(); }, [enabled]);
  const start = (event: PointerEvent<HTMLElement>) => {
    session.current?.dispose();
    if (!enabled || event.button !== 0 || !event.isPrimary || !(event.target instanceof Element)) return;
    if (event.target.closest('.map-options')) return;
    if (event.pointerType === 'touch' && !event.target.closest('.notes-grip')) return;
    const root = event.currentTarget;
    const source = event.target.closest<HTMLElement>('[data-note-id]');
    const item = view.tree.entries.find(row => row.id === source?.dataset.noteId);
    if (!source || !item || !view.tree.movable(item)) return;
    let hovering: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const hover = (target: HTMLElement | null) => {
      if (hovering === target) return;
      clearTimeout(timer);
      hovering = target;
      if (!target?.dataset.noteDrop) return;
      timer = setTimeout(() => {
        const row = latest.current.tree.entries.find(entry => entry.id === target.dataset.noteDrop);
        if (row?.kind === 'folder' && !row.expanded) latest.current.tree.select(row);
      }, expandDelay);
    };
    session.current = new SidebarDragSession({
      event: event.nativeEvent, root, source,
      target: hit => {
        const target = hit?.matches('.notes-rows') ? root.querySelector<HTMLElement>('.notes-root')
          : hit?.closest<HTMLElement>('[data-note-drop]');
        if (!target || !root.contains(target)) return null;
        return latest.current.tree.canMove(item, target.dataset.noteDrop!) ? target : null;
      },
      preview: (point, target) => {
        hover(target);
        update(point ? { point, title: item.title, folder: item.kind === 'folder', to: target?.dataset.label }
          : undefined);
      },
      drop: target => { latest.current.tree.move(item, target.dataset.noteDrop!); },
    });
  };
  return { start, preview };
}
