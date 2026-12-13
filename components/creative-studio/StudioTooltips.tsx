import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/** One viewport overlay for authored descriptions and native title hints. */
export function StudioTooltips() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  useEffect(() => {
    let target: HTMLElement | null = null;
    let savedTitle: string | null = null;
    let frame = 0;
    function clear() {
      if (target && savedTitle !== null) target.setAttribute('title', savedTitle);
      target?.removeAttribute('aria-describedby');
      target = null;
      savedTitle = null;
      setTip(null);
      cancelAnimationFrame(frame);
    }
    function position() {
      if (!target || !target.isConnected || !target.getClientRects().length || target.closest('details:not([open]) nav')) { clear(); return; }
      const box = target.getBoundingClientRect();
      const width = Math.min(300, innerWidth - 16);
      const overlay = document.getElementById('studio-tooltip');
      const height = overlay?.offsetHeight ?? 100;
      const x = box.right + 10 + width <= innerWidth ? box.right + 10 : box.left - width - 10 >= 8 ? box.left - width - 10 : Math.max(8, innerWidth - width - 8);
      const y = Math.max(8, Math.min(box.top, innerHeight - height - 8));
      const text = target.dataset.tooltip || savedTitle || '';
      setTip(previous => previous?.text === text && previous.x === x && previous.y === y ? previous : { text, x, y });
      frame = requestAnimationFrame(position);
    }
    function show(event: Event) {
      const node = (event.target as HTMLElement).closest<HTMLElement>('[data-tooltip],[title]');
      if (!node?.closest('[data-theme]') || target === node) return;
      clear();
      target = node;
      savedTitle = node.getAttribute('title');
      node.removeAttribute('title');
      node.setAttribute('aria-describedby', 'studio-tooltip');
      position();
    }
    function leave(event: Event) {
      const next = (event as FocusEvent).relatedTarget;
      if (target && next instanceof Node && target.contains(next)) return;
      clear();
    }
    document.addEventListener('pointerover', show);
    document.addEventListener('focusin', show);
    document.addEventListener('pointerout', leave);
    document.addEventListener('focusout', leave);
    document.addEventListener('keydown', clear);
    document.addEventListener('pointerdown', clear);
    return () => {
      clear();
      document.removeEventListener('pointerover', show);
      document.removeEventListener('focusin', show);
      document.removeEventListener('pointerout', leave);
      document.removeEventListener('focusout', leave);
      document.removeEventListener('keydown', clear);
      document.removeEventListener('pointerdown', clear);
    };
  }, []);
  return tip && createPortal(<div id="studio-tooltip" role="tooltip" style={{
    position: 'fixed', left: tip.x, top: tip.y, width: 'min(300px, calc(100vw - 16px))',
    maxHeight: 'calc(100vh - 16px)', overflow: 'auto', zIndex: 2147483647,
    pointerEvents: 'none', boxSizing: 'border-box', padding: 10, borderRadius: 6,
    border: '1px solid #aaa', background: '#353535', color: '#fff', font: '13px/1.5 Arial',
  }}>{tip.text}</div>, document.body);
}
