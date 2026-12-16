import {Component, lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import {ArrowLeft, ArrowLeftRight, Lightbulb, Magnet, Pause, Play, RotateCcw, Scan, Zap} from 'lucide-react';
import {LabNav} from './LabNav';
import {defaultInduction, inductionReading, type InductionMode, type InductionSettings} from './inductionPhysics';
import './currentBalance.css';
import './induction.css';

const Scene = lazy(()=>import('./InductionScene'));
const tau = 2*Math.PI;
const examples = {
  magnet:{label:'Di chuyển nam châm',icon:Magnet, note:'Cho nam châm tiến lại gần rồi ra xa cuộn dây. Quan sát dòng đổi chiều khi nam châm đổi hướng.'},
  boundary:{label:'Ra vào vùng từ',icon:Scan,note:'Đèn chỉ sáng khi diện tích khung nằm trong vùng từ trường đang thay đổi. Đèn tắt khi cả khung ở hẳn trong hoặc ngoài vùng từ.'},
  generator:{label:'Máy phát xoay chiều',icon:Zap,note:'Cuộn dây quay đều trong từ trường. Dòng đổi chiều sau mỗi nửa vòng. Hai vành trượt đưa dòng điện ra bóng đèn.'},
} as const;
const format = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2});
const readingText = (value:number, unit:string) => `${format.format(Math.abs(value)<1e-8?0:value)} ${unit}`;

function Slider({label, value, min, max, step, unit, change}: {
  label:string;value:number;min:number;max:number;step:number;unit:string;change:(value:number)=>void;
}){
  return <label className="balance-slider">
    <span>{label}<strong>{format.format(value)} <small>{unit}</small></strong></span>
    <input type="range" aria-label={label} min={min} max={max} step={step} value={value}
      style={{'--balance-fill':`${(value-min)/(max-min)*100}%`} as CSSProperties}
      onChange={event=>change(Number(event.target.value))}/>
  </label>;
}

function WaveGraph({mode,p,phase}: {mode:InductionMode;p:InductionSettings;phase:number}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const ctx=ref.current?.getContext('2d');
    if(!ctx) return;
    const values=Array.from({length:241},(_,i)=>inductionReading(mode,p,p.direction*i*tau/240,true));
    ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,620,206);
    ctx.font='13px system-ui';
    const x=(part:number)=>57+part*535;
    const series=[
      {key:'linkage',label:'NΦ₁',unit:'Wb',color:'#a6dafa',center:55},
      {key:'emf',label:'ℰ',unit:'V',color:'#ffcf8c',center:149},
    ] as const;
    for(const item of series){
      const max=Math.max(.0001,...values.map(value=>Math.abs(value[item.key])));
      ctx.fillStyle=item.color;
      ctx.textAlign='left';
      ctx.fillText(item.label,13,item.center+4);
      ctx.textAlign='right';
      ctx.fillText(`±${format.format(max)} ${item.unit}`,590,item.center-37);
      ctx.strokeStyle='#39525f';ctx.lineWidth=1;ctx.beginPath();
      ctx.moveTo(x(0),item.center);ctx.lineTo(x(1),item.center);ctx.stroke();
      ctx.strokeStyle=item.color;ctx.lineWidth=2.4;ctx.beginPath();
      values.forEach((value,i)=>{
        const y=item.center-value[item.key]/max*31;
        if(i) ctx.lineTo(x(i/240),y);else ctx.moveTo(x(0),y);
      });
      ctx.stroke();
    }
    ctx.strokeStyle='#a4b5c4';ctx.lineWidth=1;ctx.setLineDash([4,4]);ctx.beginPath();
    const marker=x((phase*p.direction+tau)%tau/tau);
    ctx.moveTo(marker,18);ctx.lineTo(marker,181);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='#aebfcb';ctx.textAlign='center';
    for(const [fraction,label] of [[0,'0'],[.25,'¼ T'],[.5,'½ T'],[.75,'¾ T'],[1,'T']] as const) ctx.fillText(label,x(fraction),198);
  },[mode,p,phase]);
  return <canvas className="balance-chart" width={1240} height={412} ref={ref} role="img"
    aria-label="Đồ thị từ thông qua cuộn và suất điện động trong một chu kỳ khi cơ cấu chuyển động"/>;
}

class SceneFallback extends Component<{children:ReactNode},{failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<p className="balance-render-message">Không thể mở 3D. Đèn báo, số đo và đồ thị vẫn hoạt động.</p>:this.props.children;}
}

