import type {Vec} from './physics';

export const ELEMENTARY_CHARGE = 1.602176634e-19;
export const ELECTRON_MASS = 9.1093837139e-31;

export interface LorentzParameters {
  charge: number; // e
  mass: number; // electron masses
  speed: number; // 10⁶ m/s
  field: number; // mT
  polarity: 1 | -1;
  angle: number; // angle between initial velocity and the signed magnetic field
}

export const defaultLorentz: LorentzParameters = {
  charge: 1, mass: 1, speed: 2, field: 12, polarity: 1, angle: 90,
};

export type Trajectory = 'stationary' | 'straight' | 'circle' | 'helix';

export function cross(a: Vec, b: Vec): Vec {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function magneticForce(charge: number, velocity: Vec, field: Vec): Vec {
  const [x, y, z] = cross(velocity, field);
  return [charge * x, charge * y, charge * z].map(value => value || 0) as Vec;
}

export function lorentzExperiment(p: LorentzParameters) {
  const speed = p.speed * 1e6;
  const angle = p.angle * Math.PI / 180;
  const perpendicular = p.angle === 0 || p.angle === 180 ? 0 : speed * Math.sin(angle);
  const parallel = p.angle === 90 ? 0 : speed * Math.cos(angle);
  const charge = p.charge * ELEMENTARY_CHARGE;
  const field: Vec = [0, p.polarity * p.field / 1000, 0];
  const omega = charge * field[1] / (p.mass * ELECTRON_MASS);
  const rotating = omega !== 0 && perpendicular > 0;
  const trajectory: Trajectory = speed === 0 ? 'stationary' : !rotating ? 'straight' : parallel === 0 ? 'circle' : 'helix';
  const period = rotating ? 2 * Math.PI / Math.abs(omega) : null;
  const radius = rotating ? perpendicular / Math.abs(omega) : null;
  // A straight path covers 5 mm. A helix shows 1½ turns.
  const duration = period === null ? 5e-3 / Math.max(speed, 1e5) : period * (trajectory === 'helix' ? 1.5 : 1);
  return {speed, perpendicular, parallel, charge, field, omega, trajectory, period, radius, duration, polarity: p.polarity};
}

export type LorentzExperiment = ReturnType<typeof lorentzExperiment>;

export function particleAt(experiment: LorentzExperiment, time: number) {
  const {omega, perpendicular, parallel, polarity, charge, field, trajectory} = experiment;
  const phase = trajectory === 'circle' || trajectory === 'helix' ? omega * time : 0;
  const v: Vec = [perpendicular * Math.cos(phase), parallel * polarity, perpendicular * Math.sin(phase)];
  // Integrate v analytically. The half-angle form avoids cancellation at small phase.
  const x = phase === 0 ? perpendicular * time : perpendicular * time * Math.sin(phase) / phase;
  const z = phase === 0 ? 0 : perpendicular * time * 2 * Math.sin(phase / 2) ** 2 / phase;
  const position: Vec = [x, v[1] * time, z];
  return {position, velocity: v, force: magneticForce(charge, v, field)};
}

export function traceTrajectory(experiment: LorentzExperiment, fixedScale: number | null = null) {
  const samples = Array.from({length: 145}, (_, i) => particleAt(experiment, i / 144 * experiment.duration).position);
  const min = [0, 1, 2].map(axis => Math.min(...samples.map(point => point[axis])));
  const max = [0, 1, 2].map(axis => Math.max(...samples.map(point => point[axis])));
  const extent = Math.max(...max.map((value, axis) => value - min[axis]));
  const scale = fixedScale ?? (extent === 0 ? 1 : 4.6 / extent);
  const center = min.map((value, axis) => (value + max[axis]) / 2);
  const locate = (point: Vec): Vec => [
    (point[0] - center[0]) * scale, (point[1] - center[1]) * scale, (point[2] - center[2]) * scale,
  ];
  return {points: samples.map(locate), locate, scale, span: extent * scale};
}
