import {Component, Suspense, lazy, useState, type CSSProperties, type ReactNode} from 'react';
import {Atom, ArrowDownToLine, ArrowLeftRight, BookOpen, Box, CircuitBoard, Compass, Magnet, Plus, RotateCcw, Scale, Waves} from 'lucide-react';
import {BalanceDiagram} from './BalanceDiagram';
import {BalanceGraph, type BalancePoint, type GraphAxis} from './BalanceGraph';
import type {BalanceView} from './BalanceScene';
import {balanceReadings, counterMassStep, defaultBalance, fieldFromMassChange, type BalanceMode, type BalanceParameters} from './balancePhysics';
import './currentBalance.css';

const BalanceScene = lazy(() => import('./BalanceScene'));

class BalanceSceneError extends Component<{children: ReactNode; diagram: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() {return {failed: true};}
  render() {
    if (!this.state.failed) return this.props.children;
    return <><p className="balance-render-message" role="status">Không thể mở 3D trên thiết bị này. Đang hiển thị sơ đồ 2D.</p>{this.props.diagram}</>;
  }
}

const experiments = {
  digital: {
    label: 'Cân điện tử', Icon: Scale,
    instruction: 'Ngắt mạch, ghi số chỉ khi I = 0 hoặc trừ bì. Đóng mạch và đổi chiều dòng điện để so sánh.',
    formula: 'B = g|m₂ − m₀| / (n|I|L sin α)',
    explanation: 'Dây cố định độc lập với cân. Khi lực từ đẩy dây lên, nam châm chịu lực hướng xuống và số chỉ cân tăng.',
    reading: 'Số chỉ cân (g)',
  },
  spring: {
    label: 'Hai lò xo', Icon: Waves,
    instruction: 'So sánh độ dãn khi ngắt và đóng mạch. Đổi chiều dòng điện để quan sát lò xo dãn hoặc co lại.',
    formula: '2kΔx = mg − Fᵧ',
    explanation: 'Hai lò xo giống nhau chia đều tải trọng. Khi lực hướng lên đủ lớn, lò xo chùng và mô hình cân bằng này hết hiệu lực.',
    reading: 'Độ dãn mỗi lò xo (mm)',
  },
  lever: {
    label: 'Cân đòn', Icon: CircuitBoard,
    instruction: 'Thay đổi khối lượng đối trọng hoặc vị trí đặt nó để đưa đòn cân về ngang.',
    formula: '|Fᵧ|a = mₚgb',
    explanation: 'Đòn cân được chỉnh ngang trước khi cấp dòng và đặt đối trọng. Góc nghiêng trong sơ đồ chỉ minh họa chiều quay.',
    reading: 'Mômen tổng (mN·m)',
  },
};

const number = (n: number, digits = 2) => (Math.abs(n) < .5 / 10 ** digits ? 0 : n).toFixed(digits);
const signed = (n: number, digits = 2) => `${n >= .5 / 10 ** digits ? '+' : ''}${number(n, digits)}`;
const direction = (force: number) => force > 0 ? 'Hướng lên ↑' : force < 0 ? 'Hướng xuống ↓' : 'Bằng 0';

function Slider({name, unit, value, min, max, step = 1, digits = 0, change}: {
  name: string; unit: string; value: number; min: number; max: number;
  step?: number; digits?: number; change: (value: number) => void;
}) {
  return <label className="balance-slider">
    <span>{name}<strong>{number(value, digits)} <small>{unit}</small></strong></span>
    <input type="range" aria-label={name} min={min} max={max} step={step} value={value}
      onChange={event => change(+event.target.value)}
      style={{'--balance-fill': `${100 * (value - min) / (max - min)}%`} as CSSProperties}/>
    <span className="balance-range"><span>{min}</span><span>{max} {unit}</span></span>
  </label>;
}

function initialParameters(mode: BalanceMode): BalanceParameters {
  if (mode === 'spring') return {...defaultBalance, current: 5, length: .1, field: .35, polarity: -1};
  if (mode === 'lever') return {...defaultBalance, length: .3, polarity: -1, counterMass: 0};
  return {...defaultBalance};
}

