import {Component, lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import {Activity, BookOpen, Hand, Lightbulb, Magnet, Pause, Play, RotateCcw, Zap} from 'lucide-react';
import {LabNav} from './LabNav';
import {currentDirection, LenzCases, LenzPrinciple, LiveLenzGuide} from './LenzGuide';
import {eddySamples, faradayReading, farGap, initialPendulumEnergy, lenzReading, nearGap, releasePendulums, stepPendulums} from './inductionLessonPhysics';
import './currentBalance.css';
import './inductionLesson.css';

const Scene=lazy(()=>import('./InductionLessonScene'));
const number=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2});
const show=(value:number,unit:string)=>`${number.format(Math.abs(value)<1e-9?0:value)} ${unit}`;

function Slider({name,value,min,max,step=1,unit,change}: {
  name:string;value:number;min:number;max:number;step?:number;unit:string;change:(v:number)=>void;
}){
  return <label className="balance-slider">
    <span>{name}<strong>{show(value,unit)}</strong></span>
    <input type="range" aria-label={name} min={min} max={max} step={step} value={value}
      style={{'--balance-fill': `${100*(value-min)/(max-min)}%`} as CSSProperties}
      onChange={event=>change(Number(event.target.value))}/>
  </label>;
}

class SceneBoundary extends Component<{children:ReactNode},{failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<p className="balance-render-message">Không thể mở 3D. Bạn vẫn có thể theo dõi các số đo.</p>:this.props.children;}
}

function Stage({name,children}: {name:string;children:ReactNode}){
  return <div className="balance-viewport induction-lesson-viewport" role="group" aria-label={name}>
    <SceneBoundary><Suspense fallback={<p className="balance-render-message" role="status">Đang tải mô hình 3D…</p>}>{children}</Suspense></SceneBoundary>
  </div>;
}

