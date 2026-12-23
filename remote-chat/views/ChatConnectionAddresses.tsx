import { displayText, t } from '../../localization/browserClient';
import type { AttemptSource } from '../connectionAttempts';
import { connectionEndpointRows } from '../connectionEndpoints';
import { publicEndpointRows } from '../publicEndpoints';
import { useDirectCount, useDirectPaths, useDirectTransportLabel } from '../useConnectionAttempts';
import type { ChatState } from './types';

function Addresses({ rows }: { rows: ReturnType<typeof connectionEndpointRows> }) {
  return <dl>{rows.map(row => <div key={row.id}>
    <dt>{displayText(row.label)}</dt>
    <dd>{row.address ? <span>{row.address}</span> : <span className="connection-health-address-unknown">
      {t("client.chatReliability.currentlyUnavailable")}
    </span>}</dd>
  </div>)}</dl>;
}

export function ChatDirectAddresses({ state, attempts }: { state: ChatState; attempts?: AttemptSource }) {
  const current = connectionEndpointRows(state.mode, state.directEndpoints);
  const source = current.length || state.mode === 'relay' ? attempts : undefined;
  const transport = useDirectTransportLabel(source);
  const count = useDirectCount(source);
  const paths = useDirectPaths(t, source);
  if (!current.length && !paths.length) return null;
  return <section className="connection-health-addresses connection-health-direct"
    aria-label={t("client.chatReliability.currentP2pConnection")}>
    <h3>
      {t("client.chatReliability.currentP2pConnection")}
      {(count || transport) && <span className="connection-health-transport">{count || transport}</span>}
    </h3>
    {paths.length ? paths.map(path => <div className="connection-health-path" key={path.id} data-state={path.state}>
      <div className="connection-health-path-title">
        <strong>{path.label}</strong>
        {path.name && <span className="connection-health-transport">{path.name}</span>}
        <span className="connection-health-path-status">{path.status}</span>
        {path.latency && <span className="connection-health-path-rtt">{path.latency}</span>}
      </div>
      {path.state === 'connected' && <Addresses rows={connectionEndpointRows('direct', path.endpoints)} />}
    </div>) : <Addresses rows={current} />}
    {current.length > 0 && <p>
      {t("client.chatReliability.showsPublicAddressesForTheCurrentConnectionWhenConfirmedOtherwise")}
    </p>}
  </section>;
}

export function ChatPublicAddresses({ state }: { state: ChatState }) {
  return <div className="connection-health-addresses connection-health-public">
    <dl>{publicEndpointRows(state.publicEndpoints).map(row => <div key={row.id}>
      <dt>{displayText(row.label)}</dt>
      <dd>{row.addresses.length ? row.addresses.map(address => <span key={address}>{address}</span>)
        : <span className="connection-health-address-unknown">{t("client.chatReliability.notDetectedYet")}</span>}</dd>
    </div>)}</dl>
    <p>{t("client.chatReliability.publicAddressesDetectedDuringThisConnection")}</p>
  </div>;
}
