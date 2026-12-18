import { Spin, theme } from 'antd';
import { CloudDownload, RefreshCw, Trash2, X } from 'lucide-react';
import { FileSidebarButton } from '../library/FileSidebarButton';
import { useFileSidebar, type FileSidebar } from '../library/useFileSidebar';
import { LibrarySidebar, LibraryWelcome } from '../library/LibrarySidebar';
import { LibraryDialog } from '../library/LibraryDialog';
import { displayText as t } from '../localization/messages';
import { BrowserBoard } from './BrowserBoard';
import type { BoardLibrary } from './library';
import { useBoards, type BoardsView } from './useBoards';
import './boards.less';

interface Props { library: BoardLibrary; onBack(): void; mobile?: boolean }

function EditorHeader({ view, mobile, sidebar }: { view: BoardsView; mobile: boolean; sidebar?: FileSidebar }) {
  const { library, row, copy } = view;
  return <header className="board-toolbar notes-heading">
    <FileSidebarButton sidebar={sidebar} backLabel={t('client.boards.back')} onBack={view.back} />
    <div className="boards-info">
      <input className="boards-name" type="text" readOnly={!copy}
        aria-label={t('client.boards.titleHint')} placeholder={t('client.boards.titleHint')}
        value={copy?.title ?? row?.remote?.title ?? ''} onChange={event => library.rename(event.currentTarget.value)} />
      <span className="boards-status" role="status">{view.status}</span>
    </div>
    {mobile && view.list.refresh && <button type="button" aria-label={view.list.refresh.label}
      disabled={view.list.refresh.busy} onClick={view.list.refresh.run}>
      <RefreshCw className={library.syncing ? 'spin' : ''} size={18} />
    </button>}
    <button type="button" className="notes-delete" onClick={view.askDelete}
      aria-label={t('client.boards.delete')} title={t('client.boards.delete')}><Trash2 size={18} /></button>
  </header>;
}

function Notice({ view }: { view: BoardsView }) {
  const { library, notice, newer } = view;
  return <>
    {!!notice && <div className="boards-notice" role="status">
      <span>{notice}</span>
      {view.canRetry && <button type="button" onClick={() => void view.retry()}>{t('client.boards.retry')}</button>}
      {view.dismissible && <button type="button" aria-label={t('client.boards.dismiss')}
        onClick={() => library.notify()}><X size={16} /></button>}
    </div>}
    {newer && !library.fetching && <div className="boards-notice">
      <span>{newer}</span>
      <button type="button" onClick={() => void library.latest()}>{t('client.boards.latest')}</button>
    </div>}
  </>;
}

export function BoardsPage({ library, onBack, mobile = false }: Props) {
  const view = useBoards(library, onBack);
  const sidebar = useFileSidebar(mobile, view.list.selected, view.back);
  const { token } = theme.useToken();
  const className = 'library-page boards-page' + (mobile ? ' notes-mobile boards-mobile' : '');
  return <section className={className} hidden={!view.active}
    style={{ fontSize: mobile ? undefined : token.fontSize }} aria-label={view.list.title}>
    {(!mobile || !view.row) && <LibrarySidebar view={view.list} mobile={mobile} sidebar={sidebar}>
      {!view.row && <Notice view={view} />}
    </LibrarySidebar>}
    {(!mobile || view.row) && <div className="notes-workspace">
      {!view.row && <LibraryWelcome view={view.list} />}
      {view.row && <>
        <EditorHeader view={view} mobile={mobile} sidebar={sidebar} />
        <Notice view={view} />
        {view.copy ? <BrowserBoard key={view.editorKey} view={view} /> : <div className="boards-placeholder">
          {library.fetching ? <Spin /> : <CloudDownload size={40} />}
        </div>}
      </>}
    </div>}
    {view.dialog && <LibraryDialog dialog={view.dialog} mobile={mobile} />}
  </section>;
}
