import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { boundPanel, panelEdges, resizePanel, type PanelEdge, type PanelRect } from '../../lib/creative-studio/panel-layout';
import styles from '../../pages/admin/creative-studio/studio.module.css';

type Layout = PanelRect & { floating: boolean; closed: boolean };
const defaults: Layout = { x: 30, y: 100, width: 260, height: 500, floating: false, closed: false };
const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });

export function WorkspacePanel({ id, title, children, reset, visible, onVisibility, dock }: {
  id: string; title: string; children: ReactNode; reset: number; visible: boolean;
  onVisibility: (visible: boolean) => void; dock: string;
}) {
  const key = `creative-studio-panel-${id}`;
  const visibility = useRef(onVisibility);
  const panel = useRef<HTMLElement>(null);
  const gesture = useRef<{ id: number; edge?: PanelEdge; x: number; y: number; original: Layout; start: Layout; next: Layout } | null>(null);
  const [layout, setLayout] = useState(defaults);
  useEffect(() => { visibility.current = onVisibility; }, [onVisibility]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (saved && ['x', 'y', 'width', 'height'].every(k => Number.isFinite(saved[k]))) {
        setLayout(saved);
        visibility.current(!saved.closed);
      }
    } catch {}
  }, [key]);
  useEffect(() => {
    if (reset) {
      gesture.current = null;
      setLayout(defaults);
      localStorage.removeItem(key);
    }
  }, [reset, key]);
  const [screen, setScreen] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const sync = () => { gesture.current = null; setScreen(viewport()); };
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);
  const floating = layout.floating && screen.width > 900;
  const rect = floating ? boundPanel(layout, screen) : layout;

  function persist(value: Layout) {
    setLayout(value);
    localStorage.setItem(key, JSON.stringify(value));
  }

  function start(event: PointerEvent, edge?: PanelEdge) {
    if (event.button !== 0 || screen.width <= 900 || gesture.current || !panel.current) return;
    event.preventDefault();
    event.stopPropagation();
    const box = panel.current.getBoundingClientRect();
    const start = { ...boundPanel({ x: box.left, y: box.top, width: box.width, height: box.height }, screen), floating: true, closed: false };
    gesture.current = { id: event.pointerId, edge, x: event.clientX, y: event.clientY, original: layout, start, next: start };
    panel.current.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent) {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!dx && !dy && current.next === current.start) return;
    const next = current.edge
      ? resizePanel(current.start, current.edge, dx, dy, screen)
      : boundPanel({ ...current.start, x: current.start.x + dx, y: current.start.y + dy }, screen);
    current.next = { ...current.start, ...next };
    setLayout(current.next);
  }

  function finish(event: PointerEvent, cancelled = false) {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    gesture.current = null;
    if (cancelled) setLayout(current.original);
    else if (current.next !== current.start) persist(current.next);
  }

  return <aside ref={panel} data-panel-id={id} data-closed={!visible} data-floating={floating}
    className={`${id === 'layers' ? styles.layerPanel : styles.propertyPanel} ${styles.workspacePanel}`}
    style={floating ? { position: 'fixed', left: rect.x, top: rect.y, width: rect.width, height: rect.height, zIndex: 40 } : undefined}
    onPointerMove={move} onPointerUp={event => finish(event)} onPointerCancel={event => finish(event, true)}
    onLostPointerCapture={event => finish(event, true)}>
    <header className={styles.panelTitle} onPointerDown={event => {
      if (!(event.target as HTMLElement).closest('button')) start(event);
    }}>
      <strong>{title}</strong>
      {floating && <button title={dock} onClick={() => persist({ ...layout, floating: false, closed: false })}>↩</button>}
      <button aria-label={`${title} ×`} onClick={() => { onVisibility(false); persist({ ...layout, closed: true }); }}>×</button>
    </header>
    <div className={styles.panelBody}>{children}</div>
    {floating && panelEdges.map(edge => <span key={edge} data-resize-edge={edge}
      className={styles.panelGrip} aria-hidden="true" onPointerDown={event => start(event, edge)} />)}
  </aside>;
}