function downloadPoints(points: BalancePoint[], mode: BalanceMode) {
  const header = `I (A),B (mT),L (cm),alpha (deg),n,Polarity,g (m/s2),Magnet (g),Wire (g),k (N/m),a (cm),b (cm),Counterweight (g),Fy (mN),${experiments[mode].reading}`;
  const rows = points.map(({parameters: p, force, reading}) =>
    [p.current, p.field * 1000, p.length * 100, p.angle, p.turns, p.polarity, p.gravity,
      p.magnetMass * 1000, p.wireMass * 1000, p.stiffness, p.wireArm * 100, p.massArm * 100,
      p.counterMass * 1000, number(force * 1000, 4), number(reading, 4)].join(','));
  const file = new Blob(['\uFEFF', [header, ...rows].join('\r\n')], {type: 'text/csv;charset=utf-8'});
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = `fieldlab-can-dong-dien-${mode}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function CurrentBalance({active}: {active: boolean}) {
  const [mode, setMode] = useState<BalanceMode>('digital');
  const [settings, setSettings] = useState<BalanceParameters>(() => initialParameters('digital'));
  const [powered, setPowered] = useState(true);
  const [tare, setTare] = useState<number | null>(null);
  const [axis, setAxis] = useState<GraphAxis>('current');
  const [sceneType, setSceneType] = useState<'3d' | '2d'>('3d');
  const [camera, setCamera] = useState<{view: BalanceView; revision: number}>({view: 'perspective', revision: 0});
  const [vectors, setVectors] = useState(true);
  const [records, setRecords] = useState<Record<BalanceMode, BalancePoint[]>>({digital: [], spring: [], lever: []});
  const points = records[mode];
  const p = {...settings, current: powered ? settings.current : 0};
  const result = balanceReadings(p);
  const experiment = experiments[mode];
  const rawMass = Math.round(result.scaleMass * 100000) / 100;
  const zeroCurrentMass = Math.round(p.magnetMass * 100000) / 100;
  const displayMass = Number((rawMass - (tare ?? 0)).toFixed(2));
  const fieldEstimate = result.contact ? fieldFromMassChange((rawMass - zeroCurrentMass) / 1000, p) : null;
  const activeReading = mode === 'digital' ? displayMass : mode === 'spring' ? result.extension * 1000 : result.torque * 1000;
  const diagram = <BalanceDiagram mode={mode} parameters={p} displayMass={displayMass}/>;

  function selectView(view: BalanceView) {
    setCamera(previous => ({view, revision: previous.revision + 1}));
  }

  function update<K extends keyof BalanceParameters>(key: K, value: BalanceParameters[K]) {
    setSettings(previous => ({...previous, [key]: value}));
  }

  function openExperiment(next: BalanceMode) {
    setMode(next);
    setSettings(initialParameters(next));
    setPowered(true);
    setTare(null);
  }

  function recordPoint() {
    setRecords(previous => {
      const entry = {parameters: p, force: result.force, reading: activeReading};
      return {...previous, [mode]: [...previous[mode], entry]};
    });
  }

  return <div className="balance-page" lang="vi">
    <header className="topbar balance-topbar">
      <a className="brand" href="#" aria-label="Fieldlab"><span className="brand-icon"><Atom size={24}/></span>fieldlab<span className="brand-dot">.</span></a>
      <nav aria-label="Khu vực thí nghiệm">
        <a href="#">3D Explorer</a>
        <a href="#can-dong-dien" className="active-nav" aria-current="page"><Scale size={15}/>Cân dòng điện</a>
      </nav>
    </header>
    <main className="balance-main">
      <div className="balance-heading">
        <div>
          <h1>Cân dòng điện<span>.</span></h1>
          <p>Đo lực từ tác dụng lên dây dẫn và tìm cảm ứng từ giữa hai cực nam châm.</p>
        </div>
        <button className="balance-notes-link" onClick={() => {
          const notes = document.querySelector<HTMLDetailsElement>('#balance-notes');
          if (notes) { notes.open = true; notes.scrollIntoView({block: 'nearest'}); notes.querySelector('summary')?.focus({preventScroll: true}); }
        }}><BookOpen size={16}/> Ghi chú vật lý</button>
      </div>
      <div className="balance-tabs" role="group" aria-label="Chọn bố trí thí nghiệm">
        {(Object.keys(experiments) as BalanceMode[]).map(key => {
          const {Icon, label} = experiments[key];
          return <button key={key} aria-pressed={key === mode} onClick={() => { if (key !== mode) openExperiment(key); }}>
            <Icon size={17}/>{label}
          </button>;
        })}
      </div>
      <div className="balance-layout">
        <section className="balance-panel balance-stage" aria-label={experiment.label}>
          <div className="balance-panel-head">
            <h2>{experiment.label}</h2>
            <button className="balance-power" aria-label="Công tắc nguồn điện" aria-pressed={powered}
              onClick={() => setPowered(value => !value)}><span/>{powered ? 'Mạch đóng' : 'Mạch ngắt'}</button>
          </div>
          <div className="balance-view-tools">
            <div className="balance-view-switch" role="group" aria-label="Chế độ hiển thị">
              <button aria-pressed={sceneType === '3d'} onClick={() => setSceneType('3d')}><Box size={14}/>3D</button>
              <button aria-pressed={sceneType === '2d'} onClick={() => setSceneType('2d')}>Sơ đồ 2D</button>
            </div>
            {sceneType === '3d' && <div className="balance-camera-tools">
              <label><Compass size={15} aria-hidden="true"/><select aria-label="Góc nhìn 3D" value={camera.view}
                onChange={event => selectView(event.target.value as BalanceView)}>
                <option value="perspective">Phối cảnh</option><option value="front">Nhìn ngang</option><option value="top">Nhìn từ trên</option>
              </select></label>
              <button aria-label="Đặt lại góc nhìn" title="Đặt lại góc nhìn" onClick={() => selectView('perspective')}><RotateCcw size={14}/></button>
              <button aria-pressed={vectors} onClick={() => setVectors(value => !value)}>Vectơ</button>
            </div>}
          </div>
          {sceneType === '3d' && active ? <BalanceSceneError diagram={diagram}>
            <div className="balance-viewport" role="group" aria-label={`Mô phỏng 3D ${experiment.label}`}>
              <Suspense fallback={<p className="balance-render-message" role="status">Đang tải mô phỏng 3D…</p>}>
                <BalanceScene mode={mode} parameters={p} displayMass={displayMass} vectors={vectors} camera={camera}/>
              </Suspense>
            </div>
          </BalanceSceneError> : diagram}
          {sceneType === '3d' && <p className="balance-orbit-hint">Kéo để xoay. Cuộn chuột hoặc chụm hai ngón để thu phóng.</p>}
          {(sceneType === '2d' || vectors) && <div className="balance-legend"><span>Dây dẫn / I</span><span>Từ trường B</span><span>Lực lên dây</span>{mode === 'digital' && <span>Lực lên nam châm</span>}{mode === 'lever' && sceneType === '3d' && <span>Trọng lực lên đối trọng</span>}</div>}
          <div className="balance-values" aria-label="Kết quả tức thời">
            <div><span>Lực từ lên dây · Fᵧ</span><strong className="balance-force">{signed(result.force * 1000)} <small>mN</small></strong><small>{direction(result.force)}</small></div>
            {mode === 'digital' && <>
              <div><span>{tare === null ? 'Số chỉ cân' : 'Số chỉ sau khi trừ bì'}</span><strong>{number(displayMass)} <small>g</small></strong><small>Số chỉ gốc m₀ = {number(zeroCurrentMass)} g</small></div>
              <div><span>B tính từ chênh lệch số chỉ</span><strong>{fieldEstimate === null ? '—' : number(fieldEstimate * 1000, 1)} <small>mT</small></strong><small>Δm = {signed(rawMass - zeroCurrentMass)} g</small></div>
            </>}
            {mode === 'spring' && <>
              <div><span>Độ dãn mỗi lò xo</span><strong>{number(result.extension * 1000)} <small>mm</small></strong><small>I = 0: {number(p.wireMass * p.gravity * 500 / p.stiffness)} mm</small></div>
              <div><span>Lực căng mỗi lò xo</span><strong>{number(result.tension * 1000)} <small>mN</small></strong><small>{result.taut ? 'Lò xo đang căng' : 'Lò xo đã chùng'}</small></div>
            </>}
            {mode === 'lever' && <>
              <div><span>Mômen tổng tại vị trí ngang</span><strong>{signed(result.torque * 1000)} <small>mN·m</small></strong><small>{result.balanced ? 'Cân bằng' : result.torque > 0 ? 'Bên dây đi xuống' : 'Bên đối trọng đi xuống'}</small></div>
              <div><span>Đối trọng để cân bằng</span><strong>{result.requiredMass === null ? '—' : number(result.requiredMass * 1000, 3)} <small>g</small></strong><small>{result.requiredMass === null ? 'Hãy đảo chiều lực từ' : 'Đặt bên phải trục quay'}</small></div>
            </>}
          </div>
          <p className="balance-instruction">{experiment.instruction}</p>
          {mode === 'digital' && !result.contact && <p className="balance-warning">Nam châm mất tiếp xúc với mặt cân. Số chỉ này không dùng để suy ra B.</p>}
          {mode === 'spring' && !result.taut && <p className="balance-warning">Lò xo chùng. Dây đã ra khỏi trạng thái cân bằng đang xét.</p>}
        </section>

        <aside className="balance-panel balance-controls" aria-label="Điều chỉnh thí nghiệm">
          <div className="balance-panel-head"><h2>Thông số</h2><button className="balance-icon-button" aria-label="Đặt lại thông số" title="Đặt lại thông số" onClick={() => openExperiment(mode)}><RotateCcw size={16}/></button></div>
          <Slider name="Dòng điện I" unit="A" value={settings.current} min={-6} max={6} step={.01} digits={2} change={v => update('current', v)}/>
          <div className="balance-actions">
            <button onClick={() => update('current', -settings.current)}><ArrowLeftRight size={14}/>Đảo dòng</button>
            <button aria-pressed={p.polarity < 0} onClick={() => update('polarity', p.polarity === 1 ? -1 : 1)}><Magnet size={14}/>Đảo cực N/S</button>
          </div>
          <Slider name="Cảm ứng từ B" unit="mT" value={p.field * 1000} min={0} max={500} change={v => update('field', v / 1000)}/>
          <Slider name="Chiều dài trong từ trường L" unit="cm" value={p.length * 100} min={2} max={30} step={.1} digits={1} change={v => update('length', v / 100)}/>
          <Slider name="Góc đặt dây α" unit="°" value={p.angle} min={0} max={180} change={v => update('angle', v)}/>
          <Slider name="Số vòng dây n" unit="vòng" value={p.turns} min={1} max={5} change={v => update('turns', v)}/>
          <div className="balance-controls-extra">
            {mode === 'digital' && <>
              <Slider name="Khối lượng nam châm" unit="g" value={p.magnetMass * 1000} min={50} max={650} step={.01} digits={2}
                change={v => { update('magnetMass', v / 1000); setTare(null); }}/>
              <div className="balance-actions">
                <button onClick={() => setTare(rawMass)} disabled={p.current !== 0} aria-pressed={tare !== null}>Trừ bì (I = 0)</button>
                {tare !== null && <button onClick={() => setTare(null)}>Bỏ trừ bì</button>}
              </div>
            </>}
            {mode === 'spring' && <>
              <Slider name="Khối lượng dây" unit="g" value={p.wireMass * 1000} min={10} max={100} change={v => update('wireMass', v / 1000)}/>
              <Slider name="Độ cứng mỗi lò xo k" unit="N/m" value={p.stiffness} min={5} max={80} change={v => update('stiffness', v)}/>
            </>}
            {mode === 'lever' && <>
              <Slider name="Cánh tay đòn phía dây a" unit="cm" value={p.wireArm * 100} min={5} max={30} change={v => update('wireArm', v / 100)}/>
              <Slider name="Cánh tay đòn phía đối trọng b" unit="cm" value={p.massArm * 100} min={10} max={45} change={v => update('massArm', v / 100)}/>
              <Slider name="Khối lượng đối trọng" unit="g" value={p.counterMass * 1000} min={0} max={50} step={counterMassStep * 1000} digits={3} change={v => update('counterMass', v / 1000)}/>
              <div className="balance-actions"><button disabled={result.requiredMass === null || result.requiredMass > .05}
                onClick={() => { if (result.requiredMass !== null) update('counterMass', Math.round(result.requiredMass / counterMassStep) * counterMassStep); }}>Đặt đối trọng cân bằng</button></div>
            </>}
          </div>
        </aside>

        <section className="balance-panel balance-results" aria-labelledby="balance-results-title">
          <div className="balance-panel-head"><h2 id="balance-results-title">Đồ thị và số liệu</h2>
            <label>Trục ngang <select value={axis} onChange={event => setAxis(event.target.value as GraphAxis)}>
              <option value="current">Dòng điện I</option><option value="length">Chiều dài L</option><option value="angle">Góc đặt dây α</option>
            </select></label>
          </div>
          <BalanceGraph axis={axis} parameters={p} points={points}/>
          <div className="balance-actions balance-log-actions">
            <button className="balance-primary" onClick={recordPoint}><Plus size={15}/>Ghi số liệu</button>
            <button disabled={!points.length} onClick={() => downloadPoints(points, mode)}><ArrowDownToLine size={15}/>Tải CSV</button>
            <span role="status">{points.length} lần đo</span>
          </div>
          {!!points.length && <div className="balance-table-wrap">
            <table>
              <thead><tr><th scope="col">Lần</th><th scope="col">I (A)</th><th scope="col">B (mT)</th><th scope="col">Chiều B</th><th scope="col">L (cm)</th><th scope="col">α (°)</th><th scope="col">n</th><th scope="col">Fᵧ (mN)</th><th scope="col">{experiment.reading}</th></tr></thead>
              <tbody>{points.map(({parameters: sample, force, reading}, index) => <tr key={index}>
                <th scope="row">{index + 1}</th><td>{number(sample.current)}</td><td>{number(sample.field * 1000, 0)}</td><td>{sample.polarity === 1 ? '−z' : '+z'}</td><td>{number(sample.length * 100, 1)}</td><td>{sample.angle}</td><td>{sample.turns}</td><td>{signed(force * 1000)}</td><td>{number(reading)}</td>
              </tr>)}</tbody>
            </table>
          </div>}
        </section>

        <section className="balance-panel balance-theory" aria-label="Công thức và giả định">
          <h2>Công thức</h2>
          <p className="balance-equation">|Fᵧ| = nB|I|L sin α</p>
          <p className="balance-equation">{experiment.formula}</p>
          <p>{experiment.explanation}</p>
          <details id="balance-notes">
            <summary>Giả định và quy ước dấu</summary>
            <p>Lực theo chiều hướng lên mang dấu dương. Ở góc 90°, dòng dương chạy từ P đến Q. Khi đảo dòng hoặc đảo cực nam châm, chiều của lực từ đổi.</p>
            <p>Từ trường được coi là đều trong khe nam châm. L là chiều dài dây nằm trong vùng đó. Cân điện tử có độ chia 0,01 g và mô phỏng dùng g = 9,80 m/s². Đồ thị hiển thị lực tính từ mô hình.</p>
            <p>Chiều dài mũi tên và chuyển động của dụng cụ được phóng đại để dễ quan sát. Dùng số chỉ để đọc giá trị đo.</p>
            <p>Tài liệu 0304, <i>Thí nghiệm về tương tác từ – Cân dòng điện</i>, tr. 1, 3, 5, 9–10, 19, 23, 26–28.</p>
            <a href="https://openstax.org/books/university-physics-volume-2/pages/11-4-magnetic-force-on-a-current-carrying-conductor" target="_blank" rel="noreferrer">Lực từ lên dây dẫn · OpenStax ↗</a>
          </details>
        </section>
      </div>
    </main>
  </div>;
}
