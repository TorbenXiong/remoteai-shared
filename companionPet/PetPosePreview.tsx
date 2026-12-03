import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { Select, Switch, theme } from 'antd';
import { PetPortrait } from './PetPortrait';
import { PetStatusBubble, POSE_LABELS } from './PetStatusBubble';
import type { CompanionPetSize } from './preferences';
import type { CompanionPetPose, CompanionPetTranslate } from './types';

const POSES = ['idle', 'running', 'waiting', 'completed', 'error'] as const;
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const PREVIEW_INTERVAL_MS = 2400;

function usePreviewPlayback() {
  const [pose, setPose] = useState<CompanionPetPose>('idle');
  const [automatic, setAutomatic] = useState(() => !window.matchMedia(REDUCED_MOTION).matches);
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION);
    const changed = () => { if (query.matches) setAutomatic(false); };
    query.addEventListener('change', changed);
    return () => query.removeEventListener('change', changed);
  }, []);
  useEffect(() => {
    if (!automatic || !viewport.current) return;
    let timer: number | undefined;
    let onScreen = false;
    const sync = () => {
      window.clearInterval(timer);
      if (onScreen && !document.hidden) {
        timer = window.setInterval(() => setPose(current => POSES[(POSES.indexOf(current) + 1) % POSES.length]),
          PREVIEW_INTERVAL_MS);
      }
    };
    const observer = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync(); });
    observer.observe(viewport.current);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      window.clearInterval(timer);
    };
  }, [automatic]);
  const selectPose = (next: CompanionPetPose) => { setAutomatic(false); setPose(next); };
  return { viewport, pose, automatic, setAutomatic, selectPose };
}

export default function PetPosePreview({ size, t }: { size: CompanionPetSize; t: CompanionPetTranslate }) {
  const { viewport, pose, automatic, setAutomatic, selectPose } = usePreviewPlayback();
  const { token } = theme.useToken();
  const selectId = useId();
  const switchId = useId();
  const style = {
    '--pet-preview-width': `${size * 0.6}px`,
    '--pet-ink': token.colorText,
    '--pet-surface': token.colorBgElevated,
    '--pet-outline': token.colorBorderSecondary,
    background: token.colorFillQuaternary,
    borderColor: token.colorBorderSecondary,
    borderRadius: token.borderRadiusLG,
  } as CSSProperties;
  return <div className="companion-pet-preview" data-status={pose} style={style} ref={viewport}>
    <div className="companion-pet-preview-figure">
      <PetStatusBubble status={pose} t={t} />
      <div className="companion-pet-preview-portrait"><PetPortrait status={pose} /></div>
    </div>
    <div className="companion-pet-preview-controls">
      <label htmlFor={selectId}>{t('companionPet.previewState')}</label>
      <Select<CompanionPetPose> id={selectId} aria-label={t('companionPet.previewState')} value={pose}
        onSelect={selectPose} options={POSES.map(value => ({ value, label: t(POSE_LABELS[value]) }))} />
      <div className="companion-pet-preview-playback">
        <Switch id={switchId} size="small" checked={automatic} onChange={setAutomatic} />
        <label htmlFor={switchId}>{t('companionPet.autoPreview')}</label>
      </div>
    </div>
  </div>;
}
