export type PanelRect = { x: number; y: number; width: number; height: number };
export const panelEdges = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const;
export type PanelEdge = typeof panelEdges[number];

export function boundPanel(rect: PanelRect, viewport: { width: number; height: number }): PanelRect {
  const width = Math.min(viewport.width, Math.max(200, rect.width));
  const height = Math.min(viewport.height, Math.max(160, rect.height));
  return {
    width, height,
    x: Math.max(0, Math.min(rect.x, viewport.width - width)),
    y: Math.max(0, Math.min(rect.y, viewport.height - height)),
  };
}

export function resizePanel(rect: PanelRect, edge: PanelEdge, dx: number, dy: number, viewport: { width: number; height: number }): PanelRect {
  const right = rect.x + rect.width;
  const bottom = rect.y + rect.height;
  const minWidth = Math.min(200, viewport.width);
  const minHeight = Math.min(160, viewport.height);
  const x = edge.includes('w') ? Math.max(0, Math.min(right - minWidth, rect.x + dx)) : rect.x;
  const y = edge.includes('n') ? Math.max(0, Math.min(bottom - minHeight, rect.y + dy)) : rect.y;
  return {
    x, y,
    width: edge.includes('e') ? Math.min(viewport.width - x, Math.max(minWidth, rect.width + dx)) : right - x,
    height: edge.includes('s') ? Math.min(viewport.height - y, Math.max(minHeight, rect.height + dy)) : bottom - y,
  };
}