function LenzExperiment(){
  const [north,setNorth]=useState(true);
  const [closed,setClosed]=useState(true);
  const [speed,setSpeed]=useState(8);
  const [held,setHeld]=useState(false);
  const [dragVelocity,setDragVelocity]=useState(0);
  const [dragPeak,setDragPeak]=useState<number|null>(null);
  const [motion,setMotion]=useState<{gap:number;target:number|null}>({gap:farGap,target:null});
  const stage=useRef<HTMLElement>(null);
  const {target,gap}=motion;
  const velocity=held?dragVelocity:target===null?0:Math.sign(target-gap)*speed/100;

  useEffect(()=>{
    if(target===null) return;
    let frame=0, last=performance.now();
    const advance=(now:number)=>{
      if(now-last>=30){
        const distance=Math.min((now-last)/1000,.09)*speed/100;
        last=now;
        setMotion(previous=>{
          if(previous.target===null) return previous;
          const remaining=previous.target-previous.gap;
          if(Math.abs(remaining)<=distance) return {gap:previous.target,target:null};
          return {...previous,gap:previous.gap+Math.sign(remaining)*distance};
        });
      }
      frame=requestAnimationFrame(advance);
    };
    frame=requestAnimationFrame(advance);
    return ()=>cancelAnimationFrame(frame);
  },[target,speed]);

  const reading=lenzReading(gap,velocity,north,closed);
  const {current,emf,linkage,fluxRate}=reading;
  const direction=currentDirection(reading.inducedDirection);
  const directionMark=current>0?' ↺':current<0?' ↻':'';
  const fluxTrend=fluxRate>0?'Đang tăng':fluxRate<0?'Đang giảm':'Không đổi';
  const angle=Math.atan(current/.16)*48;
  function moveMagnet(nextGap:number, nextVelocity:number){
    setMotion(previous=>previous.target===null&&previous.gap===nextGap?previous:{gap:nextGap,target:null});
    setDragVelocity(nextVelocity);
    if(nextVelocity!==0){
      const amplitude=Math.abs(lenzReading(nextGap,nextVelocity,north,closed).current);
      setDragPeak(peak=>Math.max(peak??0,amplitude));
    }
  }
  function grabMagnet(isHeld:boolean){
    if(isHeld) setDragPeak(0);
    setHeld(isHeld);
  }

  function playCase(nextNorth:boolean,approach:boolean){
    setNorth(nextNorth);
    setClosed(true);
    setDragPeak(null);
    stage.current?.scrollIntoView({behavior:'instant',block:'start'});
    setMotion(approach?{gap:farGap,target:nearGap}:{gap:nearGap,target:farGap});
  }

  return <div className="balance-layout">
    <section ref={stage} className="balance-panel balance-stage lenz-stage" aria-label="Thí nghiệm Lenz">
      <div className="balance-panel-head"><h2>Nam châm, cuộn dây và điện kế</h2></div>
      <div className="lesson-meter lesson-live-meter">
        <div className="lesson-meter-dial" role="img" aria-label={`Điện kế ${show(current*1000,'mA')}`}>
          <span>−</span><span>0</span><span>+</span>
          <i style={{transform:`rotate(${angle}deg)`}}/>
        </div>
        <div><span>Điện kế · nhìn từ phía nam châm</span><strong>{direction}{directionMark}</strong></div>
        <div className="lesson-meter-current">
          <strong>{show(current*1000,'mA')}</strong>
          <small>Đỉnh |I| lần kéo: {dragPeak===null?'—':show(dragPeak*1000,'mA')}</small>
        </div>
      </div>
      <p className="lesson-drag-guide"><Hand size={16} aria-hidden="true"/>Kéo trực tiếp nam châm lên hoặc xuống. Thử kéo nhanh, kéo chậm rồi giữ yên để quan sát kim.</p>
      <Stage name="Mô phỏng 3D định luật Lenz">
        <Scene kind="lenz" gap={gap} north={north} current={current} onMove={moveMagnet} onGrab={grabMagnet}/>
      </Stage>
      <p className="lesson-key"><span>Từ trường ngoài</span><span>Từ trường cảm ứng</span><span>Chiều dòng quanh cuộn</span></p>
      <div className="balance-values">
        <div><span>Từ thông móc vòng</span><strong>{show(linkage*1000,'mWb')}</strong><small>{fluxTrend} · d(NΦ₁)/dt = {show(fluxRate*1000,'mWb/s')}</small></div>
        <div><span>Suất điện động ℰ</span><strong>{show(emf,'V')}</strong></div>
        <div><span>Dòng I</span><strong>{show(current*1000,'mA')}</strong><small>{closed?'Mạch kín':'Mạch hở'}</small></div>
      </div>
    </section>
    <aside className="balance-panel balance-controls lesson-aside" aria-label="Điều khiển nam châm">
      <div className="balance-panel-head"><h2>Điều khiển</h2></div>
      <div className="balance-actions lesson-wide">
        <button onClick={()=>setMotion(previous=>({...previous,target:nearGap}))} disabled={held||gap===nearGap}>Đưa lại gần</button>
        <button onClick={()=>setMotion(previous=>({...previous,target:farGap}))} disabled={held||gap===farGap}>Đưa ra xa</button>
        <button onClick={()=>setMotion(previous=>({...previous,target:null}))} disabled={target===null}>Dừng nam châm</button>
      </div>
      <Slider name="Tốc độ tự động" value={speed} min={3} max={16} unit="cm/s" change={setSpeed}/>
      <div className="balance-actions lesson-wide">
        <button disabled={held} onClick={()=>{setNorth(!north);setMotion(previous=>({...previous,target:null}));}}>Đổi cực đang hướng vào cuộn · {north?'N':'S'}</button>
        <button disabled={held} onClick={()=>setClosed(!closed)}>{closed?'Mở mạch':'Đóng mạch'}</button>
      </div>
      <p className="lenz-gap lesson-wide"><span>Khoảng cách {show(gap*100,'cm')}</span><span>Tốc độ {show(Math.abs(velocity)*100,'cm/s')}</span></p>
      <LiveLenzGuide reading={reading} north={north} velocity={velocity}/>
    </aside>
    <LenzCases onPlay={playCase} disabled={held}/>
    <LenzPrinciple/>
  </div>;
}

type Ramp={initial:number;final:number;duration:number;area:number;turns:number;resistance:number;closed:boolean};
const preset:Ramp={initial:20,final:80,duration:.5,area:100,turns:100,resistance:10,closed:true};

