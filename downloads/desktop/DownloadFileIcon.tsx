import { File, FileArchive, FileCode2, FileImage, FileText, Network, Package } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { downloadBackend } from '../backend';
import { downloadIconUrl } from '../fileIcon';
import type { DownloadTask } from '../types';
import { isDownloadReady } from './downloadPresentation';

function fileAppearance(name: string) {
  const extension = name.split('.').at(-1)?.toLowerCase() ?? '';
  if (extension === 'rmind' || extension === 'xmind') return { Icon: Network, tone: 'document' };
  if (['zip', '7z', 'rar', 'gz', 'tar', 'bz2'].includes(extension)) return { Icon: FileArchive, tone: 'archive' };
  if (['msi', 'exe', 'dmg', 'pkg', 'deb', 'rpm', 'apk'].includes(extension)) return { Icon: Package, tone: 'package' };
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'avif'].includes(extension)) {
    return { Icon: FileImage, tone: 'image' };
  }
  if (['ts', 'tsx', 'js', 'json', 'rs', 'go', 'patch', 'diff'].includes(extension)) {
    return { Icon: FileCode2, tone: 'document' };
  }
  if (['md', 'txt', 'pdf', 'doc', 'docx', 'csv'].includes(extension)) return { Icon: FileText, tone: 'document' };
  return { Icon: File, tone: 'generic' };
}

export function DownloadFileIcon({ task }: { task: DownloadTask }) {
  const { Icon, tone } = fileAppearance(task.name);
  const ref = useRef<HTMLSpanElement>(null);
  const [local, setLocal] = useState<string>();
  const [brokenSource, setBrokenSource] = useState<string>();
  const source = downloadIconUrl(task.icon);
  const fromSource = source && source !== brokenSource ? source : undefined;
  const read = !fromSource && Icon !== Network && !task.sync && isDownloadReady(task)
    ? downloadBackend()?.icon : undefined;
  useEffect(() => {
    setLocal(undefined);
    const element = ref.current;
    if (!read || !element) return;
    let active = true;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      void read(task.id).then(value => { if (active) setLocal(downloadIconUrl(value)); },
        () => { /* A removed file or an older host can have no artwork. */ });
    });
    observer.observe(element);
    return () => { active = false; observer.disconnect(); };
  }, [read, task.id, task.revision]);
  const icon = fromSource ?? local;
  return <span ref={ref} className={`dw-file-icon dw-file-icon-${tone}`} aria-hidden>
    {icon ? <img src={icon} alt="" onError={() => fromSource ? setBrokenSource(fromSource) : setLocal(undefined)} />
      : <Icon size={29} strokeWidth={1.8} />}
  </span>;
}
