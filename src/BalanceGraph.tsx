import {useEffect, useRef} from 'react';
import {wireForce, type BalanceParameters} from './balancePhysics';

export const graphAxes = {
  current: {symbol: 'I', unit: 'A', min: -6, max: 6, factor: 1},
  length: {symbol: 'L', unit: 'cm', min: 2, max: 30, factor: 100},
  angle: {symbol: 'α', unit: '°', min: 0, max: 180, factor: 1},
} as const;

export type GraphAxis = keyof typeof graphAxes;
export type BalancePoint = {parameters: BalanceParameters; force: number; reading: number};

export function BalanceGraph({axis, parameters, points}: {
  axis: GraphAxis; parameters: BalanceParameters; points: BalancePoint[];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const config = graphAxes[axis];
  const comparable = points.filter(({parameters: p}) =>
    (Object.keys(graphAxes) as GraphAxis[]).every(key => key === axis || p[key] === parameters[key])
    && p.field === parameters.field && p.turns === parameters.turns && p.polarity === parameters.polarity);

  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const width = 600;
    const height = 225;
    const left = 73;
    const right = 575;
    const top = 26;
    const bottom = 177;
    const samples = Array.from({length: 61}, (_, i) => {
      const value = config.min + (config.max - config.min) * i / 60;
      return [value, 1000 * wireForce({...parameters, [axis]: value / config.factor})];
    });
    const range = Math.max(1, ...samples.map(([, force]) => Math.abs(force)));
    const bound = Math.ceil(range * 1.1);
    const min = samples.some(([, force]) => force < 0) ? -bound : 0;
    const max = samples.some(([, force]) => force > 0) || min === 0 ? bound : 0;
    const x = (v: number) => left + (v - config.min) / (config.max - config.min) * (right - left);
    const y = (f: number) => bottom - (f - min) / (max - min) * (bottom - top);
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#a8bfcb';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const f = min + (max - min) * i / 4;
      ctx.fillText(Number(f.toFixed(1)).toString(), left - 9, y(f) + 5);
      ctx.strokeStyle = f === 0 ? '#526874' : '#293d48';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, y(f));
      ctx.lineTo(right, y(f));
      ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.fillText('Fᵧ (mN)', 14, 16);
    ctx.textAlign = 'center';
    for (let i = 0; i <= 4; i++) {
      const v = config.min + (config.max - config.min) * i / 4;
      ctx.fillText(v.toString(), x(v), bottom + 20);
    }
    ctx.fillText(`${config.symbol} (${config.unit})`, (left + right) / 2, height - 5);
    ctx.beginPath();
    samples.forEach(([v, f], i) => i ? ctx.lineTo(x(v), y(f)) : ctx.moveTo(x(v), y(f)));
    ctx.strokeStyle = '#80e5db';
    ctx.lineWidth = 3;
    ctx.stroke();
    for (const point of comparable) {
      ctx.beginPath();
      ctx.arc(x(point.parameters[axis] * config.factor), y(point.force * 1000), 4, 0, 2 * Math.PI);
      ctx.fillStyle = '#ffbd7c';
      ctx.fill();
    }
  }, [axis, config, parameters, comparable]);

  return <>
    <canvas className="balance-chart" ref={ref} width="1200" height="450" role="img"
      aria-label={`Đồ thị lực từ theo ${config.symbol}, có ${comparable.length} điểm đã ghi cùng điều kiện.`}/>
    <p className="balance-plot-key"><span>Đường lý thuyết</span><span>Điểm đã ghi cùng điều kiện ({comparable.length})</span></p>
  </>;
}
