import type { RefObject } from 'react';
import { Monitor } from 'lucide-react';
import { displayError, t, useLanguage } from '../../localization/browserClient';
import type { AttachmentReference } from '../../conversation/attachmentTypes';
import { computerCandidates, computerReference, computerStatus,
  type LoadRemoteComputers } from '../../conversation/computerReferences';
import { computerDetails } from '../devices';
import { useComputerCandidates } from '../../chat/useComputerCandidates';
import { useComposerMenuKeyboard } from './useComposerMenuKeyboard';
import { useChatSurfaceTheme } from './useChatSurfaceTheme';
import './composerComputerMenu.css';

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
    options: entries.map(computer => ({ key: computer.deviceId, enabled: ready && computer.available,
      choose: () => choose(computerReference(computer)) })) });
  return <div className="chat-command-menu chat-conversation-menu chat-computer-menu" style={surface}
    aria-label={t('client.settings.chooseAComputer')}>
    <header><strong>#@ {t('client.settings.chooseAComputer')}</strong></header>
    <div ref={keyboard.list} id={keyboard.id} className="chat-menu-options" role="menu"
      aria-label={t('client.settings.chooseAComputer')}>
      {entries.map(computer => <button key={computer.deviceId} type="button" role="menuitem"
        disabled={!ready || !computer.available} {...keyboard.optionProps(computer.deviceId)}
        onMouseDown={event => event.preventDefault()} onClick={() => choose(computerReference(computer))}>
        <strong><Monitor size={14} aria-hidden="true" /> {computerReference(computer).name}</strong>
        <small>{computerDetails(computer)} · {t(computerStatus(computer))} · {computer.deviceId}</small>
      </button>)}
      {!ready && <p role="status">{t('client.chat.connectToSendAMessage')}</p>}
      {ready && result.loading && <p role="status">{t('client.mobile.loading')}</p>}
      {ready && result.error && <p role="status">{displayError(result.error)}</p>}
      {ready && !result.loading && !result.error && !entries.length
        && <p role="status">{t('client.workspaceSettings.noMatchingComputers')}</p>}
    </div>
  </div>;
}
