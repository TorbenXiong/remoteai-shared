import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { Popover, theme } from 'antd';
import { displayText as t } from '../localization/messages';
import { LoungeAvatar } from './LoungeAvatar';
import { accountName } from './names';
import type { LoungeController } from './controller';
import type { LoungeAccount, LoungeMessage } from './types';
import './groupReads.css';

function GroupReaderList({ id, readers, dismiss }: { id: string; readers: LoungeAccount[]; dismiss: () => void }) {
  const { token } = theme.useToken();
  const title = t('client.lounge.groupReadersTitle');
  return <section id={id} aria-label={title} onKeyDown={event => {
    if (event.key === 'Escape') { event.stopPropagation(); dismiss(); }
  }}>
    <div className="lounge-group-readers-title">{title}</div>
    {readers.length ? <ul className="lounge-group-readers" tabIndex={0} aria-label={title}>
      {readers.map(reader => <li className="lounge-group-reader" key={reader.id}>
        <LoungeAvatar user={reader} /><div><strong>{accountName(reader)}</strong>
          <span style={{ color: token.colorTextSecondary }}>{reader.account}</span></div>
      </li>)}
    </ul> : <p className="lounge-group-readers-empty">{t('client.lounge.groupReadersEmpty')}</p>}
  </section>;
}

export function LoungeGroupReadStatus({ message, controller }: {
  message: LoungeMessage; controller: LoungeController;
}) {
  const state = useSyncExternalStore(controller.subscribe, controller.snapshot);
  const { token } = theme.useToken();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const overlay = useId();
  const allowed = state.policy.moderator && state.user?.id === message.sender.id && !message.recipient;
  const current = state.messages.find(item =>
    item.id === message.id && item.sender.id === message.sender.id) ?? message;
  const readers = current.delivery?.readers ?? [];
  useEffect(() => { if (!allowed) setOpen(false); }, [allowed]);
  useEffect(() => {
    if (!open || !allowed || !trigger.current) return;
    controller.setGroupReadOverlay(overlay, true);
    const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) setOpen(false); });
    observer.observe(trigger.current);
    return () => { observer.disconnect(); controller.setGroupReadOverlay(overlay, false); };
  }, [controller, overlay, open, allowed]);
  if (!allowed || !message.groupReceipt) return null;
  const dismiss = () => { setOpen(false); trigger.current?.focus({ preventScroll: true }); };
  return <Popover trigger="click" placement="bottomRight" arrow={{ pointAtCenter: true }}
    content={<GroupReaderList id={overlay} readers={readers} dismiss={dismiss} />}
    open={open} onOpenChange={setOpen} destroyOnHidden transitionName="" rootClassName="lounge-group-read-popover"
    styles={{ body: { padding: 0, overflow: 'hidden' } }}>
    <button ref={trigger} type="button" aria-expanded={open} aria-controls={open ? overlay : undefined}
      onKeyDown={event => {
        if (open && event.key === 'Tab' && !event.shiftKey && readers.length) {
          event.preventDefault();
          document.getElementById(overlay)?.querySelector('ul')?.focus({ preventScroll: true });
        }
      }}
      className={`lounge-group-read-count${readers.length ? ' is-read' : ''}`}
      style={{ fontSize: token.fontSizeSM,
        color: readers.length ? token.colorSuccessTextActive : token.colorTextSecondary }}>
      {t('client.lounge.groupReadCount', { count: readers.length })}
    </button>
  </Popover>;
}
