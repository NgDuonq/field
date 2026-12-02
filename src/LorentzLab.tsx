import {Component, lazy, Suspense, useEffect, useMemo, useState, type CSSProperties, type ReactNode} from 'react';
import {ArrowLeftRight, BookOpen, Box, Compass, Pause, Play, RotateCcw} from 'lucide-react';
import {LabNav} from './LabNav';
import {LeftHandRule} from './LeftHandRule';
import {LorentzDiagram} from './LorentzDiagram';
import type {LorentzView} from './LorentzScene';
import {defaultLorentz, lorentzExperiment, particleAt, traceTrajectory, type LorentzParameters} from './lorentzPhysics';
import './currentBalance.css';
import './lorentz.css';

const Scene = lazy(() => import('./LorentzScene'));

const labels = {
  circle: 'Quỹ đạo tròn', helix: 'Quỹ đạo xoắn ốc', straight: 'Quỹ đạo thẳng', stationary: 'Hạt đứng yên',
};
const options = [
  {id:'positron', label:'Positron', charge:1, mass:1},
  {id:'electron', label:'Electron', charge:-1, mass:1},
  {id:'proton', label:'Proton', charge:1, mass:1836.15267343},
  {id:'alpha', label:'Hạt alpha (He²⁺)', charge:2, mass:7294.29954},
];

const format = new Intl.NumberFormat('vi-VN',{maximumSignificantDigits:3});
const units = {
  force: [[1e-9,'nN'],[1e-12,'pN'],[1e-15,'fN'],[1e-18,'aN']],
  distance: [[1,'m'],[1e-2,'cm'],[1e-3,'mm'],[1e-6,'µm']],
  time: [[1,'s'],[1e-3,'ms'],[1e-6,'µs'],[1e-9,'ns'],[1e-12,'ps']],
} as const;
function quantity(value: number | null, unit: keyof typeof units) {
  if (value === null) return '—';
  if (value === 0) return `0 ${unit === 'force' ? 'N' : unit === 'distance' ? 'm' : 's'}`;
  const [scale,symbol] = units[unit].find(([scale]) => value >= scale) ?? units[unit][units[unit].length-1];
  return `${format.format(value/scale)} ${symbol}`;
}

function Range({label, value, min, max, step=1, unit, change}: {
  label: string; value: number; min: number; max: number; step?: number; unit: string; change: (value:number)=>void;
}) {
  return <label className="balance-slider">
    <span>{label}<strong>{format.format(value)} <small>{unit}</small></strong></span>
    <input type="range" aria-label={label} min={min} max={max} step={step} value={value}
      onChange={e=>change(Number(e.target.value))} style={{'--balance-fill':`${100*(value-min)/(max-min)}%`} as CSSProperties}/>
    <span className="balance-range"><span>{min}</span><span>{max} {unit}</span></span>
  </label>;
}

class SceneFallback extends Component<{children: ReactNode; diagram: ReactNode}, {failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() {return {failed:true};}
  render() {
    return this.state.failed
      ? <><p className="balance-render-message" role="status">Đang hiển thị sơ đồ 2D vì WebGL không khả dụng.</p>{this.props.diagram}</>
      : this.props.children;
  }
}

