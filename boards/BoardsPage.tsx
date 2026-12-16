import { Modal, Spin, theme } from 'antd';
import { ArrowLeft, ChevronLeft, ChevronRight, CloudDownload, LockKeyhole, Plus, Presentation,
  RefreshCw, Search, Trash2, X } from 'lucide-react';
import { displayText as t } from '../localization/messages';
import { BrowserBoard } from './BrowserBoard';
import type { BoardLibrary } from './library';
import { useBoards, type BoardsView } from './useBoards';
import './boards.less';

interface Props { library: BoardLibrary; onBack(): void; mobile?: boolean }

function AddBoard({ view, compact }: { view: BoardsView; compact?: boolean }) {
  return <button type="button" className={compact ? 'boards-add' : 'boards-primary'}
    aria-label={t('client.boards.create')} disabled={!view.library.loaded} onClick={view.create}>
    <Plus size={compact ? 22 : 17} />{!compact && t('client.boards.create')}
  </button>;
}

function SearchField({ view }: { view: BoardsView }) {
  return <label className="boards-search">
    <Search size={16} />
    <input type="search" placeholder={t('client.boards.search')} aria-label={t('client.boards.search')}
      value={view.search} onChange={event => view.setSearch(event.currentTarget.value)} />
  </label>;
}

function Header({ view, mobile }: { view: BoardsView; mobile: boolean }) {
  const { library, row, copy } = view;
  const back = t(row ? 'client.boards.back' : 'client.discovery.back');
  return <header className="boards-heading">
    <button type="button" aria-label={back} title={back} onClick={view.back}>
      {row ? <ArrowLeft size={20} /> : <ChevronLeft size={22} />}
    </button>
    {row ? <div className="boards-info">
      <input className="boards-name" type="text" readOnly={!copy}
        aria-label={t('client.boards.titleHint')} placeholder={t('client.boards.titleHint')}
        value={copy?.title ?? row.remote?.title ?? ''} onChange={event => library.rename(event.currentTarget.value)} />
      <span className="boards-status" role="status">{view.status}</span>
    </div> : <h1>{t('client.boards.title')}</h1>}
    {!row && !mobile && <SearchField view={view} />}
    {(library.signedIn || library.storageError) && <button type="button"
      aria-label={t('client.boards.refresh')} title={t('client.boards.refresh')}
      disabled={library.syncing || library.fetching} onClick={() => void view.retry()}>
      <RefreshCw className={library.syncing ? 'spin' : ''} size={18} />
    </button>}
    {row ? <button type="button" className="boards-delete" onClick={view.askDelete}
      aria-label={t('client.boards.delete')} title={t('client.boards.delete')}><Trash2 size={18} /></button>
      : <AddBoard view={view} compact={mobile} />}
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

function BoardList({ view }: { view: BoardsView }) {
  const { library, entries } = view;
  return <>
    <div className="boards-rows" aria-label={t('client.boards.title')}>
      {!library.loaded && !library.storageError && <Spin />}
      {library.loaded && !entries.length && (view.search.trim()
        ? <p>{t('client.boards.noResults')}</p>
        : <div className="boards-welcome">
          <div className="boards-emblem"><Presentation size={36} /></div>
          <strong>{t('client.boards.empty')}</strong>
          <p>{view.privacy}</p>
          <AddBoard view={view} />
        </div>)}
      {entries.map(item => <button type="button" className="boards-row" key={item.id}
        onClick={() => void library.open(item.id)}>
        {item.local ? <Presentation size={20} /> : <CloudDownload size={20} />}
        <span><strong>{item.title}</strong><small>{item.status}</small><time>{item.date}</time></span>
        <ChevronRight size={17} />
      </button>)}
    </div>
    {entries.length > 0 && <footer><LockKeyhole size={14} />{view.privacy}</footer>}
  </>;
}

export function BoardsPage({ library, onBack, mobile = false }: Props) {
  const view = useBoards(library, onBack);
  const { token } = theme.useToken();
  return <section className={mobile ? 'boards-page boards-mobile' : 'boards-page'} hidden={!view.active}
    style={{ fontSize: mobile ? undefined : token.fontSize }} aria-label={t('client.boards.title')}>
    <Header view={view} mobile={mobile} />
    {mobile && !view.row && <SearchField view={view} />}
    <Notice view={view} />
    {!view.row && <BoardList view={view} />}
    {view.row && !view.copy && <div className="boards-placeholder">
      {library.fetching ? <Spin /> : <CloudDownload size={40} />}
    </div>}
    {view.copy && <BrowserBoard key={view.editorKey} view={view} />}
    <Modal open={view.deleting} title={t('client.boards.delete')} width={380} centered
      onCancel={view.cancel} onOk={view.remove} cancelText={t('client.boards.cancel')}
      okText={t('client.boards.delete')} okButtonProps={{ danger: true }}>
      {view.deleteMessage}
    </Modal>
  </section>;
}
