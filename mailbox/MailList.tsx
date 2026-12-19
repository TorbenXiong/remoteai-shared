import { Inbox, LoaderCircle } from 'lucide-react';
import { memo, useMemo, useRef, useState } from 'react';
import { displayText as t } from '../localization/messages';
import type { Language } from '../localization/language';
import { useGuiLanguage } from '../localization/useGuiLanguage';
import type { LocatedMailSummary, MailAccount } from './client';
import { MailAvatar } from './MailElements';
import { formatMailDate } from './presentation';
import { mailRowParticipants } from './participants';
import type { MailboxState } from './useMailbox';
import { useMailWindow } from './useMailWindow';

export function MailListSkeleton({ directory }: { directory: boolean }) {
  const rows = <div className="mail-list-skeleton" aria-hidden="true">
    {Array.from({ length: 6 }, (_, index) => <div key={index}><span /></div>)}
  </div>;
  if (!directory) return rows;
  return <div className="mail-workspace mail-directory-skeleton" aria-hidden="true">
    <div className="mail-rail" />
    <div className="mail-inbox">
      <div className="mail-folder-head" />
      <div className="mail-search-row"><div className="mail-search" /></div>
      {rows}
    </div>
  </div>;
}

function RowContact({ person }: { person: ReturnType<typeof mailRowParticipants>['primary'] }) {
  return <span className="mail-row-contact" data-field={person.field}>
    <span className="mail-row-label">{person.label}</span>
    <strong title={person.title || undefined} dir="auto">{person.name}</strong>
    {person.extra > 0 && <span className="mail-address-count">+{person.extra}</span>}
  </span>;
}

const MailRow = memo(function MailRow({ item, source, selected, open, busy, language, sent }: {
  item: LocatedMailSummary; source?: MailAccount; selected: boolean; busy: boolean;
  language: Language; sent: boolean;
  open: (item: LocatedMailSummary) => void;
}) {
  const { primary, secondary } = mailRowParticipants(item, sent);
  const mouseStart = useRef<{ x: number; y: number } | null>(null);
  return <button type="button" className={'mail-row' + (item.unread ? ' is-unread' : '')}
    aria-current={selected ? 'true' : undefined} disabled={busy}
    onMouseDown={event => { mouseStart.current = { x: event.clientX, y: event.clientY }; }}
    onClick={event => {
      const start = mouseStart.current;
      mouseStart.current = null;
      const dragged = start && (start.x !== event.clientX || start.y !== event.clientY);
      const selection = window.getSelection();
      if (event.detail && dragged && selection && !selection.isCollapsed
        && event.currentTarget.contains(selection.anchorNode)) return;
      open(item);
    }}>
    <MailAvatar {...primary} />
    <span className={'mail-summary' + (source ? ' has-source' : '')}>
      <span className="mail-summary-meta"><RowContact person={primary} />
        <time dateTime={item.date} title={formatMailDate(item.date, language, 'full')}>
          {formatMailDate(item.date, language, 'compact')}</time></span>
      <RowContact person={secondary} />
      <span className="mail-summary-subject">
        <span>{item.subject || t('client.mail.noSubject')}</span>
        {item.unread && <i className="mail-dot" role="img" aria-label={t('client.mail.unread')} />}
      </span>
      {source && <small className="mail-row-source" aria-label={t('client.mail.sourceAccount', { email: source.email })}
        title={t('client.mail.sourceAccount', { email: source.email })}>
        <Inbox size={12} aria-hidden="true" /><span>{source.email}</span></small>}
    </span>
  </button>;
});

interface ListProps {
  mail: MailboxState;
  desktop: boolean;
  reading: boolean;
  scope: string;
  read: (item: LocatedMailSummary) => void;
}

export function MailList({ mail, desktop, reading, scope, read }: ListProps) {
  const language = useGuiLanguage();
  const { list, content, frame, layout, onScroll, onKeyDown, more, open } = useMailWindow(mail, scope, reading, read);
  const { messages, accounts, allInboxes, next, total } = mail;
  const sources = useMemo(() => allInboxes ? new Map(accounts.map(a => [a.id, a])) : null, [accounts, allInboxes]);
  const [focused, setFocused] = useState<string>();
  const pin = useMemo(() => focused ? messages.findIndex(row => row.key === focused) : -1, [messages, focused]);
  const indexes = Array.from({ length: Math.max(0, Math.min(frame.end, messages.length) - frame.start) },
    (_, i) => frame.start + i);
  // A wheel or scrollbar jump must not detach the keyboard's current focus.
  if (pin >= 0 && pin < frame.start) indexes.unshift(pin);
  else if (pin >= frame.end) indexes.push(pin);
  const complete = !next && !mail.busy && !mail.showingCached && !mail.error && !mail.partialAccountIds.length;
  const size = total !== null && total >= messages.length ? total : complete ? messages.length : -1;
  return <div className="mail-list" ref={list} onScroll={onScroll} aria-busy={mail.busy && !mail.loadingMore}
    onKeyDown={onKeyDown} onBlur={() => setFocused(undefined)}>
    <div role="list" ref={content}
      style={{ position: 'relative', paddingTop: frame.before, paddingBottom: frame.after }}>
      {indexes.map(index => {
        const item = messages[index];
        const pinned = index < frame.start || index >= frame.end;
        return <div role="listitem" key={item.key} aria-posinset={index + 1} aria-setsize={size}
          data-mail-index={index} onFocus={() => setFocused(item.key)}
          style={pinned ? { position: 'absolute', top: layout.rowTop(index), width: '100%' } : undefined}>
          <MailRow item={item} source={sources?.get(item.accountId)} open={open} language={language} sent={mail.sentFolder}
            selected={reading && (mail.openingKey || mail.message?.key) === item.key}
            busy={!mail.canOpenMessage(item)} />
        </div>;
      })}
    </div>
    {!messages.length && !next && !mail.busy && !mail.error && !mail.partialAccountIds.length &&
      <div className="mail-empty-folder"><Inbox aria-hidden="true" />
        <p>{t(mail.query ? 'client.mail.noSearchResults'
          : allInboxes ? 'client.mail.allInboxesEmpty' : 'client.mail.empty')}</p></div>}
    {(next || mail.paginationLabel) && <div className="mail-list-footer">
      {mail.paginationLabel ? <div role="status" className="mail-page-status">
        {mail.busy && <LoaderCircle aria-hidden="true" />}
        {t(mail.paginationLabel)}
      </div> : <button type="button" disabled={mail.busy} onClick={() => void more()}
        className={'mail-more' + (desktop && !mail.error ? ' is-automatic' : '')}>
        {t('client.mail.more')}</button>}
    </div>}
  </div>;
}