function FaradayPlot({p,time}: {p:Ramp;time:number}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const ctx=ref.current?.getContext('2d');
    if(!ctx) return;
    const xs=[-.25,0,p.duration,p.duration+.25];
    const x=(t:number)=>63+(t+.25)/(p.duration+.5)*523;
    const fieldScale=Math.max(1,Math.abs(p.initial),Math.abs(p.final));
    const voltage=-p.turns*p.area*1e-7*(p.final-p.initial)/p.duration;
    ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,620,230);
    ctx.font='14px system-ui';ctx.textAlign='left';
    for(const [center,color,name,scale] of [[63,'#7ce5e2','B (mT)',fieldScale],[154,'#ffc583','ℰ (V)',Math.abs(voltage)]] as const){
      ctx.strokeStyle='#435d6a';ctx.lineWidth=1;ctx.beginPath();
      ctx.moveTo(63,center);ctx.lineTo(586,center);ctx.stroke();
      ctx.fillStyle=color;ctx.fillText(name,12,center+5);ctx.fillText(`±${number.format(scale)}`,541,center-44);
    }
    ctx.strokeStyle='#7ce5e2';ctx.lineWidth=3;ctx.beginPath();
    const fields=[p.initial,p.initial,p.final,p.final];
    xs.forEach((t,i)=>{const y=63-fields[i]/fieldScale*32;if(i)ctx.lineTo(x(t),y);else ctx.moveTo(x(t),y);});
    ctx.stroke();
    ctx.strokeStyle='#ffc583';ctx.beginPath();
    const level=154-Math.sign(voltage)*32;
    ctx.moveTo(x(xs[0]),154);ctx.lineTo(x(0),154);ctx.lineTo(x(0),level);
    ctx.lineTo(x(p.duration),level);ctx.lineTo(x(p.duration),154);ctx.lineTo(x(xs[3]),154);ctx.stroke();
    ctx.strokeStyle='#d0e0e4';ctx.lineWidth=1;ctx.setLineDash([4,4]);ctx.beginPath();
    ctx.moveTo(x(time),17);ctx.lineTo(x(time),195);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='#aebfcb';ctx.textAlign='center';
    xs.forEach(t=>ctx.fillText(number.format(t),x(t),213));
    ctx.fillText('t (s)',325,229);
  },[p,time]);
  return <canvas className="balance-chart" ref={ref} width={1240} height={460} role="img"
    aria-label="Đồ thị cảm ứng từ và suất điện động trước, trong và sau giai đoạn biến thiên"/>;
}

