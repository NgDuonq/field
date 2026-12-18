export const farGap = .205;
export const nearGap = .055;

export interface MagnetSample {
  gap: number;
  time: number;
}

export function sampleMagnetDrag(previous: MagnetSample, desiredGap: number, time: number) {
  const gap = Math.min(farGap, Math.max(nearGap, desiredGap));
  const elapsed = Math.max(.012, (time - previous.time) / 1000);
  return {gap, time, velocity: (gap - previous.gap) / elapsed};
}

export function coilLinkage(turns: number, strength: number, gap: number) {
  const radiusSquared = .08 ** 2;
  const geometry = ((radiusSquared + nearGap ** 2) / (radiusSquared + gap ** 2)) ** 1.5;
  return turns * strength * Math.PI * radiusSquared * geometry;
}

export function lenzReading(gap: number, velocity: number, north: boolean, closed: boolean) {
  // The positive normal points from the coil toward the magnet. A facing N pole gives negative flux.
  const externalDirection = north ? -1 : 1;
  const linkage = externalDirection * coilLinkage(160, .22, gap);
  const fluxRate = velocity === 0 ? 0 : -3 * linkage * gap * velocity / (.08 ** 2 + gap ** 2);
  const emf = fluxRate === 0 ? 0 : -fluxRate;
  const current = closed ? emf / 12 : 0;
  return {linkage, emf, current, fluxRate, externalDirection, inducedDirection: Math.sign(current)};
}

export type LenzReading = ReturnType<typeof lenzReading>;

export function faradayReading(initial: number, final: number, duration: number, area: number,
  turns: number, resistance: number, closed: boolean, time: number) {
  const field = initial + (final - initial) * Math.min(1, Math.max(0, time / duration));
  const linkage = turns * area * field;
  const emf = time >= 0 && time < duration ? -turns * area * (final - initial) / duration : 0;
  return {field, linkage, emf, current: closed ? emf / resistance : 0};
}

export const eddySamples = [
  {name: 'Tấm nhôm liền', damping: 2.5, color: '#78d9df'},
  {name: 'Tấm nhôm xẻ rãnh', damping: .45, color: '#ffc080'},
  {name: 'Tấm cách điện', damping: 0, color: '#b8a8ef'},
] as const;

export interface Pendulum {
  angle: number;
  velocity: number;
  heat: number;
}

const releaseAngle = .64;
export const initialPendulumEnergy = 8 * (1 - Math.cos(releaseAngle));

export const releasePendulums = (): Pendulum[] =>
  eddySamples.map(() => ({angle: releaseAngle, velocity: 0, heat: 0}));

export function eddyDrag(pendulum: Pendulum, damping: number, field: number) {
  // Localized braking near the two edges of a finite field. This is a qualitative model.
  const edge = (Math.abs(pendulum.angle) - .22) / .13;
  return damping * field ** 2 * Math.exp(-(edge ** 2));
}

export function stepPendulums(state: Pendulum[], field: number, elapsed: number) {
  const steps = Math.max(1, Math.ceil(elapsed * 240));
  const dt = elapsed / steps;
  return state.map((state, i) => {
    let {angle, velocity, heat} = state;
    for (let step = 0; step < steps; step++) {
      const position = angle + .5 * dt * velocity;
      const drag = eddyDrag({angle: position, velocity, heat}, eddySamples[i].damping, field);
      const gravity = 8 * Math.sin(position);
      const nextVelocity = (velocity - dt * gravity) / (1 + dt * drag);
      heat += drag * ((velocity + nextVelocity) / 2) ** 2 * dt;
      angle = position + .5 * dt * nextVelocity;
      velocity = nextVelocity;
    }
    return {angle, velocity, heat};
  });
}
