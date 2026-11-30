import { displayError } from '../../localization/browserClient';
import { t } from '../../localization/browserClient';
import { downloadClipboardImage } from './clipboardContent';
import type { useDesktopClipboard } from './useDesktopClipboard';

/** Clipboard feedback must leave the remote keyboard focused and never open a panel on its own. */
export function DesktopClipboardNotice({ clipboard }: { clipboard: ReturnType<typeof useDesktopClipboard> }) {
  if (clipboard.open || !clipboard.status) return null;
  const files = clipboard.received?.format === 'files' && !clipboard.nativeFiles;
  const image = clipboard.received?.format === 'image' ? clipboard.received : undefined;
  return <div className="rd-clipboard-notice" role="status">
    {displayError(clipboard.status)}{clipboard.progress !== undefined && ` ${clipboard.progress}%`}
    {clipboard.needsSave && !clipboard.busy && <button onMouseDown={event => event.preventDefault()}
      onClick={clipboard.save}>{t("client.remoteDesktop.copyToThisDevice")}</button>}
    {files && !clipboard.busy && <button onClick={() => clipboard.setOpen(true)}>{t("client.cliImport.downloadFile")}</button>}
    {image && !clipboard.nativeFiles && !clipboard.busy
      && <button onClick={() => downloadClipboardImage(image)}>{t('client.shared.downloadImage')}</button>}
  </div>;
}
