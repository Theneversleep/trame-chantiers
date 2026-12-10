import { useEffect, useRef, useState } from 'react';
import { Empty } from './ui';

export function StitchPreview({ pages, title }: { pages: string[]; title: string }) {
  const scaleContainer = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const node = scaleContainer.current;
    if (!node) return;
    const resize = new ResizeObserver(entries => setScale(Math.min(entries[0].contentRect.width / 794, 1)));
    resize.observe(node);
    return () => resize.disconnect();
  }, []);
  return <div className="stitch-pdf-canvas" ref={scaleContainer}>
    {pages.map((markup, index) => <StitchPage key={index} markup={markup} title={title + ' · page ' + (index + 1)} scale={scale} />)}
  </div>;
}
function StitchPage({ markup, title, scale }: { markup: string; title: string; scale: number }) {
  const [height, setHeight] = useState(1123);
  return <div className="stitch-pdf-sheet" style={{ width: 794 * scale, height: height * scale }}>
    <iframe title={title} srcDoc={markup} sandbox="allow-same-origin" scrolling="no" style={{ width: 794, height, transform: 'scale(' + scale + ')' }}
      onLoad={event => {
        const frame = event.currentTarget;
        const doc = frame.contentDocument;
        if (doc) void doc.fonts.ready.then(() => setHeight(Math.max(1123, doc.querySelector('article')?.scrollHeight ?? 0)));
      }} />
  </div>;
}
export function StitchPreviewStatus({ pages, error, title }: { pages?: string[]; error: string; title: string }) {
  if (error) return <div className="notice error" role="alert">{error}</div>;
  if (!pages) return <Empty title="Chargement de l’aperçu Stitch" />;
  return <StitchPreview pages={pages} title={title} />;
}
