export type InductionMode = 'magnet' | 'boundary' | 'generator';
export interface InductionSettings {
  strength: number; // T
  turns: number;
  frequency: number; // motion cycles per second
  resistance: number; // lamp Ω
  closed: boolean;
  direction: 1 | -1;
}

export const defaultInduction: InductionSettings = {
  strength: .22, turns: 160, frequency: .65, resistance: 12, closed: true, direction: 1,
};

const area = Math.PI * .08 ** 2;
const squareArea = .16 ** 2;
export const magnetGap = (phase: number) => .13 + .075 * Math.cos(phase);
export const overlap = (phase: number) => Math.max(0, Math.min(1, .5 + .76 * Math.sin(phase)));

export function inductionReading(mode: InductionMode, p: InductionSettings, phase: number, running: boolean) {
  const omega = running ? 2 * Math.PI * p.frequency * p.direction : 0;
  const sin = Math.sin(phase);
  const cos = Math.cos(phase);
  let linkage: number;
  let derivative: number;
  if(mode === 'magnet'){
    const z = magnetGap(phase);
    // On-axis ideal dipole coupled to a circular loop; strength is the average B at closest approach.
    const radius2 = .08 ** 2;
    const reference = (radius2 + .055 ** 2) ** 1.5;
    linkage = p.turns * p.strength * area * reference / (radius2 + z*z) ** 1.5;
    derivative = -3 * linkage * z / (radius2 + z*z) * (-.075 * sin * omega);
  } else if(mode === 'boundary'){
    const fraction = overlap(phase);
    linkage = p.turns * p.strength * squareArea * fraction;
    derivative = fraction > 0 && fraction < 1 ? p.turns * p.strength * squareArea * .76 * cos * omega : 0;
  } else {
    linkage = p.turns * p.strength * squareArea * cos;
    derivative = -p.turns * p.strength * squareArea * sin * omega;
  }
  const emf = Math.abs(derivative) < 1e-12 ? 0 : -derivative;
  const current = p.closed ? emf / p.resistance : 0;
  const power = current ** 2 * p.resistance;
  return {linkage, emf, current, power, glow: power / (power + .55)};
}
