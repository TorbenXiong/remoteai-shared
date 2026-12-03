import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { displayText, guiLanguage, uiText } from '../localization/uiText';
import { ImagePreview } from '../conversation/ImagePreview';
import type { DraftImage } from './draftImages';
import { EMPTY_IMAGE, type ImageNavigation } from './ImageGallery';
import { ImageEditor } from './ImageEditor';
import styles from './ImageAttachments.module.less';

type ImageVariant = 'thumbnail' | 'original';
interface FileImageSource { path: string; read: (path: string, variant: ImageVariant) => Promise<string> }
export interface AttachmentImage extends DraftImage { file?: FileImageSource }

// Discard late reads when an image is removed or its editor closes.
function useFileImage(file: FileImageSource | undefined, variant: ImageVariant) {
  const { path, read } = file ?? {};
  const [result, setResult] = useState<{ url?: string; error?: string }>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!path || !read) return;
    let current = true;
    setResult({});
    void read(path, variant).then(url => { if (current) setResult({ url }); },
      (cause: unknown) => {
        if (current) setResult({ error: cause instanceof Error ? cause.message
          : uiText('client.shared.couldNotReadTheImagePleaseChooseItAgain') });
      });
    return () => { current = false; };
  }, [path, variant, read, attempt]);
  return { ...result, retry: () => setAttempt(value => value + 1) };
}

interface CardProps {
  image: AttachmentImage; number: number; disabled: boolean;
  action?: 'preview' | 'edit'; navigation: ImageNavigation; select: (action?: 'preview' | 'edit') => void;
  onRemove: () => void; onEdit?: (id: string, url: string) => void;
}

export function ImageAttachmentCard({ image, number, disabled, action, navigation, select,
  onRemove, onEdit }: CardProps) {
  const thumbnail = useFileImage(image.url ? undefined : image.file, 'thumbnail');
  const [broken, setBroken] = useState(false);
  const url = image.url ?? thumbnail.url;
  const error = thumbnail.error || (broken && uiText('client.shared.couldNotReadTheImagePleaseChooseItAgain'));
  const enlarge = image.file ? uiText('client.chat.enlarge', { value1: image.name })
    : uiText('client.conversation.enlargeImage', { value1: number });
  const remove = image.file ? uiText('client.composer.removeAttachment', { value1: image.name })
    : uiText('client.chat.removeImage', { value1: number });
  return <div className={styles.card}>
    {error ? <span className={styles.status} role="status">{error}
      <button type="button" onClick={() => { setBroken(false); thumbnail.retry(); }}>
        {uiText('client.terminal.retry')}</button>
    </span> : url ? <button type="button" className={styles.thumbnail} aria-label={enlarge}
      onClick={() => select('preview')}>
      <img src={url} onError={() => setBroken(true)} alt={image.file ? image.name
        : uiText('client.conversation.image', { value1: number, value2: image.name })} />
    </button> : <span role="status">{uiText('client.composer.loading')}</span>}
    <button type="button" className={styles.remove} aria-label={remove} disabled={disabled}
      onClick={onRemove}><X size={14} /></button>
    {url && !error && onEdit && <button type="button" className={styles.edit}
      aria-label={uiText('client.chat.annotateImage', { value1: number })}
      disabled={disabled} onClick={() => select('edit')}>{uiText('client.chat.annotate')}</button>}
    {action === 'preview' && <ImagePreview thumbnail={url ?? EMPTY_IMAGE} description={image.name}
      load={async () => {
        if (image.url) return image.url;
        if (image.file) return image.file.read(image.file.path, 'original');
        throw new Error('Image unavailable');
      }} navigation={navigation} close={() => select()} />}
    {action === 'edit' && !disabled && onEdit && <AttachmentEditor image={image}
      save={url => onEdit(image.id, url)} close={() => select()} />}
  </div>;
}

function AttachmentEditor({ image, save, close }: {
  image: AttachmentImage; save: (url: string) => void; close: () => void;
}) {
  const original = useFileImage(image.url ? undefined : image.file, 'original');
  const source = image.url ?? original.url;
  if (source) return <ImageEditor dataUrl={source} translate={displayText} language={guiLanguage()}
    mode="direct" save={url => { if (url !== source) save(url); }} close={close} />;
  return <div className={styles.editStatus} role="status">{original.error || uiText('client.composer.loading')}
    {original.error && <button type="button" onClick={original.retry}>{uiText('client.terminal.retry')}</button>}
    <button type="button" onClick={close}>{uiText('client.accounts.cancel')}</button>
  </div>;
}
