import {useEffect, useRef} from 'react';
import {fluxReading, type FluxMode, type FluxSettings} from './fluxPhysics';

const format = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2});
const axes = {
  rotate:{key:'angle', min:0,max:360,label:'Góc quay θ (°)'},
  field:{key:'field',min:0,max:100,label:'B (mT)'},
  area:{key:'size',min:6,max:24,label:'S (cm²)'},
  entry:{key:'insertion',min:0,max:100,label:'Vị trí khung (% đường kính hoặc cạnh)'},
  zones:{key:'outerField',min:-100,max:100,label:'B₂ có dấu (mT)'},
} as const;

export function FluxGraph({mode,p}: {mode:FluxMode;p:FluxSettings}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const axis = axes[mode];
  useEffect(()=>{
    const ctx=canvas.current?.getContext('2d');
    if(!ctx) return;
    const xValue = (value:number) => mode==='area' ? fluxReading(mode,{...p,size:value}).area*1e4 : value;
    const minX=xValue(axis.min), maxX=xValue(axis.max);
    const points=Array.from({length:101},(_,i)=>{
      const value=axis.min+(axis.max-axis.min)*i/100;
      return [xValue(value),fluxReading(mode,{...p,[axis.key]:value}).linked*1000];
    });
    const values=points.map(point=>point[1]);
    const extent=Math.max(.0001,...values.map(Math.abs));
    const minY=Math.min(...values)<0 ? -extent*1.1 : 0;
    const maxY=Math.max(...values)>0 || minY===0 ? extent*1.1 : 0;
    const x=(value:number)=>66+(value-minX)/(maxX-minX)*521;
    const y=(value:number)=>146-(value-minY)/(maxY-minY)*118;
    ctx.setTransform(2,0,0,2,0,0);
    ctx.clearRect(0,0,620,205);
    ctx.font='13px system-ui';
    ctx.fillStyle='#afc4d1';
    ctx.textAlign='left';
    ctx.fillText('NΦ₁ (mWb)',14,18);
    const ticks=[minY/1.1,0,maxY/1.1].filter((value,i,all)=>all.indexOf(value)===i);
    for(const tick of ticks){
      ctx.strokeStyle=tick===0 ? '#5a7383' : '#2e4351';
      ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(66,y(tick));ctx.lineTo(587,y(tick));ctx.stroke();
      ctx.textAlign='right';ctx.fillText(format.format(tick),59,y(tick)+4);
    }
    ctx.textAlign='center';
    for(let i=0;i<=4;i++){
      const value=minX+(maxX-minX)*i/4;
      ctx.fillText(format.format(value),x(value),169);
    }
    ctx.fillText(axis.label,326,193);
    ctx.strokeStyle='#74e0d7';ctx.lineWidth=2.8;ctx.beginPath();
    points.forEach(([a,b],i)=>{if(i)ctx.lineTo(x(a),y(b));else ctx.moveTo(x(a),y(b));});
    ctx.stroke();
    ctx.fillStyle='#ffd49b';
    ctx.beginPath();ctx.arc(x(xValue(p[axis.key])),y(fluxReading(mode,p).linked*1000),5,0,2*Math.PI);ctx.fill();
  },[axis,mode,p]);

  return <canvas ref={canvas} width={1240} height={410} className="balance-chart" role="img"
    aria-label={`Đồ thị tổng từ thông móc vòng theo ${axis.label}. Điểm màu vàng là giá trị hiện tại.`}/>;
}
