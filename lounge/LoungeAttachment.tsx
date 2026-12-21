import type { LoungeMessage } from './types';
import { Download, File } from 'lucide-react';
import type { LoungeAttachment as Attachment } from './attachments';
import type { LoungeController } from './controller';
import { attachmentSize } from './filePresentation';
import { useLoungeImageTransfer } from './useLoungeImageTransfer';
import { displayText as t } from '../localization/messages';
import './attachments.css';
import { LoungeFileCard } from './LoungeFileCard';

export function LoungeAttachment(props: {
  file: Attachment; message?: LoungeMessage; controller: LoungeController; preview: (uri: string) => void; onLoad?: () => void;
  mobile?: boolean;
}) {
  return props.file.kind === 'file' ? <LoungeFileCard {...props} /> : <ImageAttachment {...props} />;
}
function ImageAttachment({ file, message, controller, preview, onLoad, mobile }: {
  file: Attachment; message?: LoungeMessage; controller: LoungeController; preview: (uri: string) => void; onLoad?: () => void;
  mobile?: boolean;
}) {
  const { uri, busy, failed, progress, label, download, cancel } = useLoungeImageTransfer(file, message, controller);
  if (uri) return <button type="button" className="lounge-image lounge-received-image"
    aria-label={t('client.lounge.previewImage')} onClick={() => preview(uri)}>
    <img src={uri} alt={t('client.lounge.image')} onLoad={({ currentTarget: image }) => {
      // Size the mobile preview like LoungeImage, including small photos that need upscaling.
      if (mobile && image.naturalHeight) {
        image.style.width = `${Math.min(180, 140 * image.naturalWidth / image.naturalHeight)}px`;
      }
      onLoad?.();
    }} />
  </button>;
  return <div className="lounge-image-transfer">
    <button type="button" disabled={busy} onClick={download}>
      {!mobile && <File size={24} />}
      <span><strong>{file.name}</strong><small>{attachmentSize(file.size)}</small></span>
      {!mobile && !busy && <Download size={18} aria-label={t('client.lounge.downloadFile')} />}
    </button>
    {busy && progress > 0 && <progress max={1} value={progress} aria-label={t('client.lounge.receivingFile')} />}
    <div className="lounge-image-status">
      <small role={failed ? 'alert' : undefined}>{busy ? t(label, { percent: Math.round(progress * 100) })
        : t(failed ? 'client.lounge.fileUnavailable' : 'client.lounge.fileOnlineHint')}</small>
      <button type="button" onClick={busy ? cancel : download}>
        {t(busy ? 'client.lounge.cancel' : 'client.lounge.historyRetry')}
      </button>
    </div>
  </div>;
}
