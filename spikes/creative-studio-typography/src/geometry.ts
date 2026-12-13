import type { FlowBox, Point, TextRegion, UnitBox } from "./contracts";

const EPSILON = 1e-9;

export type GeometryValidation = { valid: true } | { valid: false; errors: string[] };

function finiteUnit(value: number) {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

export function isValidBox(box: UnitBox): boolean {
  return finiteUnit(box.x) && finiteUnit(box.y) && Number.isFinite(box.width) && Number.isFinite(box.height)
    && box.width > 0 && box.height > 0 && box.x + box.width <= 1 + EPSILON && box.y + box.height <= 1 + EPSILON;
}

function orientation(a: Point, b: Point, c: Point) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function onSegment(a: Point, b: Point, c: Point) {
  return Math.min(a.x, b.x) - EPSILON <= c.x && c.x <= Math.max(a.x, b.x) + EPSILON
    && Math.min(a.y, b.y) - EPSILON <= c.y && c.y <= Math.max(a.y, b.y) + EPSILON;
}

export function segmentsIntersect(a: Point, b: Point, c: Point, d: Point) {
  const abC = orientation(a, b, c);
  const abD = orientation(a, b, d);
  const cdA = orientation(c, d, a);
  const cdB = orientation(c, d, b);
  if (((abC > EPSILON && abD < -EPSILON) || (abC < -EPSILON && abD > EPSILON))
    && ((cdA > EPSILON && cdB < -EPSILON) || (cdA < -EPSILON && cdB > EPSILON))) return true;
  return (Math.abs(abC) <= EPSILON && onSegment(a, b, c)) || (Math.abs(abD) <= EPSILON && onSegment(a, b, d))
    || (Math.abs(cdA) <= EPSILON && onSegment(c, d, a)) || (Math.abs(cdB) <= EPSILON && onSegment(c, d, b));
}

export function isSimplePolygon(points: Point[]): boolean {
  if (points.length < 3 || points.some((p) => !finiteUnit(p.x) || !finiteUnit(p.y))) return false;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i]; const b = points[(i + 1) % points.length];
    if (Math.abs(a.x - b.x) < EPSILON && Math.abs(a.y - b.y) < EPSILON) return false;
    for (let j = i + 1; j < points.length; j += 1) {
      if (Math.abs(i - j) <= 1 || (i === 0 && j === points.length - 1)) continue;
      if (segmentsIntersect(a, b, points[j], points[(j + 1) % points.length])) return false;
    }
  }
  return true;
}

export function pointInPolygon(point: Point, polygon: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]; const b = polygon[j];
    if (Math.abs(orientation(a, b, point)) <= EPSILON && onSegment(a, b, point)) return true;
    if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function boxesOverlap(a: UnitBox, b: UnitBox) {
  return a.x < b.x + b.width - EPSILON && a.x + a.width > b.x + EPSILON
    && a.y < b.y + b.height - EPSILON && a.y + a.height > b.y + EPSILON;
}

function insideBox(inner: UnitBox, outer: UnitBox) {
  return inner.x >= outer.x - EPSILON && inner.y >= outer.y - EPSILON
    && inner.x + inner.width <= outer.x + outer.width + EPSILON && inner.y + inner.height <= outer.y + outer.height + EPSILON;
}

function cross(a: Point, b: Point) { return a.x * b.y - a.y * b.x; }

/** Returns all positions on AB where AB meets CD. Collinear contact returns CD's endpoints projected onto AB. */
function intersectionParameters(a: Point, b: Point, c: Point, d: Point) {
  const r = { x: b.x - a.x, y: b.y - a.y }; const s = { x: d.x - c.x, y: d.y - c.y };
  const denominator = cross(r, s); const q = { x: c.x - a.x, y: c.y - a.y };
  if (Math.abs(denominator) <= EPSILON) {
    if (Math.abs(cross(q, r)) > EPSILON) return [];
    const lengthSquared = r.x * r.x + r.y * r.y;
    if (lengthSquared <= EPSILON) return [];
    return [c, d].map((point) => ((point.x - a.x) * r.x + (point.y - a.y) * r.y) / lengthSquared)
      .filter((value) => value >= -EPSILON && value <= 1 + EPSILON).map((value) => Math.max(0, Math.min(1, value)));
  }
  const t = cross(q, s) / denominator; const u = cross(q, r) / denominator;
  return t >= -EPSILON && t <= 1 + EPSILON && u >= -EPSILON && u <= 1 + EPSILON ? [Math.max(0, Math.min(1, t))] : [];
}

