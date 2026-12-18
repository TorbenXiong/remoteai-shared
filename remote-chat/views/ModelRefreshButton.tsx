import { useModelRefresh } from '../client/useModelRefresh';
import { Button, Tooltip } from 'antd';
import { RefreshCw } from 'lucide-react';
import { t } from '../../localization/browserClient';
import './modelRefreshButton.css';

export function ModelRefreshButton({ ready, refreshModels, compact = false }: {
  ready: boolean; refreshModels: () => Promise<void>; compact?: boolean;
}) {
  const { refresh, refreshing } = useModelRefresh(ready ? refreshModels : undefined);
  const label = t(refreshing ? "client.mobile.refreshingModels" : "client.mobile.refreshModels");
  return <Tooltip title={label} styles={{ root: { maxWidth: 400 } }}>
    {compact ? <Button type="text" size="small" className="model-refresh-button-compact"
      icon={<RefreshCw size={14} aria-hidden="true" />} disabled={!ready}
      aria-label={label} aria-busy={refreshing} onClick={() => { void refresh(); }} />
      : <button type="button" className="model-refresh-button" disabled={!ready}
      aria-label={label} aria-busy={refreshing} onClick={() => { void refresh(); }}>
      <RefreshCw size={18} aria-hidden="true" />
    </button>}
  </Tooltip>;
}
