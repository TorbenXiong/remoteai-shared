import { Modal } from 'antd';
import { uiText } from '../localization/uiText';
import { AntigravityAccountsPanel } from './AntigravityAccountsPanel';
import type { AntigravityTransport } from './antigravityAccounts';

/** The transport belongs to the selected computer; credentials never move to the browser. */
export function AntigravityRemoteAccounts({ transport, ready, privacyMode, onClosed }: {
  transport: AntigravityTransport; ready: boolean; privacyMode: boolean;
  onClosed: () => void;
}) {
  return <Modal open title={uiText('client.antigravity.title')} footer={null} width={760}
      onCancel={onClosed}>
      <AntigravityAccountsPanel transport={transport} ready={ready} privacyMode={privacyMode} />
    </Modal>;
}
