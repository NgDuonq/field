export type FluxMode = 'rotate' | 'field' | 'area' | 'entry' | 'zones';
export type LoopShape = 'square' | 'circle';

export interface FluxSettings {
  angle: number; // degrees of mechanical rotation
  field: number; // mT
  outerField: number; // signed mT
  size: number; // cm, side or diameter
  turns: number;
  insertion: number; // 0–100% of the width past the boundary
  innerRatio: number; // inner radius / outer radius, as a percentage
  normal: 1 | -1;
  shape: LoopShape;
}

export const defaultFlux: FluxSettings = {
  angle: 35, field: 40, outerField: -40, size: 16, turns: 6,
  insertion: 50, innerRatio: 70, normal: 1, shape: 'square',
};

export const isSplitField = (mode: FluxMode) => mode === 'entry' || mode === 'zones';

export function immersedFraction(shape: LoopShape, insertion: number) {
  const fraction = Math.min(1, Math.max(0, insertion / 100));
  if (shape === 'square') return fraction;
  const u = 2 * fraction - 1;
  // Area of a circular segment cut by a straight field boundary.
  return .5 + (Math.asin(u) + u * Math.sqrt(1 - u * u)) / Math.PI;
}

export function fluxReading(mode: FluxMode, p: FluxSettings) {
  const shape = mode === 'zones' ? 'circle' : p.shape;
  const size = p.size / 100;
  const area = size ** 2 * (shape === 'circle' ? Math.PI / 4 : 1);
  const rawCosine = Math.cos((isSplitField(mode) ? 0 : p.angle) * Math.PI / 180);
  const cosine = Math.abs(rawCosine) < 1e-12 ? 0 : p.normal * rawCosine;
  const incidence = Math.acos(cosine) * 180 / Math.PI;
  const activeArea = mode === 'entry' ? area * immersedFraction(shape, p.insertion) : area;
  const inner = mode === 'zones' ? area * (p.innerRatio / 100) ** 2 : activeArea;
  const outer = mode === 'zones' ? area - inner : 0;
  const innerFlux = p.field / 1000 * inner * cosine;
  const outerFlux = p.outerField / 1000 * outer * cosine;
  const single = innerFlux + outerFlux;
  return {shape, area, activeArea, projectedArea: activeArea * Math.abs(cosine), incidence, single,
    linked: single * p.turns, innerFlux, outerFlux};
}
