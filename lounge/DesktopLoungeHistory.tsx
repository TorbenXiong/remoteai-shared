import { Drawer, Input } from 'antd';
import { Search, X } from 'lucide-react';
import { displayText as t } from '../localization/messages';
import type { LoungeHistoryProps } from './LoungeHistory';
import { useHistoryTimeline } from './useHistoryTimeline';
import { DesktopLoungeHistoryList } from './DesktopLoungeHistoryList';
import { useLoungeHistoryActions } from './useLoungeHistoryActions';
import { HistoryTitleActions, HistorySelectionActions, HistoryRemovalConfirmation } from './LoungeHistoryActions';
import './desktopHistory.css';

export function DesktopLoungeHistory(props: LoungeHistoryProps) {
  const { controller, open, close, navigationError } = props;
  const history = useHistoryTimeline(controller, !open);
  const actions = useLoungeHistoryActions(controller, open);
  return <Drawer open={open && props.active !== false}
    title={<div className="lounge-history-title"><span>{t('client.lounge.history')}</span>
    <HistoryTitleActions actions={actions} /></div>} width="min(720px, 100vw)" onClose={close}
    className="lounge-history lounge-desktop-history" closeIcon={<X size="1em" />} closable={{ placement: 'end' }}
    styles={{ body: { padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' } }}>
    <div className="lounge-history-search">
      <Input value={history.query} onChange={event => history.setQuery(event.target.value)} allowClear
        prefix={<Search size="1em" aria-hidden />}
        aria-label={t('client.lounge.searchHistory')} placeholder={t('client.lounge.searchHistory')} />
      {navigationError && <p role="status">{t(navigationError)}</p>}
    </div>
    <HistorySelectionActions actions={actions} />
    {open && <DesktopLoungeHistoryList key={history.key} history={history} props={props} actions={actions} />}
    <HistoryRemovalConfirmation actions={actions} />
  </Drawer>;
}
