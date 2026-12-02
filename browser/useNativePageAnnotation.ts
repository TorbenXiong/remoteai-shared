import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { useImageAnnotationTarget } from '../chat/ImageAnnotations';
import type { BrowserTab } from '../provider-market/browserState';
import type { BrowserClient } from './automation';
import { registerPageAnnotation } from './nativePageAnnotation';

const noSubscription = () => () => {};

export function useNativePageAnnotation(options: {
  tab?: BrowserTab; client: BrowserClient; label: string; enabled: boolean; capture: () => void;
}) {
  const target = useImageAnnotationTarget();
  const receiver = useSyncExternalStore(target?.subscribe ?? noSubscription, () => target?.current);
  const { tab, label, enabled } = options;
  const native = isTauri() && navigator.userAgent.includes('Windows')
    && (!tab?.automationThread || (tab.automationClient ?? options.client).native);
  const kind = tab?.automationThread ? 'conversation' : 'provider';
  const capture = useRef(options.capture);
  useLayoutEffect(() => { capture.current = options.capture; });
  useLayoutEffect(() => {
    if (!native || !tab) return;
    return registerPageAnnotation({ id: tab.id, kind, label, enabled }, () => {
      if (target?.current === receiver) capture.current();
    });
  }, [native, tab?.id, tab?.url, kind, label, enabled, receiver, target]);
}
