import { useContext, useState } from 'react';
import { Dropdown } from 'antd';
import { ChevronDown, ExternalLink, Globe } from 'lucide-react';
import { BrowserNavigationContext } from '../../browser/BrowserNavigationProvider';
import { filePreviewKind } from '../../file-preview/kinds';
import { isMapDownload } from '../../mind-map/exportDownloads';
import { downloadPreviewResource } from '../previewResource';
import type { DownloadItemProps } from './DownloadTaskItem';
import { canPreviewWorkspaceDownload } from './previewable';

export function DownloadOpenButton({ busy, task, run, text, externalOpenLabel }: DownloadItemProps) {
  const browser = useContext(BrowserNavigationContext);
  const [expanded, setExpanded] = useState(false);
  const disabled = busy || task.status === 'saving';
  const open = () => run(task, 'open');
  const label = text('client.portForwarding.open');
  if (!browser || !canPreviewWorkspaceDownload(task)) {
    return <button type="button" className="dw-button dw-open" onClick={open} disabled={disabled}
      title={isMapDownload(task) ? text('client.mindMap.importMapHint') : undefined}>
      <ExternalLink size={17} />{label}
    </button>;
  }

  const preview = () => browser.openResource(downloadPreviewResource(task));
  const previewLabel = text('client.filePreview.openInBuiltInBrowser');
  const items = [
    { key: 'preview', label: previewLabel, icon: <Globe size={16} />, onClick: preview },
    { key: 'external', label: externalOpenLabel ?? text('client.workspaceActions.openInBrowser'),
      icon: <ExternalLink size={16} />, onClick: open },
  ];
  const pdf = filePreviewKind(task.name) === 'pdf';
  const menuLabel = pdf ? text('client.composer.openWith') : label;
  const menu = <Dropdown disabled={disabled} trigger={['click']} placement="bottomRight" menu={{ items }}
    overlayClassName="dw-task-menu" onOpenChange={setExpanded}>
    <button type="button" className="dw-button dw-open" aria-haspopup="menu" aria-expanded={expanded}
      aria-label={menuLabel} disabled={disabled} title={pdf ? menuLabel : undefined}>
      {!pdf && label}<ChevronDown size={16} aria-hidden />
    </button>
  </Dropdown>;
  if (!pdf) return menu;
  return <span className="dw-open-pdf">
    <button type="button" className="dw-button dw-open" disabled={disabled} title={previewLabel} onClick={preview}>
      <Globe size={16} aria-hidden />{label}
    </button>{menu}
  </span>;
}