export default function InductionLab(){
  const [mode,setMode]=useState<InductionMode>('magnet');
  const [p,setSettings]=useState(defaultInduction);
  const [phase,setPhase]=useState(Math.PI/2);
  const [running,setRunning]=useState(false);
  const current=inductionReading(mode,p,phase,running);
  const lit=current.power>1e-10;

  useEffect(()=>{
    if(!running) return;
    let last=performance.now(), frame=0;
    const tick=(now:number)=>{
      if(now-last>=34){
        const dt=Math.min((now-last)/1000,.12);
        last=now;
        setPhase(value=>(value+dt*tau*p.frequency*p.direction+tau)%tau);
      }
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[p.direction,p.frequency,running]);

  function change(values:Partial<InductionSettings>){setSettings(previous=>({...previous,...values}));}
  function select(next:InductionMode){setMode(next);setPhase(next==='boundary'?0:Math.PI/2);setRunning(false);}

  return <div className="balance-page induction-page" lang="vi">
    <LabNav page="flux"/>
    <main className="balance-main">
      <a className="induction-back" href="#tu-thong"><ArrowLeft size={15}/>Về các mô hình từ thông</a>
      <a className="induction-back induction-lesson-link" href="#cam-ung-dien-tu">Bài 07 · Cảm ứng điện từ →</a>
      <div className="balance-heading">
        <div><h1>Thắp sáng bóng đèn<span>.</span></h1><p>Tạo dòng điện cảm ứng bằng cách làm thay đổi từ thông qua cuộn dây.</p></div>
      </div>
      <div className="balance-tabs" role="group" aria-label="Chọn cách tạo dòng điện">
        {(Object.keys(examples) as InductionMode[]).map(key=>{
          const {label,icon:Icon}=examples[key];
          return <button key={key} aria-pressed={mode===key} onClick={()=>{if(key!==mode)select(key);}}><Icon size={16}/>{label}</button>;
        })}
      </div>
      <div className="balance-layout">
        <section className="balance-panel balance-stage" aria-label={examples[mode].label}>
          <div className="balance-panel-head induction-actions">
            <h2>{examples[mode].label}</h2>
            <div className="balance-actions">
              <button className="induction-start" onClick={()=>setRunning(value=>!value)}>
                {running?<Pause size={15}/>:<Play size={15}/>} {running?'Dừng chuyển động':'Bắt đầu chuyển động'}
              </button>
              <button aria-pressed={p.closed} onClick={()=>change({closed:!p.closed})}>{p.closed?'Mở mạch':'Đóng mạch'}</button>
            </div>
          </div>
          <div className="balance-viewport induction-viewport" role="group" aria-label="Mô phỏng 3D thắp sáng bóng đèn">
            <SceneFallback><Suspense fallback={<p className="balance-render-message" role="status">Đang tải mô hình 3D…</p>}>
              <Scene mode={mode} p={p} phase={phase} running={running}/>
            </Suspense></SceneFallback>
          </div>
          <div className="induction-lamp" data-lit={lit} style={{'--glow':current.glow} as CSSProperties}>
            <Lightbulb size={24}/><strong>{lit?'Đèn sáng':'Đèn tắt'}</strong>
            <span>{!p.closed?'Mạch hở':current.current>0?'Dòng theo chiều quy ước →':current.current<0?'Dòng ngược chiều quy ước ←':'Không có dòng điện'}</span>
          </div>
          <div className="balance-values">
            <div><span>Suất điện động ℰ</span><strong>{readingText(current.emf,'V')}</strong></div>
            <div><span>Dòng qua đèn I</span><strong>{readingText(current.current*1000,'mA')}</strong></div>
            <div><span>Công suất đèn P</span><strong>{readingText(current.power,'W')}</strong></div>
          </div>
          <p className="balance-instruction">{examples[mode].note}</p>
        </section>
        <aside className="balance-panel balance-controls" aria-label="Thông số cảm ứng">
          <div className="balance-panel-head"><h2>Thông số</h2><button className="balance-icon-button" aria-label="Đặt lại thí nghiệm" onClick={()=>{
            setSettings(defaultInduction);select(mode);
          }}><RotateCcw size={16}/></button></div>
          <Slider label={mode==='magnet'?'B trung bình khi gần nhất':'Cảm ứng từ B'} value={p.strength} min={0} max={.5} step={.01} unit="T" change={strength=>change({strength})}/>
          <Slider label="Số vòng dây" value={p.turns} min={20} max={300} step={10} unit="vòng" change={turns=>change({turns})}/>
          <Slider label="Tần số chuyển động" value={p.frequency} min={.1} max={1.5} step={.05} unit="Hz" change={frequency=>change({frequency})}/>
          <Slider label="Điện trở bóng đèn" value={p.resistance} min={4} max={40} step={1} unit="Ω" change={resistance=>change({resistance})}/>
          <div className="balance-actions">
            <button onClick={()=>change({direction:p.direction===1?-1:1})}><ArrowLeftRight size={14}/>Đảo chiều chuyển động</button>
          </div>
          <p className="induction-linkage">Từ thông móc vòng <strong>{readingText(current.linkage,'Wb')}</strong></p>
        </aside>
        <section className="balance-panel balance-results">
          <div className="balance-panel-head"><h2>Từ thông và suất điện động</h2></div>
          <WaveGraph mode={mode} p={p} phase={phase}/>
          <p className="balance-instruction">Đường dự kiến trong một chu kỳ khi chuyển động. Nét đứt chỉ pha đang quan sát.</p>
        </section>
        <section className="balance-panel balance-theory">
          <h2>Khi nào đèn sáng?</h2>
          <p className="balance-equation">ℰ = −d(NΦ₁)/dt</p>
          <p>Thay đổi từ thông càng nhanh thì độ lớn suất điện động càng lớn. Mạch kín cho dòng I = ℰ/R và đèn nhận công suất P = I²R.</p>
          <p>Thử mở mạch khi cuộn dây đang quay. Suất điện động vẫn xuất hiện, nhưng dòng qua đèn bằng 0.</p>
          <p>Đèn được mô phỏng bằng điện trở cố định. Điện trở của dây và độ trễ nhiệt của đèn được bỏ qua.</p>
          <p><a href="https://openstax.org/books/university-physics-volume-2/pages/13-6-electric-generators-and-back-emf" target="_blank" rel="noreferrer">Máy phát điện · OpenStax ↗</a></p>
        </section>
      </div>
    </main>
  </div>;
}