function FaradayExperiment(){
  const [p,set]=useState(preset);
  const [time,setTime]=useState(.25);
  const [answer,setAnswer]=useState<string|null>(null);
  const [playing,setPlaying]=useState(false);
  const cursor=useRef(time);
  const end=p.duration+.25;

  useEffect(()=>{
    if(!playing) return;
    let frame=0;
    let last=performance.now();
    const advance=(now:number)=>{
      if(now-last>=28){
        const step=Math.min((now-last)/1000,.1)*(end+.25)/4.5;
        last=now;
        cursor.current=Math.min(end,cursor.current+step);
        setTime(cursor.current);
        if(cursor.current===end){setPlaying(false);return;}
      }
      frame=requestAnimationFrame(advance);
    };
    frame=requestAnimationFrame(advance);
    return ()=>cancelAnimationFrame(frame);
  },[end,playing]);

  function seek(next:number){
    cursor.current=next;
    setTime(next);
    setPlaying(false);
  }
  function play(){
    cursor.current=-.25;
    setTime(-.25);
    setPlaying(true);
  }
  const r=faradayReading(p.initial/1000,p.final/1000,p.duration,p.area/1e4,p.turns,p.resistance,p.closed,time);
  function change(next:Partial<Ramp>){
    set(previous=>({...previous,...next}));
    if(next.duration!==undefined) seek(next.duration/2);
  }
  return <div className="balance-layout">
    <section className="balance-panel balance-stage" aria-label="Thí nghiệm Faraday">
      <div className="balance-panel-head">
        <h2>Cuộn dây trong từ trường biến thiên</h2>
        <div className="balance-actions">
          {playing
            ? <button className="lesson-play" onClick={()=>setPlaying(false)}><Pause size={15}/>Tạm dừng</button>
            : <button className="lesson-play" onClick={play}><Play size={15}/>Phát từ đầu</button>}
        </div>
      </div>
      <Stage name="Mô phỏng 3D định luật Faraday"><Scene kind="faraday" field={r.field} current={r.current} area={p.area}/></Stage>
      <p className="lesson-key"><span>Đường sức ngoài</span><span>Từ trường cảm ứng</span><span>Chiều dòng quanh cuộn</span></p>
      <Slider name="Thời điểm quan sát" value={time} min={-.25} max={end} step={.01} unit="s" change={seek}/>
      <div className="balance-actions lesson-wide">
        <button onClick={()=>seek(-.20)}>Trước khi B đổi</button>
        <button onClick={()=>seek(p.duration/2)}>Trong lúc B đổi</button>
        <button onClick={()=>seek(p.duration+.20)}>Sau khi B đổi</button>
      </div>
      <div className="balance-values lesson-readings">
        <div><span>Cảm ứng từ B</span><strong>{show(r.field*1000,'mT')}</strong></div>
        <div><span>Suất điện động ℰ</span><strong>{show(r.emf,'V')}</strong></div>
        <div><span>Dòng I</span><strong>{show(r.current*1000,'mA')}</strong></div>
      </div>
      <div className="lesson-plot"><FaradayPlot p={p} time={time}/></div>
      <div className="lesson-note">
        <h3>Thử tính nhanh</h3>
        <p>Ở cấu hình mẫu, B tăng đều từ 20 mT lên 80 mT trong 0,5 s. Cuộn có 100 vòng, mỗi vòng 100 cm². Độ lớn suất điện động là bao nhiêu?</p>
        <div className="balance-actions">{['0,012 V','0,12 V','1,2 V'].map(choice=>
          <button key={choice} aria-pressed={answer===choice} onClick={()=>setAnswer(choice)}>{choice}</button>)}</div>
        {answer&&<p role="status">{answer==='0,12 V'?'Đúng.':'Kết quả là 0,12 V.'} Tính 100 × 0,01 × 0,06 / 0,5 = 0,12 V.</p>}
      </div>
    </section>
    <aside className="balance-panel balance-controls lesson-aside" aria-label="Thông số Faraday">
      <div className="balance-panel-head"><h2>Thông số</h2><button className="balance-icon-button" aria-label="Khôi phục cấu hình mẫu" onClick={()=>{set(preset);seek(.25);}}><RotateCcw size={16}/></button></div>
      <Slider name="B ban đầu" value={p.initial} min={-100} max={100} unit="mT" change={initial=>change({initial})}/>
      <Slider name="B cuối" value={p.final} min={-100} max={100} unit="mT" change={final=>change({final})}/>
      <Slider name="Thời gian biến thiên" value={p.duration} min={.1} max={2} step={.05} unit="s" change={duration=>change({duration})}/>
      <Slider name="Diện tích mỗi vòng" value={p.area} min={20} max={250} unit="cm²" change={area=>change({area})}/>
      <Slider name="Số vòng dây" value={p.turns} min={1} max={200} unit="vòng" change={turns=>change({turns})}/>
      <Slider name="Điện trở mạch" value={p.resistance} min={2} max={30} unit="Ω" change={resistance=>change({resistance})}/>
      <div className="balance-actions lesson-wide"><button onClick={()=>change({closed:!p.closed})}>{p.closed?'Mở mạch':'Đóng mạch'}</button></div>
      <div className="lesson-note lesson-wide"><b>ℰ = −N·ΔΦ₁/Δt</b><p>Ở đây B vuông góc mặt khung, nên Φ₁ = B·S. B âm hướng ngược pháp tuyến. Khi B giữ nguyên, ℰ về 0.</p></div>
    </aside>
  </div>;
}

