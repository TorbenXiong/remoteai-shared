import { useEffect, useState } from 'react';
import { uiText } from '../localization/uiText';
import { ImageAttachmentCard, type AttachmentImage } from './ImageAttachmentCard';
import styles from './ImageAttachments.module.less';

type ImageAction = 'preview' | 'edit';

export function ImageAttachments({ images, disabled, active = true, onRemove, onEdit }: {
  images: AttachmentImage[]; disabled: boolean; active?: boolean; onRemove: (id: string) => void;
  onEdit?: (id: string, url: string) => void;
}) {
  const [selection, setSelection] = useState<{ id: string; action: ImageAction } | null>(null);
  const selected = images.find(image => image.id === selection?.id);
  useEffect(() => {
    if (!active || !selected || (disabled && selection?.action === 'edit')) setSelection(null);
  }, [active, disabled, selected, selection?.action]);
  if (!images.length) return null;
  const available = images.filter(image => image.url || image.file);
  const index = available.findIndex(image => image.id === selected?.id);
  const preview = (offset: number) => setSelection({ id: available[index + offset].id, action: 'preview' });
  const navigation = {
    previous: index > 0 ? () => preview(-1) : undefined,
    next: index >= 0 && index < available.length - 1 ? () => preview(1) : undefined,
  };
  return <div className={styles.attachments} aria-label={uiText('client.conversation.imageAttachments')}>
    {images.map((image, index) => <ImageAttachmentCard key={image.id} image={image} number={index + 1}
      disabled={disabled} onRemove={() => onRemove(image.id)} onEdit={onEdit}
      action={active && image.id === selection?.id ? selection.action : undefined} navigation={navigation}
      select={action => setSelection(action ? { id: image.id, action } : null)} />)}
  </div>;
}
