import { useEffect, useRef, useState, type RefObject, type PointerEvent as ReactPointerEvent } from 'react';

const KEY = 'remoteai:companion-pet-position';
const EDGE = 8;
const DRAG_DISTANCE = 5;
type Point = { x: number; y: number };

function initialPosition(): Point | null {
  try {
    const value: Point = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return value && Number.isFinite(value.x) && Number.isFinite(value.y) ? value : null;
  } catch { return null; }
}

function clamp(point: Point, rect: DOMRect) {
  return {
    x: Math.max(EDGE, Math.min(point.x, window.innerWidth - rect.width - EDGE)),
    y: Math.max(EDGE, Math.min(point.y, window.innerHeight - rect.height - EDGE)),
  };
}

export function usePetPosition(floating: boolean, onStartDrag: (() => void) | undefined,
  root: RefObject<HTMLDivElement>) {
  const [position, setPosition] = useState<Point | null>(floating ? null : initialPosition);
  const trigger = useRef<HTMLButtonElement>(null);
  const pointer = useRef<{ start: Point; origin: Point; id: number } | null>(null);
  const dragged = useRef(false);
  useEffect(() => {
    if (floating) return;
    const resize = () => setPosition(previous =>
      previous && root.current ? clamp(previous, root.current.getBoundingClientRect()) : previous);
    resize();
    const observer = new ResizeObserver(resize);
    if (root.current) observer.observe(root.current);
    window.addEventListener('resize', resize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [floating, root]);

  const start = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const { x, y } = event.currentTarget.getBoundingClientRect();
    pointer.current = { id: event.pointerId, origin: { x, y }, start: { x: event.clientX, y: event.clientY } };
    dragged.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const gesture = pointer.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.start.x;
    const dy = event.clientY - gesture.start.y;
    if (!dragged.current && Math.hypot(dx, dy) < DRAG_DISTANCE) return;
    dragged.current = true;
    if (floating) { pointer.current = null; onStartDrag?.(); return; }
    const point = { x: gesture.origin.x + dx, y: gesture.origin.y + dy };
    setPosition(clamp(point, root.current?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect()));
  };
  const finish = () => {
    pointer.current = null;
    if (dragged.current && position && !floating) {
      try { localStorage.setItem(KEY, JSON.stringify(position)); }
      catch { /* Keep the current placement for this page if storage is unavailable. */ }
    }
  };
  return { trigger, position, dragged, start, move, finish };
}
