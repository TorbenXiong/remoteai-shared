import { useContext, useMemo, useRef } from 'react';
import { message } from 'antd';
import { BrowserNavigationContext } from '../browser/BrowserNavigationProvider';
import { openHostedStandalone } from '../browser/hostedStandalone';
import { BrowserClientContext } from '../file-preview/workspace/browserClient';
import { displayText as t } from '../localization/messages';
import { isHostedWebApp } from '../platform/localBackend';
import { loungeTextParts } from './messageLinks';

function LoungeLink({ text, url }: { text: string; url: string }) {
  const navigation = useContext(BrowserNavigationContext);
  const client = useContext(BrowserClientContext);
  const pending = useRef(false);
  if (!navigation) return <>{text}</>;
  const open = async (anchor: HTMLAnchorElement) => {
    if (!isHostedWebApp) return navigation.openWebsite(url, { resolved: true });
    if (pending.current) return;
    pending.current = true;
    try {
      const tab = await openHostedStandalone(client, 'lounge', url);
      // Keep the tab without pulling the user back after they have left the chat.
      navigation.openManaged(tab, client, anchor.isConnected);
    } catch {
      if (anchor.isConnected) void message.error({
        content: t('client.conversation.couldNotOpenTheLinkPleaseTryAgainShortly'),
        style: { maxWidth: 400, marginInline: 'auto' },
      });
    } finally { pending.current = false; }
  };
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
