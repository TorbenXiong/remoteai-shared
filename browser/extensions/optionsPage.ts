import type { BrowserClient } from '../automation';

/** An options tab stays on the computer where the extension is installed. */
export interface ExtensionOptionsPage {
  id: string;
  name: string;
  icon?: string;
  optionsUrl: string;
  client: BrowserClient;
}

export function matchesOptionsPage(page: { id: string; optionsUrl?: string } | undefined, value: string) {
  if (!page?.optionsUrl || !value.startsWith('chrome-extension://')) return false;
  try {
    const url = new URL(value);
    if (url.host !== page.id || url.username || url.password) return false;
    const declared = new URL(page.optionsUrl);
    declared.hash = '';
    url.hash = '';
    return url.href === declared.href;
  } catch { return false; }
}
