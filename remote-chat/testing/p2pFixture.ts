import type { AddressRule, LocalCandidate, P2pChange, P2pSettings } from '../p2pSettings';

function defaults(): P2pSettings {
  return { webRtc: true, nativeTcp: true, easyTier: true, protocol: 'all', family: 'all', addresses: {} };
}

/** A different simulated adapter set and preference store for each end of the authenticated link. */
export function p2pFixture(remote: boolean, count = 3) {
  const lan = remote ? '192.168.2.8' : '192.168.1.7';
  const candidates: LocalCandidate[] = Array.from({ length: count }, (_, i) => [
    { ip: lan, interfaces: ['Wi-Fi'], iceOnly: false },
    { ip: '10.8.0.2', interfaces: ['VPN'], iceOnly: false },
    { ip: '2001:db8:aa:1234::7', interfaces: ['Ethernet'], iceOnly: false },
    { ip: 'fe80::43:fc01:1234:5678', interfaces: ['Wi-Fi'], iceOnly: true },
  ][i] ?? { ip: '192.0.2.' + i, interfaces: ['vEthernet (' + i + ')'], iceOnly: false });
  let settings = defaults();
  let reads = 0;
  function edit(change: P2pChange) {
    if (change.kind === 'reset') settings = defaults();
    else if (change.kind === 'method') settings[change.method] = change.enabled;
    else if (change.kind === 'protocol') settings.protocol = change.protocol;
    else if (change.kind === 'family') settings.family = change.family;
    else if (change.kind === 'forget') delete settings.addresses[change.ip];
    else {
      const rule: AddressRule = settings.addresses[change.ip] ?? { protocol: 'all', excluded: false };
      if (change.kind === 'exclude') rule.excluded = change.excluded;
      else rule.protocol = change.protocol;
      if (rule.excluded || rule.protocol !== 'all') settings.addresses[change.ip] = rule;
      else delete settings.addresses[change.ip];
    }
    return structuredClone(settings);
  }
  return {
    read: () => ({ settings: structuredClone(settings), candidates: reads++ ? candidates : candidates.slice(0, 3) }),
    edit,
    async request<T>(body: object): Promise<T> {
      const { operation, change } = body as { operation: string; change: P2pChange };
      if (operation === 'guiP2pRead') return this.read() as T;
      if (operation === 'guiP2pChange') return edit(change) as T;
      throw new Error('Unexpected operation');
    },
  };
}
