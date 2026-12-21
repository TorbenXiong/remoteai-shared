import { useCallback, useState } from 'react';
import type { TerminalApi } from '../types';
import type { ComputerListRefresh } from '../../remote-chat/ComputerSearchBar';
import type { ChatComputer } from '../../remote-chat/devices';

export interface SshHost {
  deviceId: string;
  name: string;
  api: TerminalApi;
  ready: boolean;
  error?: string;
}
export type ReportSshHost = (id: string, host?: SshHost) => void;

export interface SshHostDirectory {
  devices: ChatComputer[];
  localDeviceId?: string;
  get: (id: string) => SshHost | undefined;
  request: (id: string) => void;
  refresh?: ComputerListRefresh;
}

/** Reuse each computer's authenticated transport independently of the visible chat. */
export function useSshHosts(scope: string) {
  const [hosts, setHosts] = useState(new Map<string, SshHost>());
  const [requested, setRequested] = useState<{ scope: string; id: string }>();
  const report = useCallback<ReportSshHost>((id, host) => {
    const key = JSON.stringify([scope, id]);
    // Once mounted, the retained workspace owns the connection. A past request must not reopen it after disconnect.
    if (host) setRequested(current => current?.scope === scope && current.id === id ? undefined : current);
    setHosts(current => {
      const next = new Map(current);
      if (host) next.set(key, host);
      else next.delete(key);
      return next;
    });
  }, [scope]);
  return {
    report, get: (id: string) => hosts.get(JSON.stringify([scope, id])),
    request: (id: string) => setRequested(hosts.has(JSON.stringify([scope, id])) ? undefined : { scope, id }),
    requestedId: requested?.scope === scope ? requested.id : undefined,
  };
}
