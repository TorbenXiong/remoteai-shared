import { useMemo } from 'react';
import { theme } from 'antd';
import { X } from 'lucide-react';
import { LibraryDialog } from '../library/LibraryDialog';
import { useOpenLibraryFile } from '../library/useOpenLibraryFile';
import { useFileSidebar } from '../library/useFileSidebar';
import { LibrarySidebar, LibraryWelcome } from '../library/LibrarySidebar';
import { displayText as t } from '../localization/messages';
import { BrowserEditor } from './BrowserEditor';
import { openBrowserWorkbook } from './browserFiles';
import type { WorkbookLibrary } from './library';
import { localBrowserWorkbooks } from './useBrowserWorkbooks';
import { useWorkbooks, type WorkbookView } from './useWorkbooks';
import './workbooks.less';

type Props = {
  mobile?: boolean;
  onBack(): void;
} & ({ library: WorkbookLibrary; scope?: never; owner?: never }
  | { library?: never; scope: string; owner: string });

export function WorkbooksPage({ library: provided, scope, owner, mobile = false, onBack }: Props) {
  const library = useMemo(() => provided ?? localBrowserWorkbooks(scope, owner), [provided, scope, owner]);
  const view = useWorkbooks(library, onBack);
  useOpenLibraryFile(view.list, file => openBrowserWorkbook(library, file));
  // Start the local editor while the list is open so the first selection also works after disconnecting.
  const preload = view.active && library.loaded && !library.issue;
  const sidebar = useFileSidebar(mobile, view.list.selected, view.back);
  const { token } = theme.useToken();
  const className = 'library-page workbook-page' + (mobile ? ' notes-mobile workbook-phone' : '');
  return <section className={className} hidden={!view.active}
    aria-busy={library.locked}
    style={{ fontSize: mobile ? undefined : token.fontSize }} aria-label={t('client.workbooks.title')}>
    {(!mobile || !view.current) && <LibrarySidebar view={view.list} mobile={mobile} sidebar={sidebar}>
      {!view.current && <Notice view={view} />}
    </LibrarySidebar>}
    <div className="notes-workspace workbook-space" hidden={mobile && !view.current}>
      {view.current && <Notice view={view} />}
      {(preload || view.current || library.attached) &&
        <BrowserEditor view={view} mobile={mobile} sidebar={sidebar} />}
      {!mobile && !view.current && <LibraryWelcome view={view.list} />}
    </div>
    {view.dialog && <LibraryDialog dialog={view.dialog} mobile={mobile} />}
  </section>;
}

function Notice({ view }: { view: WorkbookView }) {
  if (!view.message) return null;
  const { library } = view;
  const close = t(library.fetching ? 'client.workbooks.cancel' : 'client.workbooks.dismiss');
  return <div role="status" className="notes-notice notes-download workbook-notice">
    <span>{view.message}</span>
    {view.action && <button type="button" onClick={view.action}>{view.label}</button>}
    <button type="button" aria-label={close} onClick={view.dismiss}><X size={16} /></button>
  </div>;
}
