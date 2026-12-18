import { useEffect, useRef, useState } from 'react';
import { FileDown, Network, X } from 'lucide-react';
import type { FileSidebar } from '../library/useFileSidebar';
import { LibrarySidebar } from '../library/LibrarySidebar';
import { displayText as t } from '../localization/messages';
import type { MapController } from './controller';
import type { MapLibrary } from './library';
import type { MapListView } from './useMapList';
import { useMapCover } from './useMapCover';
import './sidebar.less';

function MapCover({ library, file }: { library: MapLibrary; file: MapController }) {
  const element = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const target = element.current!;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      root: target.closest('.notes-rows'), rootMargin: '100px',
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  const url = useMapCover(library, file, visible);
  const Icon = file.file.stored ? Network : FileDown;
  return <span ref={element} className="map-cover" aria-hidden="true">
    {url ? <img alt="" src={url} /> : <Icon size={19} />}
  </span>;
}

export function MapSidebar({ view, mobile, sidebar }: { view: MapListView; mobile: boolean; sidebar?: FileSidebar }) {
  const { library, list } = view;
  const selected = list.selected;
  const last = library.lastFile;
  useEffect(() => {
    if (!last || !list.active) return;
    const row = document.querySelector<HTMLElement>('.mind-map-library [data-file="' + last + '"]');
    row?.scrollIntoView({ block: 'nearest' });
  }, [last, selected, list.active]);
  return <LibrarySidebar view={list} mobile={mobile} sidebar={sidebar}
    preview={id => <MapCover library={library} file={view.records.get(id)!} />}>
    {view.notice && <div className="notes-notice map-notice" role="status">
      <span>{view.notice}</span>
      <button type="button" onClick={view.dismiss} aria-label={t('client.notes.dismiss')}><X size={16} /></button>
    </div>}
  </LibrarySidebar>;
}
