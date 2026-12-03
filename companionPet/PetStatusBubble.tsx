import type { CompanionPetPose, CompanionPetTranslate } from './types';
import './petStatusBubble.css';

export const POSE_LABELS = {
  idle: 'companionPet.poseIdle',
  running: 'companionPet.poseRunning',
  waiting: 'companionPet.poseWaiting',
  completed: 'companionPet.poseCompleted',
  error: 'companionPet.poseError',
} as const;

export function PetStatusBubble({ status, t, waiting = 0 }: {
  status: CompanionPetPose; t: CompanionPetTranslate; waiting?: number;
}) {
  const text = waiting ? t('companionPet.pendingCount', { count: waiting }) : t(POSE_LABELS[status]);
  return <span className="companion-pet-status" data-status={status} aria-hidden="true">
    <span className="companion-pet-status-dot" />
    <span>{text}</span>
  </span>;
}
