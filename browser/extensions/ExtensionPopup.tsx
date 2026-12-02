import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { theme } from 'antd';
import type { MarketText } from '../../provider-market/i18n';
import { PanelSurface } from './PanelSurface';
import { usePanelTransport } from './usePanelTransport';
import { watchPanelLayout } from './watchPanelLayout';

export interface PopupSelection {
  id: string; name: string; popupUrl: string; tabId: string; viewerSession: string; anchor: HTMLElement;
}

const initialSize = { width: 320, height: 100 };
const maxSize = { width: 800, height: 600 };
const inset = 4;
const measureInterval = 500;
const maxRetryInterval = 4000;

function usePopupSize(transport: ReturnType<typeof usePanelTransport>) {
  const [size, setSize] = useState(initialSize);
  const request = useRef(transport.request); request.current = transport.request;
  useEffect(() => {
    if (!transport.ready) return;
    let stopped = false, timer: ReturnType<typeof setTimeout>, delay = measureInterval;
    const measure = async () => {
      try {
        const { popupSize } = await request.current({ action: 'measure' });
        delay = measureInterval;
        if (!stopped && popupSize && Number.isFinite(popupSize.width) && Number.isFinite(popupSize.height)
          && popupSize.width > 0 && popupSize.height > 0) {
          setSize(previous => previous.width === popupSize.width && previous.height === popupSize.height
            ? previous : popupSize);
        }
      } catch { delay = Math.min(maxRetryInterval, delay * 2); }
      if (!stopped) timer = setTimeout(() => void measure(), delay);
    };
    void measure();
    return () => { stopped = true; clearTimeout(timer); };
  }, [transport.ready, transport.session]);
  return size;
}

function usePopupAnchor(anchor: HTMLElement, close: () => void, native: boolean) {
  const root = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState(() => anchor.getBoundingClientRect());
  useLayoutEffect(() => {
    const dismiss = (event: Event) => {
      const path = event.composedPath();
      if (!path.includes(anchor) && (!root.current || !path.includes(root.current))) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
    };
    const stop = watchPanelLayout(anchor, () => {
      const bounds = anchor.getBoundingClientRect();
      if (!bounds.width || !bounds.height) close();
      else setBounds(bounds);
    });
    const visibility = () => { if (document.hidden) close(); };
    // Native focus moves into the child WebView. Its LostFocus event dismisses the popup instead.
    if (!native) window.addEventListener('blur', close);
    document.addEventListener('visibilitychange', visibility);
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('scroll', dismiss, true);
    document.addEventListener('keydown', escape, true);
    return () => {
      stop();
      window.removeEventListener('blur', close);
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('scroll', dismiss, true);
      document.removeEventListener('keydown', escape, true);
    };
  }, [anchor, close, native]);
  return { root, bounds };
}

export function ExtensionPopup({ popup, t, close }: { popup: PopupSelection; t: MarketText; close: () => void }) {
  const { token } = theme.useToken();
  const transport = usePanelTransport(popup.id, { popupUrl: popup.popupUrl, tabId: popup.tabId,
    viewerSession: popup.viewerSession }, event => { if (event.type === 'extensionPopupClosed') close(); });
  const { root, bounds: anchor } = usePopupAnchor(popup.anchor, close, transport.native);
  const size = usePopupSize(transport);
  const width = Math.min(size.width, maxSize.width, window.innerWidth - inset * 2);
  const desiredHeight = Math.min(size.height, maxSize.height);
  const below = window.innerHeight - anchor.bottom - inset * 2, above = anchor.top - inset * 2;
  const flip = below < desiredHeight && above > below;
  const height = Math.max(1, Math.min(desiredHeight, flip ? above : below));
  const top = flip ? anchor.top - height - inset : anchor.bottom + inset;
  return createPortal(<div ref={root} className="browser-extension-popup" role="dialog" aria-label={popup.name}
    style={{ top, left: Math.max(inset, Math.min(anchor.right - width, window.innerWidth - width - inset)), width,
      height,
      background: token.colorBgElevated, borderColor: token.colorBorderSecondary, boxShadow: token.boxShadowSecondary }}>
    <PanelSurface transport={transport} active title={popup.name} t={t} extensionDocument />
  </div>, popup.anchor.closest('[aria-modal="true"]') ?? document.body);
}
