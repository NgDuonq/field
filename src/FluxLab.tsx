import {Component, lazy, Suspense, useEffect, useState, type CSSProperties, type ReactNode} from 'react';
import {ArrowLeftRight, Lightbulb, Circle, Magnet, Pause, Play, RotateCcw, Scan, Square, Waypoints} from 'lucide-react';
import {LabNav} from './LabNav';
import {FluxGraph} from './FluxGraph';
import {defaultFlux, fluxReading, isSplitField, type FluxMode, type FluxSettings} from './fluxPhysics';
import './currentBalance.css';
import './flux.css';

const Scene = lazy(()=>import('./FluxScene'));

const models = {
  rotate:{label:'Quay khung',icon:RotateCcw,description:'Xoay khung từ 0° đến 360°. Từ thông đổi dấu khi khung đi qua vị trí θ = 90° hoặc θ = 270°.'},
  field:{label:'Thay đổi B',icon:Magnet,description:'Điều chỉnh độ lớn của từ trường đều và giữ nguyên khung. Thử tăng gấp đôi B để so sánh từ thông.'},
  area:{label:'Thay đổi diện tích S',icon:Square,description:'Đổi cạnh khung vuông hoặc đường kính vòng tròn. So sánh từ thông theo diện tích S trên đồ thị.'},
  entry:{label:'Ra vào vùng từ',icon:Scan,description:'Dịch chuyển khung qua ranh giới. Trong vùng tô xanh, B đều. Bên ngoài, B = 0. Phần diện tích nằm trong vùng xanh mới đóng góp từ thông.'},
  zones:{label:'Hai vùng từ trường',icon:Waypoints,description:'Đĩa trong và vành ngoài có trường riêng. B₂ âm biểu thị trường ở vành ngoài ngược chiều với B₁.'},
} as const;
const modes=Object.keys(models) as FluxMode[];
const format=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2});
const signed=(value:number)=>format.format(Math.abs(value)<1e-9 ? 0 : value);
const flux=(value:number)=>Math.abs(value)>=1e-3 ? `${signed(value*1000)} mWb` : `${signed(value*1e6)} µWb`;

function Slider({label,value,min,max,step=1,unit,onChange}: {
  label:string;value:number;min:number;max:number;step?:number;unit:string;onChange:(number:number)=>void;
}) {
  return <label className="balance-slider">
    <span>{label}<strong>{format.format(value)} <small>{unit}</small></strong></span>
    <input type="range" aria-label={label} min={min} max={max} step={step} value={value}
      onChange={event=>onChange(Number(event.target.value))}
      style={{'--balance-fill':`${(value-min)/(max-min)*100}%`} as CSSProperties}/>
    <span className="balance-range"><span>{min}</span><span>{max} {unit}</span></span>
  </label>;
}

class SceneFallback extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){
    return this.state.failed ? <p className="balance-render-message" role="status">Không thể mở 3D. Số đo và đồ thị vẫn hoạt động.</p> : this.props.children;
  }
}

