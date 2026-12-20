import type { RefObject } from 'react';
import { Monitor, Smartphone, X } from 'lucide-react';
import { displayError, t, useLanguage } from '../../localization/browserClient';
import type { AttachmentReference } from '../../conversation/attachmentTypes';
import { canReferenceDevice, computerCandidates, computerReference, computerStatus,
  type LoadRemoteComputers } from '../../conversation/computerReferences';
import { computerDetails, isAndroidDevice } from '../devices';
import { useComputerCandidates } from '../../chat/useComputerCandidates';
import { useComposerMenuKeyboard } from './useComposerMenuKeyboard';
import { useChatSurfaceTheme } from './useChatSurfaceTheme';
import './composerComputerMenu.less';

export function ComposerComputerMenu(props: {
  input: RefObject<HTMLTextAreaElement>; query: string; ready: boolean; load?: LoadRemoteComputers;
  choose: (reference: AttachmentReference) => void; close: () => void;
}) {
  useLanguage();
  const surface = useChatSurfaceTheme();
  const { input, query, ready, load, choose, close } = props;
  const result = useComputerCandidates({ active: true, connected: ready, load });
  const entries = computerCandidates(result.items, query);
  const keyboard = useComposerMenuKeyboard({ input, query, close, selectWithTab: true,
    options: entries.map(computer => ({ key: computer.deviceId, enabled: ready && canReferenceDevice(computer),
      choose: () => choose(computerReference(computer)) })) });
  return <div className="chat-command-menu chat-conversation-menu chat-computer-menu" style={surface}
    data-navigated={keyboard.navigated || undefined} aria-label={t('client.wifiDebug.choose')}>
    <header><strong>#@ {t('client.wifiDebug.choose')}</strong>
      <button type="button" aria-label={t('client.mobile.close', { value1: t('client.wifiDebug.choose') })}
        onPointerDown={event => event.preventDefault()} onClick={close}><X size={18} /></button>
    </header>
    <div ref={keyboard.list} id={keyboard.id} className="chat-menu-options" role="menu"
      aria-label={t('client.wifiDebug.choose')}>
      {entries.map(computer => <button key={computer.deviceId} type="button" role="menuitem"
        disabled={!ready || !canReferenceDevice(computer)} {...keyboard.optionProps(computer.deviceId)}
        onPointerDown={event => event.preventDefault()} onClick={() => choose(computerReference(computer))}>
        {isAndroidDevice(computer) ? <Smartphone size={18} aria-hidden="true" />
          : <Monitor size={18} aria-hidden="true" />}
        <span>
          <strong>{computerReference(computer).name}</strong>
          <small>{computerDetails(computer)} · {t(computerStatus(computer))} · {computer.deviceId}</small>
        </span>
      </button>)}
      {!ready && <p role="status">{t('client.chat.connectToSendAMessage')}</p>}
      {ready && result.loading && <p role="status">{t('client.mobile.loading')}</p>}
      {ready && result.error && <p role="status">{displayError(result.error)}</p>}
      {ready && !result.loading && !result.error && !entries.length
        && <p role="status">{t('client.wifiDebug.empty')}</p>}
    </div>
  </div>;
}
