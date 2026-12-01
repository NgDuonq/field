export type BalanceMode = 'digital' | 'spring' | 'lever';
export interface BalanceParameters {
  current: number; field: number; length: number; angle: number; turns: number;
  polarity: 1 | -1; gravity: number; magnetMass: number; wireMass: number;
  stiffness: number; wireArm: number; massArm: number; counterMass: number;
}
export const defaultBalance: BalanceParameters = {
  current: 2, field: .08, length: .084, angle: 90, turns: 1, polarity: 1,
  gravity: 9.8, magnetMass: .1644, wireMass: .02, stiffness: 25,
  wireArm: .1, massArm: .4, counterMass: 0,
};
export const counterMassStep = 1e-6; // kg, equivalent to 0.001 g
// +y is up. At α=90°, positive current runs P→Q (+x), B points −z.
// Rotate the horizontal wire toward +z to vary α; F remains vertical.
export function wireForce(p: BalanceParameters): number {
  const sine = Math.sin(p.angle * Math.PI / 180);
  return Math.abs(sine) < 1e-12 ? 0 : p.turns * p.field * p.current * p.length * p.polarity * sine;
}
export function balanceReadings(p: BalanceParameters) {
  const force = wireForce(p);
  const normal = p.magnetMass * p.gravity + force;
  const tension = p.wireMass * p.gravity - force;
  const torque = -force * p.wireArm - p.counterMass * p.gravity * p.massArm;
  return {
    force, reaction: -force, normal, scaleMass: Math.max(0, normal) / p.gravity,
    contact: normal > 0, tension: Math.max(0, tension) / 2,
    extension: Math.max(0, tension) / (2 * p.stiffness), taut: tension > 0,
    torque, balanced: Math.abs(torque) <= (counterMassStep / 2 + 1e-12) * p.gravity * p.massArm,
    requiredMass: force <= 0 ? -force * p.wireArm / (p.gravity * p.massArm) : null,
  };
}
// Δm is in kg; infer |B| from the change from the I=0 reference, not a tare at arbitrary I.
export function fieldFromMassChange(deltaMass: number, p: BalanceParameters): number | null {
  const denominator = p.turns * Math.abs(p.current) * p.length * Math.abs(Math.sin(p.angle * Math.PI / 180));
  return denominator < 1e-12 ? null : Math.abs(deltaMass) * p.gravity / denominator;
}