export default function FluxLab(){
  const [mode,setMode]=useState<FluxMode>('rotate');
  const [p,setSettings]=useState(defaultFlux);
  const [top,setTop]=useState(false);
  const [guides,setGuides]=useState(true);
  const [playing,setPlaying]=useState(false);
  const reading=fluxReading(mode,p);
  const sign=Math.abs(reading.single)<1e-12 ? 'Bằng 0' : reading.single>0 ? 'Dương' : 'Âm';

  useEffect(()=>{
    if(!playing || mode!=='rotate') return;
    let last=performance.now(), frame=0;
    const tick=(now:number)=>{
      const dt=now-last;
      if(dt>=40){
        last=now;
        setSettings(previous=>({...previous,angle:(previous.angle+Math.min(dt,120)*.045)%360}));
      }
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[mode,playing]);

  function change(values:Partial<FluxSettings>){
    setSettings(previous=>({...previous,...values}));
  }
  function open(next:FluxMode){
    if(next===mode) return;
    setPlaying(false);
    setMode(next);
    setTop(next==='zones');
    if(next==='field' || next==='area') change({angle:0});
  }
  function reset(){
    setPlaying(false);
    setSettings({...defaultFlux,angle:mode==='rotate' ? defaultFlux.angle : 0});
    setTop(mode==='zones');
    setGuides(true);
  }

  return <div className="balance-page flux-page" lang="vi">
    <LabNav page="flux"/>
    <main className="balance-main">
      <div className="balance-heading">
        <div><h1>Từ thông<span>.</span></h1><p>Quan sát phần từ trường xuyên qua khung dây và đo từ thông theo từng cách bố trí.</p></div>
        <div className="flux-next-links"><a className="flux-induction-link" href="#tu-thong-den"><Lightbulb size={17}/>Thắp sáng bóng đèn</a><a className="flux-induction-link" href="#cam-ung-dien-tu">Bài 07 · Cảm ứng điện từ →</a></div>
      </div>
      <div className="balance-tabs flux-tabs" role="group" aria-label="Chọn mô hình từ thông">
        {modes.map(key=>{
          const {label,icon:Icon}=models[key];
          return <button key={key} aria-pressed={mode===key} onClick={()=>open(key)}><Icon size={16}/>{label}</button>;
        })}
      </div>
      <div className="balance-layout flux-layout">
        <section className="balance-panel balance-stage" aria-label={models[mode].label}>
          <div className="balance-panel-head">
            <h2>{models[mode].label}</h2>
            <div className="balance-actions flux-actions">
              <button aria-pressed={top} onClick={()=>setTop(value=>!value)}>{top?'Nhìn phối cảnh':'Nhìn dọc B'}</button>
              <button aria-pressed={guides} onClick={()=>setGuides(value=>!value)}>Đường sức và pháp tuyến</button>
              {mode==='rotate'&&<button aria-pressed={playing} onClick={()=>setPlaying(value=>!value)}>
                {playing?<Pause size={14}/>:<Play size={14}/>} {playing?'Tạm dừng':'Quay đều'}
              </button>}
            </div>
          </div>
          <div className="balance-viewport flux-viewport" role="group" aria-label="Mô phỏng 3D từ thông">
            <SceneFallback><Suspense fallback={<p className="balance-render-message" role="status">Đang tải mô hình 3D…</p>}>
              <Scene mode={mode} p={p} top={top} guides={guides}/>
            </Suspense></SceneFallback>
          </div>
          <div className="balance-legend flux-key">
            <span>Khung dây</span><span>{top?'⊙ B hướng về người xem':'Đường sức B'}</span>{top&&mode==='zones'&&p.outerField<0&&<span className="flux-opposite">⊗ B₂ hướng ra xa</span>}<span>{mode==='zones'?'Ranh giới hai vùng':'Pháp tuyến n và diện tích chiếu'}</span>
          </div>
          <div className="balance-values">
            <div><span>Từ thông mỗi vòng Φ₁</span><strong>{flux(reading.single)}</strong><small>{sign}</small></div>
            <div><span>Tổng từ thông móc vòng NΦ₁</span><strong>{flux(reading.linked)}</strong><small>{p.turns} vòng giống nhau</small></div>
            {mode==='zones'
              ? <div><span>Đĩa trong / vành ngoài</span><strong className="flux-pair">{flux(reading.innerFlux)} / {flux(reading.outerFlux)}</strong><small>Đóng góp vào Φ₁</small></div>
              : <div><span>{mode==='entry'?'Diện tích trong vùng B':'Diện tích chiếu vuông góc B'}</span>
                  <strong>{format.format(reading.projectedArea*1e4)} <small>cm²</small></strong>
                  <small>{mode==='entry'?`Toàn khung ${format.format(reading.area*1e4)} cm²`:`Góc giữa n và B: ${format.format(reading.incidence)}°`}</small></div>}
          </div>
          <p className="balance-instruction">{models[mode].description}</p>
        </section>

        <aside className="balance-panel balance-controls flux-controls" aria-label="Thông số từ thông">
          <div className="balance-panel-head"><h2>Thông số</h2><button className="balance-icon-button" onClick={reset} aria-label="Đặt lại thông số"><RotateCcw size={16}/></button></div>
          {mode!=='zones'&&<div className="balance-actions flux-shape" role="group" aria-label="Hình dạng khung">
            <button aria-pressed={p.shape==='square'} onClick={()=>change({shape:'square'})}><Square size={13}/>Hình vuông</button>
            <button aria-pressed={p.shape==='circle'} onClick={()=>change({shape:'circle'})}><Circle size={13}/>Hình tròn</button>
          </div>}
          {!isSplitField(mode)&&<Slider label="Góc quay θ" value={Math.round(p.angle)} min={0} max={360} unit="°" onChange={angle=>{setPlaying(false);change({angle});}}/>}
          {mode==='rotate'&&<div className="balance-actions flux-angles" aria-label="Góc quay mẫu" role="group">
            {[0,90,180,270].map(angle=><button key={angle} onClick={()=>{setPlaying(false);change({angle});}}>{angle}°</button>)}
          </div>}
          {mode==='entry'&&<Slider label="Vị trí khung" value={p.insertion} min={0} max={100} unit="%" onChange={insertion=>change({insertion})}/>}
          <Slider label={mode==='zones'?'Cảm ứng từ ở đĩa B₁':'Cảm ứng từ B'} value={p.field} min={0} max={100} unit="mT" onChange={field=>change({field})}/>
          {mode==='zones'&&<>
            <Slider label="Cảm ứng từ ở vành B₂" value={p.outerField} min={-100} max={100} unit="mT" onChange={outerField=>change({outerField})}/>
            <Slider label="Tỉ lệ bán kính đĩa trong" value={p.innerRatio} min={15} max={90} unit="%" onChange={innerRatio=>change({innerRatio})}/>
            <div className="balance-actions"><button onClick={()=>change({innerRatio:50,field:60,outerField:-20})}>Thử triệt tiêu</button></div>
          </>}
          <Slider label={reading.shape==='circle'?'Đường kính':'Cạnh khung'} value={p.size} min={6} max={24} unit="cm" onChange={size=>change({size})}/>
          <Slider label="Số vòng dây N" value={p.turns} min={1} max={20} unit="vòng" onChange={turns=>change({turns})}/>
          <div className="balance-actions"><button aria-pressed={p.normal<0} onClick={()=>change({normal:p.normal===1?-1:1})}><ArrowLeftRight size={14}/>Đảo pháp tuyến n</button></div>
          <div className="flux-formula"><strong>{mode==='zones'?'Φ₁ = ±(B₁S₁ + B₂S₂)':mode==='entry'?'Φ₁ = ±B·S trong vùng':'Φ₁ = B S cos α'}</strong>
          <small>{mode==='zones'?'Dấu ± phụ thuộc vào chiều pháp tuyến n.':mode==='entry'?'Dấu ± phụ thuộc vào chiều pháp tuyến n.':'α là góc giữa B và n, pháp tuyến của mặt khung.'}</small></div>
        </aside>
        <section className="balance-panel balance-results">
          <div className="balance-panel-head"><h2>Đồ thị từ thông</h2></div>
          <FluxGraph mode={mode} p={p}/>
          <p className="balance-plot-key"><span>Các thông số khác được giữ cố định</span><span>Giá trị hiện tại</span></p>
        </section>
        <section className="balance-panel balance-theory">
          <h2>Cách đọc từ thông</h2>
          <p>Khi n cùng chiều B, Φ₁ dương. Khi n vuông góc B, Φ₁ bằng 0. Đảo n thì Φ₁ đổi dấu dù khung vẫn ở nguyên vị trí.</p>
          <p>Từ thông là đại lượng vô hướng có dấu. Đơn vị SI là vêbe, 1 Wb = 1 T·m². Đường sức vẽ trong mô hình chỉ minh họa.</p>
          <p>Tài liệu tham chiếu: 0306 - Từ thông, tr. 1–3 và 9.</p>
        </section>
      </div>
    </main>
  </div>;
}
