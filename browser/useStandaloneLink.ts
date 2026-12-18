import { useContext, useRef } from 'react';
import { message } from 'antd';
import { BrowserClientContext } from '../file-preview/workspace/browserClient';
import { displayText as t } from '../localization/messages';
import { isHostedWebApp } from '../platform/localBackend';
import { BrowserNavigationContext } from './BrowserNavigationProvider';
import { openHostedStandalone } from './hostedStandalone';

export function useStandaloneLink(source: 'lounge' | 'notes') {
  const navigation = useContext(BrowserNavigationContext);
  const client = useContext(BrowserClientContext);
  const pending = useRef(false);
  if (!navigation) return;
  return async (url: string, active: () => boolean) => {
    if (!isHostedWebApp) return navigation.openWebsite(url, { resolved: true });
    if (pending.current) return;
    pending.current = true;
    try {
      const tab = await openHostedStandalone(client, source, url);
      // Preserve the tab without navigating away from a newer view.
      navigation.openManaged(tab, client, active());
    } catch {
      if (active()) void message.error({
        content: t('client.conversation.couldNotOpenTheLinkPleaseTryAgainShortly'),
        style: { maxWidth: 400, marginInline: 'auto' },
      });
    } finally { pending.current = false; }
  };
}
