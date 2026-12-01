import {useEffect, useRef} from 'react';
import {balanceReadings, type BalanceMode, type BalanceParameters} from './balancePhysics';

const width = 720;
const height = 400;
const copper = '#ffbd7c';
const forceColor = '#c9f58b';
const reactionColor = '#f7a7b7';
const teal = '#83e5db';
const label = '#b5cbd4';

function drawApparatus(canvas: HTMLCanvasElement, mode: BalanceMode, p: BalanceParameters, displayMass: number) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const ctx = context;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const result = balanceReadings(p);

  function line(x: number, y: number, endX: number, endY: number, color: string, thickness = 2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }

  function box(x: number, y: number, w: number, h: number, fill: string, edge: string, radius = 6) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function text(value: string, x: number, y: number, color = label, size = 16, align: CanvasTextAlign = 'left') {
    ctx.font = `600 ${size}px system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  }

  function arrow(x: number, y: number, endX: number, endY: number, color: string) {
    const angle = Math.atan2(endY - y, endX - x);
    line(x, y, endX, endY, color, 3);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    for (const offset of [-.48, .48]) {
      ctx.lineTo(endX - 11 * Math.cos(angle + offset), endY - 11 * Math.sin(angle + offset));
    }
    ctx.closePath();
    ctx.fill();
  }

  function forceArrow(x: number, y: number, force: number, color: string, name: string) {
    if (!force) return;
    const length = 33 + 41 * Math.tanh(Math.abs(force) / .055);
    const endY = y - Math.sign(force) * length;
    arrow(x, y, x, endY, color);
    text(name, x + 12, endY + 5, color, 17);
  }

  function magnet(x: number, y: number, span: number) {
    const near = p.polarity === 1 ? 'N' : 'S';
    const far = p.polarity === 1 ? 'S' : 'N';
    const palette = {N: ['#653946', '#e18c93'], S: ['#244364', '#82bdf4']};
    box(x, y + 9, span, 64, palette[far][0], palette[far][1]);
    text(far, x + span - 16, y + 33, palette[far][1], 18, 'right');
    box(x - 25, y + 46, span - 30, 67, palette[near][0], palette[near][1]);
    text(near, x - 11, y + 96, palette[near][1], 22);
  }

  function spring(x: number, top: number, bottom: number) {
    let oldX = x;
    let oldY = top;
    for (let i = 1; i <= 16; i++) {
      const nextX = i === 16 ? x : x + (i % 2 ? -10 : 10);
      const nextY = top + (bottom - top) * i / 16;
      line(oldX, oldY, nextX, nextY, '#a8c5d3', 2.5);
      oldX = nextX;
      oldY = nextY;
    }
  }

  for (let x = 0; x < width; x += 24) line(x, 0, x, height, '#162631', 1);
  for (let y = 0; y < height; y += 24) line(0, y, width, y, '#162631', 1);
  text('NHÌN NGANG', 25, 34, '#93aeb9', 13);

  if (mode === 'lever') {
    const pivot = 260;
    const beamY = 165;
    const left = pivot - 52 - (p.wireArm - .05) * 430;
    const right = pivot + 46 + (p.massArm - .10) * 400;
    const tilt = result.balanced ? 0 : -.17 * Math.tanh(result.torque / .007);
    const yAt = (x: number) => beamY + (x - pivot) * tilt;
    magnet(left - 39, 228, 107);
    line(65, yAt(65), 477, yAt(477), copper, 8);
    ctx.fillStyle = '#537583';
    ctx.beginPath();
    ctx.moveTo(pivot, beamY + 5);
    ctx.lineTo(pivot - 37, 315);
    ctx.lineTo(pivot + 37, 315);
    ctx.fill();
    box(pivot - 54, 315, 108, 15, '#27404d', '#527584');
    line(left, yAt(left), left, yAt(left) + 38, copper, 5);
    line(left - 29, yAt(left) + 38, left + 30, yAt(left) + 38, copper, 7);
    text('a', (left + pivot) / 2 - 5, yAt((left + pivot) / 2) - 15, copper);
    text('b', (right + pivot) / 2, yAt((right + pivot) / 2) - 15, copper);
    if (p.counterMass > 0) {
      line(right, yAt(right), right, yAt(right) + 33, label);
      box(right - 17, yAt(right) + 33, 34, 29, '#69503e', copper);
    }
    forceArrow(left, yAt(left) + 38, result.force, forceColor, 'F dây');
    forceArrow(right, yAt(right) + 62, -p.counterMass * p.gravity, reactionColor, 'P');
    text('Trục quay', pivot, 353, label, 16, 'center');
  } else {
    const mid = 263;
    const wireY = mode === 'spring' ? 128 + 73 * Math.tanh(result.extension / .026) : 166;
    const half = 78 + 82 * (p.length / .30) * Math.abs(Math.sin(p.angle * Math.PI / 180));
    if (mode === 'digital') {
      for (const x of [79, 447]) {
        line(x, 279, x, wireY, '#678392', 9);
        box(x - 20, 280, 40, 11, '#304653', '#587683');
      }
      const rise = result.contact ? 0 : 24;
      magnet(180, 151 - rise, 196);
      box(135, 269, 254, 13, '#486271', '#819da7');
      box(122, 282, 280, 57, '#233744', '#55727f');
      box(166, 292, 190, 35, '#0c201f', '#5b9184');
      text(`${displayMass.toFixed(2)} g`, mid, 317, '#a8f2d7', 24, 'center');
      forceArrow(mid + 68, 215 - rise, result.reaction, reactionColor, 'F nam châm');
    } else {
      magnet(180, 160, 190);
      line(74, 80, 452, 80, '#7893a0', 7);
      spring(154, 81, wireY);
      spring(372, 81, wireY);
      text('k', 135, 112, label);
      text('k', 386, 112, label);
      box(157, 275, 213, 13, '#2d4552', '#55727f');
    }
    line(79, wireY, 447, wireY, '#8d684d', 4);
    for (let i = 0; i < Math.min(4, p.turns); i++) {
      line(mid - half, wireY + i * 4, mid + half, wireY + i * 4, copper, i === 0 ? 7 : 2);
    }
    text('P', 70, wireY + 28, copper);
    text('Q', 440, wireY + 28, copper);
    forceArrow(mid, wireY, result.force, forceColor, 'F dây');
    text(mode === 'digital' ? 'Cân điện tử' : 'Hai lò xo giống nhau', mid, 370, label, 16, 'center');
  }

  // The inset shows the true horizontal angle; the larger side view shows vertical forces.
  box(504, 36, 191, 234, '#101d28', '#355460', 12);
  text('NHÌN TỪ TRÊN', 520, 60, '#93aeb9', 12);
  const cx = 599;
  const cy = 147;
  const angle = p.angle * Math.PI / 180;
  const dx = Math.sin(angle);
  const dy = -Math.cos(angle);
  const direction = Math.sign(p.current);
  for (const x of [cx - 53, cx, cx + 53]) {
    arrow(x, cy + 52 * p.polarity, x, cy - 52 * p.polarity, '#488c92');
  }
  text('B', cx + 65, cy - 37 * p.polarity, teal);
  line(cx - dx * 54, cy - dy * 54, cx + dx * 54, cy + dy * 54, copper, 4);
  if (direction) arrow(cx - dx * 32 * direction, cy - dy * 32 * direction, cx + dx * 57 * direction, cy + dy * 57 * direction, copper);
  const actualAngle = direction * p.polarity < 0 ? 180 - p.angle : p.angle;
  text(direction ? `∠(I, B) = ${actualAngle}°` : 'I = 0 A', cx, 239, label, 15, 'center');
}

export function BalanceDiagram({mode, parameters, displayMass}: {
  mode: BalanceMode; parameters: BalanceParameters; displayMass: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const {force, reaction, balanced} = balanceReadings(parameters);
  useEffect(() => {
    if (ref.current) drawApparatus(ref.current, mode, parameters, displayMass);
  }, [mode, parameters, displayMass]);
  const direction = (value: number) => value > 0 ? 'hướng lên' : value < 0 ? 'hướng xuống' : 'bằng 0';
  const detail = mode === 'digital'
    ? `Lực lên nam châm ${direction(reaction)}. Cân chỉ ${displayMass.toFixed(2)} gam.`
    : mode === 'lever' ? (balanced ? 'Đòn cân nằm ngang.' : 'Đòn cân lệch khỏi vị trí ngang.') : 'Hai lò xo cùng đỡ dây.';
  return <canvas ref={ref} width={width * 2} height={height * 2} className="balance-diagram" role="img"
    aria-label={`Sơ đồ, lực từ lên dây ${direction(force)}. ${detail}`}/>;
}
