import { useRef, useState, type ReactElement } from 'react';
import { Dropdown } from 'antd';
import { useThreadLongPress } from '../chat/useThreadLongPress';
import { browserTabsToClose, type BrowserTabCloseAction } from './browserTabCommands';
import type { BrowserTab } from './browserState';
import type { MarketKey, MarketText } from './i18n';

const CLOSE_ACTIONS: { action: BrowserTabCloseAction; label: MarketKey }[] = [
  { action: 'close', label: 'market.close' },
  { action: 'closeLeft', label: 'market.browserCloseLeftTabs' },
  { action: 'closeRight', label: 'market.browserCloseRightTabs' },
  { action: 'closeAll', label: 'market.browserCloseAllTabs' },
  { action: 'closeOthers', label: 'market.browserCloseOtherTabs' },
];

export function BrowserTabContextMenu({ tab, tabs, t, closeTabs, annotate, open, setOpen, compact, children }: {
  tab: BrowserTab; tabs: BrowserTab[]; t: MarketText;
  closeTabs: (ids: string[]) => void; annotate?: (id: string) => void;
  compact?: boolean; open?: boolean; setOpen?: (value: boolean) => void;
  children: (gesture: ReturnType<typeof useThreadLongPress>, expanded: boolean) => ReactElement;
}) {
  const [localOpen, setLocalOpen] = useState(false);
  const expanded = open ?? localOpen;
  const change = setOpen ?? setLocalOpen;
  const trigger = useRef<HTMLElement | null>(null);
  const gesture = useThreadLongPress(press => {
    press.target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true,
      clientX: press.x, clientY: press.y }));
  }, { nativeContextMenu: true });
  const closeActions = compact ? CLOSE_ACTIONS.slice(0, 1) : CLOSE_ACTIONS;
  return <Dropdown trigger={['contextMenu']} open={expanded} autoFocus onOpenChange={change}
    overlayClassName={compact ? 'pm-browser-tab-menu browser-tab-card-menu' : 'pm-browser-tab-menu'}
    menu={{ 'aria-label': t('market.browserTabActions'),
      onKeyDown: event => {
        if (event.key !== 'Escape') return;
        event.preventDefault(); event.stopPropagation(); change(false); trigger.current?.focus({ preventScroll: true });
      },
      items: [...closeActions.map(({ action, label }) => {
        const ids = browserTabsToClose(tabs, tab.id, action);
        return { key: action, label: t(label), disabled: !ids.length, onClick: () => { change(false); closeTabs(ids); } };
      }), { key: 'annotate', label: t('market.browserAnnotateAndReference'), disabled: !annotate,
        onClick: () => { change(false); annotate?.(tab.id); } }],
    }}>
    {children({ ...gesture, onContextMenu: event => {
      const element = event.currentTarget;
      trigger.current = element.querySelector<HTMLElement>('[role="tab"]') ?? element;
      trigger.current.focus({ preventScroll: true });
      gesture.onContextMenu(event);
    } }, expanded)}
  </Dropdown>;
}