function EddyExperiment(){
  const [pendulums,setPendulums]=useState(releasePendulums);
  const [strength,setStrength]=useState(85);
  const [slow,setSlow]=useState(false);
  const [running,setRunning]=useState(false);
  useEffect(()=>{
    if(!running) return;
    let frame=0,last=performance.now();
    const advance=(now:number)=>{
      if(now-last>=28){
        const dt=Math.min((now-last)/1000,.1);last=now;
        setPendulums(previous=>stepPendulums(previous,strength/100,slow?dt*.4:dt));
      }
      frame=requestAnimationFrame(advance);
    };
    frame=requestAnimationFrame(advance);
    return ()=>cancelAnimationFrame(frame);
  },[running,slow,strength]);
  return <div className="balance-layout">
    <section className="balance-panel balance-stage" aria-label="Con lắc Foucault">
      <div className="balance-panel-head">
        <h2>Ba tấm đi qua khe nam châm</h2>
        <div className="balance-actions">
          <button onClick={()=>setRunning(!running)}>{running?'Tạm dừng':'Thả con lắc'}</button>
          <button onClick={()=>{setPendulums(releasePendulums());setRunning(false);}}>Đặt lại ba tấm</button>
          <button aria-pressed={slow} onClick={()=>setSlow(!slow)}>Quay chậm</button>
        </div>
      </div>
      <Stage name="Mô phỏng 3D dòng điện Foucault"><Scene kind="eddy" pendulums={pendulums} field={strength/100} running={running}/></Stage>
      <div className="balance-values lesson-readings">{eddySamples.map((sample,i)=>{
        const state=pendulums[i];
        const heat=Math.min(100,Math.max(0,100*state.heat/initialPendulumEnergy));
        return <div key={sample.name}><span>{sample.name}</span><strong>{show(Math.abs(state.angle)*180/Math.PI,'°')}</strong>
          <progress className="lesson-heat" value={heat} max={100} aria-label={`Tỉ lệ cơ năng đã chuyển thành nhiệt của ${sample.name}`}/>
          <small>Nhiệt tích lũy tương đối: {number.format(state.heat)}</small></div>;
      })}</div>
    </section>
    <aside className="balance-panel balance-controls lesson-aside" aria-label="Điều khiển phanh điện từ">
      <div className="balance-panel-head"><h2>Phanh điện từ</h2></div>
      <Slider name="Độ mạnh từ trường" value={strength} min={0} max={100} unit="%" change={setStrength}/>
      <div className="lesson-note lesson-wide">
        <p>Các tấm được thả từ cùng một góc. Tấm nhôm liền cho dòng xoáy khép kín dễ hơn nên bị hãm mạnh. Rãnh cắt hạn chế vòng dòng lớn. Tấm cách điện gần như không sinh dòng xoáy.</p>
        <p>Năng lượng cơ học chuyển thành nhiệt. Đây là nguyên lý dùng trong phanh điện từ và nung cảm ứng. Lõi ghép lá cách điện giúp giảm tổn hao do dòng xoáy.</p>
        <p>Các chấm sáng chạy theo chiều dòng xoáy. Thanh màu cam cho biết phần cơ năng ban đầu đã chuyển thành nhiệt trong mô hình.</p>
      </div>
    </aside>
  </div>;
}

const tabs=[
  {id:'lenz',name:'Điện kế và Lenz',Icon:Magnet},
  {id:'faraday',name:'Suất điện động Faraday',Icon:Zap},
  {id:'eddy',name:'Dòng điện Foucault',Icon:Activity},
] as const;

export default function InductionLesson(){
  const [tab,setTab]=useState<typeof tabs[number]['id']>('lenz');
  return <div className="balance-page lesson-page" lang="vi">
    <LabNav page="lesson"/>
    <main className="balance-main">
      <div className="balance-heading">
        <div><p className="lesson-kicker"><BookOpen size={14}/> Bài 07</p><h1>Cảm ứng điện từ<span>.</span></h1>
          <p>Quan sát khi nào có dòng cảm ứng, xác định chiều dòng và đo suất điện động.</p></div>
        <a className="lesson-lamp-link" href="#tu-thong-den"><Lightbulb size={17}/>Thắp sáng bóng đèn</a>
      </div>
      <div className="balance-tabs" role="group" aria-label="Chọn thí nghiệm bài 07">
        {tabs.map(({id,name,Icon})=><button key={id} aria-pressed={id===tab} onClick={()=>setTab(id)}><Icon size={16}/>{name}</button>)}
      </div>
      {tab==='lenz'?<LenzExperiment/>:tab==='faraday'?<FaradayExperiment/>:<EddyExperiment/>}
      <section className="balance-panel balance-theory lesson-recap" aria-label="Kiến thức bài 07">
        <h2>Ghi nhớ bài 07</h2>
        <p>Từ thông biến thiên sinh ra suất điện động cảm ứng. Dòng cảm ứng xuất hiện khi mạch kín. Từ trường do dòng này tạo ra chống lại sự biến thiên từ thông đã sinh ra nó.</p>
        <p>Độ lớn suất điện động tăng theo tốc độ biến thiên từ thông. Với N vòng như nhau, ℰ = −N·dΦ₁/dt. Trong một khoảng thời gian, thay đạo hàm bằng ΔΦ₁/Δt để tính suất điện động trung bình.</p>
        <p>Dòng Foucault khép vòng trong vật dẫn. Tác dụng hãm và tỏa nhiệt có ích trong một số thiết bị và gây tổn hao ở thiết bị khác.</p>
        <small>Tài liệu bài 0307, trang 1–2. <a href="https://openstax.org/books/university-physics-volume-2/pages/13-2-lenzs-law" target="_blank" rel="noreferrer">Định luật Lenz</a> · <a href="https://openstax.org/books/university-physics-volume-2/pages/13-5-eddy-currents" target="_blank" rel="noreferrer">Dòng Foucault</a></small>
      </section>
    </main>
  </div>;
}
