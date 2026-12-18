import { useMemo } from 'react';
import { useStandaloneLink } from '../browser/useStandaloneLink';
import { isHostedWebApp } from '../platform/localBackend';
import { loungeTextParts } from './messageLinks';

function LoungeLink({ text, url }: { text: string; url: string }) {
  const openLink = useStandaloneLink('lounge');
  if (!openLink) return <>{text}</>;
  const open = (anchor: HTMLAnchorElement) => openLink(url, () => anchor.isConnected);
  return <a className="lounge-message-link" title={url} draggable={false}
    href={isHostedWebApp ? undefined : url} role={isHostedWebApp ? 'link' : undefined}
    tabIndex={isHostedWebApp ? 0 : undefined}
    onKeyDown={event => {
      if (isHostedWebApp && event.key === 'Enter') { event.preventDefault(); void open(event.currentTarget); }
    }}
    onClick={event => { event.preventDefault(); void open(event.currentTarget); }}
    onAuxClick={event => {
      if (event.button === 1) { event.preventDefault(); void open(event.currentTarget); }
    }}>{text}</a>;
}

export function LoungeMessageText({ text }: { text: string }) {
  const parts = useMemo(() => loungeTextParts(text), [text]);
  return <div className="lounge-text">{parts.map(({ text: value, url }, index) =>
    url ? <LoungeLink key={index} text={value} url={url} /> : value)}</div>;
}
