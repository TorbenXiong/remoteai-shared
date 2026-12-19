import { forwardRef } from 'react';
import { createLucideIcon, type LucideProps } from 'lucide-react';

const SshGlyph = createLucideIcon('Ssh', [
  ['path', { d: 'M15 16.5H3.5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2H16a2 2 0 0 1 2 2v8', key: 'window' }],
  ['path', { d: 'm5 6.5 2.8 2.8L5 12.1M10 12.1h3', key: 'prompt' }],
  ['rect', { x: '15', y: '12', width: '7.5', height: '10', rx: '1.3',
    fill: 'currentColor', fillOpacity: '.45', key: 'server' }],
  ['path', { d: 'M16.9 15.2h3.7M16.9 18.2h3.7', key: 'slots' }],
]);

export const SshIcon = forwardRef<SVGSVGElement, LucideProps>(function SshIcon({ color, style, ...props }, ref) {
  return <SshGlyph ref={ref} aria-hidden strokeWidth={1.4} style={{ color, ...style }} {...props} />;
});
