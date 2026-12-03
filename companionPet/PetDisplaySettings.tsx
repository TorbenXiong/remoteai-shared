import { lazy, Suspense, useId, useState, type ReactNode } from 'react';
import { Button, Radio } from 'antd';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { PET_SIZES, setCompanionPetSize, useCompanionPetSize } from './preferences';
import type { CompanionPetTranslate } from './types';

const PetPosePreview = lazy(() => import('./PetPosePreview'));
const sizeOptions = PET_SIZES.map(value => ({ value, label: `${value}%` }));

export function PetDisplaySettings({ t, appearance, actions, children }: {
  t: CompanionPetTranslate; appearance: ReactNode; actions: ReactNode; children: ReactNode;
}) {
  const size = useCompanionPetSize();
  const [expanded, setExpanded] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const sizeLabel = useId();
  const previewId = useId();
  return <div className="companion-pet-display-settings">
    <div className="companion-pet-settings-row">
      {appearance}
      <div className="companion-pet-size-row" role="radiogroup" aria-labelledby={sizeLabel}>
        <span id={sizeLabel}>{t('companionPet.size')}</span>
        <Radio.Group optionType="button" options={sizeOptions}
          value={size} onChange={event => setSaveError(!setCompanionPetSize(event.target.value))} />
      </div>
    </div>
    <div className="companion-pet-actions">
      <Button type="default" className="companion-pet-preview-toggle" aria-expanded={expanded}
        aria-controls={expanded ? previewId : undefined} onClick={() => setExpanded(value => !value)}>
        {t('companionPet.preview')}
        {expanded ? <ChevronUp aria-hidden size="1em" /> : <ChevronDown aria-hidden size="1em" />}
      </Button>
      {actions}
    </div>
    {expanded && <div id={previewId}>
      <Suspense fallback={<span role="status">{t('companionPet.loading')}</span>}>
        <PetPosePreview size={size} t={t} />
      </Suspense>
    </div>}
    {children}
    {saveError && <p role="alert">{t('companionPet.storageError')}</p>}
  </div>;
}
