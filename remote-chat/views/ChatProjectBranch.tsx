import { Check, ChevronDown, GitBranch } from 'lucide-react';
import { AdaptiveSheet } from '../../layout/AdaptiveSheet';
import { displayError, t } from '../../localization/browserClient';
import { useProjectBranch, type ProjectBranchProps } from '../client/useProjectBranch';
import './projectBranch.less';

export function ChatProjectBranch(props: ProjectBranchProps) {
  const picker = useProjectBranch(props);
  if (!picker.status && !picker.open) return null;
  const title = t('client.git.switchBranch');
  const current = picker.status?.branch ?? t('client.git.detachedHead');
  return <>
    {picker.status && <button type="button" className="chat-project-trigger chat-project-branch" title={current}
      aria-label={`${title} · ${current}`} aria-haspopup="dialog" aria-expanded={picker.open}
      disabled={picker.disabled} onClick={picker.show}>
      <GitBranch size={16} /><span>{current}</span><ChevronDown size={14} />
    </button>}
    {picker.open && <AdaptiveSheet open title={title} className="chat-project-branch-sheet" onClose={picker.close}>
      {picker.status?.branches.map(item => {
        const selected = item.name === picker.status?.branch;
        return <button key={item.name} type="button" className="chat-project-option"
          disabled={picker.disabled || selected || item.occupied} aria-pressed={selected} title={item.name}
          onClick={() => void picker.choose(item.name)}>
          <GitBranch size={18} />
          <span><strong>{item.name}</strong>{item.occupied && <small>{t('client.git.usedByAnotherWorktree')}</small>}</span>
          {selected && <Check size={18} />}
        </button>;
      })}
      {picker.status && !picker.status.branches.length && <p>{t('client.workspaceActions.noBranchesYet')}</p>}
      {picker.error && <p role="alert" className="chat-error">{displayError(picker.error)}</p>}
    </AdaptiveSheet>}
  </>;
}
