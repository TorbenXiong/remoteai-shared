import { useRef, useState } from 'react';
import { HOST_KEYRING_REQUIRED } from '../connectionErrors';
import { Check, ChevronRight, Clock3, CircleAlert, Info,
  MessageSquare, Monitor, RefreshCw, Share2, User } from 'lucide-react';
import { AdaptiveSheet } from '../../layout/AdaptiveSheet';
import { displayText, t, useLanguage } from '../../localization/browserClient';
import type { AttemptSource } from '../connectionAttempts';
import { attemptHeading, useDirectCount } from '../useConnectionAttempts';
import { ChatConnectionAttempts } from './ChatConnectionAttempts';
import { connectionHealth, healthStatusLabels, HEALTH_INLINE_STATUS_MAX_CHARACTERS,
  type HealthStep } from '../connectionHealth';
import type { ChatState } from './types';
import { ChatDirectAddresses, ChatPublicAddresses } from './ChatConnectionAddresses';
import { useChatSurfaceTheme } from './useChatSurfaceTheme';
import './connection-health.css';
import './connection-attempts.less';

const stepIcons = { login: User, computer: Monitor, path: Share2, chat: MessageSquare };
const statusIcons = { ok: Check, waiting: Clock3, blocked: CircleAlert };

export function ChatConnectionHealth({ state, device, reconnect, close, attempts }: {
  attempts?: AttemptSource;
  state: ChatState; device?: { online: boolean; name?: string }; reconnect: () => void; close: () => void;
}) {
  useLanguage();
  const [showAttempts, setShowAttempts] = useState(false);
  const entry = useRef<HTMLButtonElement>(null);
  const back = () => {
    setShowAttempts(false);
    requestAnimationFrame(() => entry.current?.focus());
  };
  const surfaceTheme = useChatSurfaceTheme();
  const health = connectionHealth(state, device);
  const dual = Boolean(useDirectCount(state.mode === 'direct' || state.mode === 'relay' ? attempts : undefined));
  const direct = <ChatDirectAddresses state={state} attempts={attempts} />;
  const StatusIcon = statusIcons[health.status];
  const heading = showAttempts ? attemptHeading(t) : { title: t('client.chatReliability.connectionCheck'),
    subtitle: t('client.chatReliability.checkTheConnectionBetweenThisDeviceAndYourComputer') };
  return <AdaptiveSheet open {...heading} onBack={showAttempts ? back : undefined} onClose={close}
    width={680} className={`connection-health-sheet${showAttempts ? ' connection-attempts-sheet' : ''}`}
    style={surfaceTheme}>
    {showAttempts ? <ChatConnectionAttempts source={attempts} /> : <div className="connection-health">
      <div className={`connection-health-summary health-${health.status}`} aria-live="polite">
        <span className="connection-health-summary-icon"><StatusIcon size={22} aria-hidden="true" /></span>
        <div className="connection-health-copy">
          <strong>{displayText(health.title)}</strong>
          <p>{displayText(health.description)}</p>
        </div>
      </div>
      {dual && direct}
      <ul className="connection-health-steps">
        {health.steps.map(step => <HealthRow key={step.id} step={step} />)}
      </ul>
      <button ref={entry} type="button" className="connection-attempts-entry" onClick={() => setShowAttempts(true)}>
        <Clock3 size={18} aria-hidden="true" />
        <span>{t('client.connectionAttempts.entry')}</span>
        <ChevronRight size={16} aria-hidden="true" />
      </button>
      {!dual && direct}
      <ChatPublicAddresses state={state} />
      <div className="connection-health-note">
        <Info size={22} aria-hidden="true" />
        <div className="connection-health-copy">
          <strong>{displayText(health.nextTitle)}</strong>
          <p>{health.next === HOST_KEYRING_REQUIRED && device?.name
            ? t('client.keyring.remoteNamed', { name: device.name }) : displayText(health.next)}</p>
        </div>
      </div>
      {health.reconnect && <button type="button" className="connection-health-reconnect" onClick={reconnect}>
        <RefreshCw size={16} aria-hidden="true" />{t("client.mobile.reconnect")}
      </button>}
    </div>}
  </AdaptiveSheet>;
}

function HealthRow({ step }: { step: HealthStep }) {
  const Icon = stepIcons[step.id];
  const StatusIcon = statusIcons[step.status];
  const statusLabel = displayText(healthStatusLabels[step.status]);
  const inlineStatus = statusLabel.length <= HEALTH_INLINE_STATUS_MAX_CHARACTERS;
  const badge = <span className={`connection-health-badge health-${step.status}`}>
    <span className="connection-health-badge-icon"><StatusIcon size={10} aria-hidden="true" /></span>
    {statusLabel}
  </span>;
  return <li className="connection-health-step" aria-label={`${displayText(step.label)} · ${statusLabel}`}>
    <span className={`connection-health-step-icon health-step-${step.id}`}><Icon size={22} aria-hidden="true" /></span>
    <div className="connection-health-copy">
      <strong>{displayText(step.label)}</strong>
      <p>{displayText(step.detail)}</p>
      {!inlineStatus && badge}
    </div>
    {inlineStatus && badge}
  </li>;
}