/**
 * Boundary-inclusive rectangle containment. Sampling every interval between all
 * rectangle/polygon boundary contacts catches a concave cut-out that lies across
 * a rectangle edge even when all four rectangle corners are inside the lasso.
 */
export function boxInPolygon(box: UnitBox, polygon: Point[], validated = false) {
  if (!isValidBox(box) || (!validated && !isSimplePolygon(polygon))) return false;
  const corners = [{ x: box.x, y: box.y }, { x: box.x + box.width, y: box.y }, { x: box.x + box.width, y: box.y + box.height }, { x: box.x, y: box.y + box.height }];
  if (!corners.every((corner) => pointInPolygon(corner, polygon))) return false;
  for (let edgeIndex = 0; edgeIndex < corners.length; edgeIndex += 1) {
    const start = corners[edgeIndex]; const end = corners[(edgeIndex + 1) % corners.length];
    const contacts = new Set([0, 1]);
    for (let polygonIndex = 0; polygonIndex < polygon.length; polygonIndex += 1) {
      const values = intersectionParameters(start, end, polygon[polygonIndex], polygon[(polygonIndex + 1) % polygon.length]);
      values.forEach((value) => contacts.add(Math.round(value / EPSILON) * EPSILON));
    }
    const ordered = [...contacts].sort((a, b) => a - b);
    for (let index = 0; index < ordered.length - 1; index += 1) {
      const t = (ordered[index] + ordered[index + 1]) / 2;
      const sample = { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t };
      if (!pointInPolygon(sample, polygon)) return false;
    }
  }
  return true;
}

export function validateTextRegion(region: TextRegion): GeometryValidation {
  const errors: string[] = [];
  const { flowBoxes } = region.geometry;
  if (flowBoxes.length < 1) errors.push("At least one FlowBox is required.");
  if (flowBoxes.length > 4) errors.push("Spike supports no more than four FlowBoxes.");
  const orders = new Set<number>(); const ids = new Set<string>();
  for (const flow of flowBoxes) {
    if (!flow.id || ids.has(flow.id)) errors.push("FlowBox ids must be unique.");
    ids.add(flow.id);
    if (!Number.isInteger(flow.order) || flow.order < 0 || orders.has(flow.order)) errors.push("FlowBox order must be a unique non-negative integer.");
    orders.add(flow.order);
    if (!isValidBox(flow.box)) errors.push(`FlowBox ${flow.id} has invalid dimensions.`);
  }
  for (let i = 0; i < flowBoxes.length; i += 1) for (let j = i + 1; j < flowBoxes.length; j += 1) {
    if (boxesOverlap(flowBoxes[i].box, flowBoxes[j].box)) errors.push(`FlowBoxes ${flowBoxes[i].id} and ${flowBoxes[j].id} overlap.`);
  }
  if (region.geometry.kind === "rect") {
    if (!isValidBox(region.geometry.outline)) errors.push("Rect outline is invalid.");
    for (const flow of flowBoxes) if (!insideBox(flow.box, region.geometry.outline)) errors.push(`FlowBox ${flow.id} is outside its outline.`);
  } else {
    if (!isSimplePolygon(region.geometry.polygon)) errors.push("Lasso polygon must be simple and inside the unit coordinate system.");
    else for (const flow of flowBoxes) if (!boxInPolygon(flow.box, region.geometry.polygon)) errors.push(`FlowBox ${flow.id} is outside its lasso.`);
  }
  return errors.length ? { valid: false, errors } : { valid: true };
}

export function orderedFlowBoxes(flowBoxes: FlowBox[]) { return [...flowBoxes].sort((a, b) => a.order - b.order); }