export default function LorentzLab() {
  const [p,setParameters] = useState<LorentzParameters>(defaultLorentz);
  const [progress,setProgress] = useState(0);
  const [playing,setPlaying] = useState(false);
  const [projection,setProjection] = useState<'3d' | '2d'>('3d');
  const [vectors,setVectors] = useState(true);
  const [fixedScale,setFixedScale] = useState<number | null>(null);
  const [camera,setCamera] = useState<{view:LorentzView;revision:number}>({view:'perspective',revision:0});

  const experiment = useMemo(()=>lorentzExperiment(p),[p]);
  const trace = useMemo(()=>traceTrajectory(experiment,fixedScale),[experiment,fixedScale]);
  const currentTime = progress * experiment.duration;
  const particle = particleAt(experiment,currentTime);
  const force = Math.hypot(...particle.force);
  const selectedParticle = options.find(option => option.charge===p.charge && option.mass===p.mass)?.id ?? 'custom';
  const sceneProps = {points:trace.points, position:trace.locate(particle.position), velocity:particle.velocity,
    field:experiment.field, force:particle.force, charge:p.charge, camera, vectors};
  const diagram = <LorentzDiagram {...sceneProps}/>;
  const exceedsFrame = trace.span > 25;

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now:number) => {
      const elapsed = now-last;
      if (elapsed>=32) {
        last=now;
        setProgress(previous => (previous+Math.min(elapsed,100)/8000)%1);
      }
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[playing]);

  function update(values: Partial<LorentzParameters>) {
    setParameters(previous => ({...previous,...values}));
    setProgress(0);
  }

  function selectView(view:LorentzView) {
    setCamera(previous => ({view,revision:previous.revision+1}));
  }

  return <div className="balance-page lorentz-page" lang="vi">
    <LabNav page="lorentz"/>
    <main className="balance-main">
      <div className="balance-heading">
        <div><h1>Lực Lorentz<span>.</span></h1><p>Quan sát một hạt mang điện chuyển động trong từ trường đều.</p></div>
        <button className="balance-notes-link" onClick={()=>{
          const heading=document.getElementById('lorentz-rule-title');
          heading?.focus();
        }}><BookOpen size={16}/>Quy tắc bàn tay trái</button>
      </div>
      <div className="balance-layout lorentz-layout">
        <section className="balance-panel balance-stage" aria-label="Quỹ đạo của hạt">
          <div className="balance-panel-head">
            <h2>{labels[experiment.trajectory]}</h2>
            <div className="balance-actions lorentz-presets" role="group" aria-label="Góc vận tốc ban đầu">
              <button aria-pressed={p.angle===90} onClick={()=>update({angle:90})}>Vuông góc</button>
              <button aria-pressed={p.angle===45} onClick={()=>update({angle:45})}>Chếch 45°</button>
              <button aria-pressed={p.angle===0} onClick={()=>update({angle:0})}>Song song</button>
            </div>
          </div>
          <div className="balance-view-tools">
            <div className="balance-view-switch" role="group" aria-label="Chế độ hiển thị">
              <button aria-pressed={projection==='3d'} onClick={()=>setProjection('3d')}><Box size={14}/>3D</button>
              <button aria-pressed={projection==='2d'} onClick={()=>setProjection('2d')}>Sơ đồ 2D</button>
            </div>
            <div className="balance-camera-tools">
              <label><Compass size={15} aria-hidden="true"/><select aria-label="Góc nhìn Lorentz" value={camera.view}
                onChange={event=>selectView(event.target.value as LorentzView)}>
                <option value="perspective">Phối cảnh</option><option value="along">Dọc theo B</option><option value="side">Nhìn ngang</option>
              </select></label>
              <button aria-label="Đặt lại góc nhìn" title="Đặt lại góc nhìn" onClick={()=>selectView('perspective')}><RotateCcw size={14}/></button>
              <button aria-pressed={vectors} onClick={()=>setVectors(value=>!value)}>Vectơ</button>
            </div>
          </div>
          <div className="balance-viewport lorentz-viewport" role="group" aria-label={projection==='3d'?'Mô phỏng 3D lực Lorentz':'Sơ đồ 2D lực Lorentz'}>
            {exceedsFrame ? <p className="balance-render-message" role="status">Quỹ đạo vượt khung. Bỏ khóa tỉ lệ để xem toàn bộ đường đi.</p>
              : projection==='3d' ? <SceneFallback diagram={diagram}>
              <Suspense fallback={<p className="balance-render-message" role="status">Đang tải mô phỏng 3D…</p>}><Scene {...sceneProps}/></Suspense>
            </SceneFallback> : diagram}
          </div>
          <div className="lorentz-player">
            <button className="lorentz-play" aria-label={playing?'Tạm dừng':'Chạy mô phỏng'} onClick={()=>setPlaying(!playing)}>
              {playing?<Pause size={16}/>:<Play size={16}/>}<span>{playing?'Tạm dừng':'Chạy'}</span>
            </button>
            <button className="balance-icon-button" aria-label="Về thời điểm ban đầu" title="Về thời điểm ban đầu" onClick={()=>{setPlaying(false);setProgress(0);}}><RotateCcw size={15}/></button>
            <input type="range" aria-label="Thời điểm chuyển động" min={0} max={1000} step={1} value={Math.round(progress*1000)}
              onChange={event=>{setPlaying(false);setProgress(Number(event.target.value)/1000);}}/>
            <span>{quantity(currentTime,'time')} / {quantity(experiment.duration,'time')}</span>
          </div>
          <div className="lorentz-scene-key">
            {vectors&&<div className="lorentz-legend"><span className="lorentz-v">v · Vận tốc</span><span className="lorentz-b">B · Từ trường</span><span className="lorentz-f">F · Lực từ</span><span className="lorentz-path">Quỹ đạo</span></div>}
            <label><input type="checkbox" checked={fixedScale !== null} disabled={fixedScale === null && trace.span === 0}
              onChange={event=>setFixedScale(event.target.checked ? trace.scale : null)}/>Khóa tỉ lệ</label>
          </div>
          <div className="balance-values lorentz-values" aria-label="Kết quả mô phỏng">
            <div><span>Độ lớn lực từ</span><strong className="balance-force">{quantity(force,'force')}</strong></div>
            <div><span>Bán kính quay R</span><strong>{quantity(experiment.radius,'distance')}</strong></div>
            <div><span>Chu kỳ quay T</span><strong>{quantity(experiment.period,'time')}</strong></div>
          </div>
        </section>

        <aside className="balance-panel balance-controls lorentz-controls" aria-label="Thông số hạt và từ trường">
          <div className="balance-panel-head"><h2>Thông số</h2><button className="balance-icon-button" aria-label="Đặt lại thông số Lorentz"
            onClick={()=>{setParameters(defaultLorentz);setPlaying(false);setProgress(0);setFixedScale(null);}}><RotateCcw size={16}/></button></div>
          <label className="lorentz-particle-select">Hạt<select value={selectedParticle} onChange={event=>{
            const option=options.find(candidate=>candidate.id===event.target.value);
            if (option) update({charge:option.charge,mass:option.mass});
          }}>
            <option value="custom" disabled>Tùy chỉnh</option>
            {options.map(option=><option value={option.id} key={option.id}>{option.label}</option>)}
          </select></label>
          <p className="lorentz-mass">m = {format.format(p.mass)} mₑ</p>
          <Range label="Điện tích q" value={p.charge} min={-3} max={3} unit="e" change={charge=>update({charge})}/>
          <Range label="Tốc độ v" value={p.speed} min={0} max={6} step={.1} unit="× 10⁶ m/s" change={speed=>update({speed})}/>
          <Range label="Cảm ứng từ B" value={p.field} min={0} max={40} unit="mT" change={field=>update({field})}/>
          <Range label="Góc giữa v và B (θ)" value={p.angle} min={0} max={180} unit="°" change={angle=>update({angle})}/>
          <div className="balance-actions">
            <button disabled={p.charge===0} onClick={()=>update({charge:-p.charge})}><ArrowLeftRight size={14}/>Đổi dấu q</button>
            <button aria-pressed={p.polarity<0} onClick={()=>update({polarity:p.polarity===1?-1:1,angle:180-p.angle})}>Đảo chiều B</button>
          </div>
          <div className="lorentz-formula">
            <p><b>F</b> = q (<b>v</b> × <b>B</b>)</p>
            <p>F = |q|vB sin θ</p>
            <small>{experiment.trajectory==='stationary'?'v bằng 0 nên hạt đứng yên.': force===0?'Lực từ bằng 0 nên vận tốc không đổi.':'Lực từ đổi hướng vận tốc. Tốc độ và động năng giữ nguyên.'}</small>
          </div>
        </aside>
      </div>
      <LeftHandRule/>
      <section className="balance-panel lorentz-notes" aria-label="Công thức và giả định">
        <h2>Bán kính và chu kỳ quay</h2>
        <p>Thành phần v⊥ = v sin θ tạo chuyển động tròn. Thành phần v∥ = v cos θ tạo chuyển động dọc theo B. Khi cả hai khác 0, quỹ đạo là đường xoắn ốc.</p>
        <p className="lorentz-equations"><span>R = mv⊥ / (|q|B)</span><span>T = 2πm / (|q|B)</span></p>
        <p>Mô hình xét lực từ trong từ trường đều. Bật Khóa tỉ lệ để so sánh bán kính giữa các lần thử. Mũi tên chỉ hướng, còn thời gian phát được làm chậm để dễ quan sát.</p>
        <a href="https://openstax.org/books/university-physics-volume-2/pages/11-3-motion-of-a-charged-particle-in-a-magnetic-field" target="_blank" rel="noreferrer">Chuyển động của hạt tích điện trong từ trường · OpenStax ↗</a>
      </section>
    </main>
  </div>;
}
