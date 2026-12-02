import {useEffect, useRef} from 'react';
import type {Vec} from './physics';
import type {LorentzSceneProps} from './LorentzScene';

const width = 640;
const height = 360;

export function LorentzDiagram({points, position, velocity, field, force, charge, camera, vectors}: LorentzSceneProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    function project([x,y,z]: Vec) {
      if (camera.view === 'along') return [x, -z * (field[1] < 0 ? -1 : 1)];
      if (camera.view === 'side') return [x, y];
      return [.82*x - .57*z, .93*y - .21*x - .29*z];
    }
    const locate = (point: Vec) => {
      const [u,v] = project(point);
      return [width/2 + 49*u, height/2 - 49*v];
    };
    ctx.setTransform(2,0,0,2,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.strokeStyle = '#223944';
    ctx.lineWidth = 1;
    for (let x=0; x<=width; x+=32) {
      ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,height); ctx.stroke();
    }
    for (let y=0; y<=height; y+=32) {
      ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(width,y); ctx.stroke();
    }
    ctx.strokeStyle = '#a28bfe';
    ctx.lineWidth = 3;
    ctx.beginPath();
    points.forEach((point,i) => {
      const [x,y] = locate(point);
      if (i) ctx.lineTo(x,y); else ctx.moveTo(x,y);
    });
    ctx.stroke();
    const [x,y] = locate(position);
    ctx.fillStyle = charge < 0 ? '#7ab9ff' : '#d7bdff';
    ctx.beginPath(); ctx.arc(x,y,8,0,2*Math.PI); ctx.fill();
    if (!vectors) return;
    const arrows = [
      {direction:velocity, color:'#ffd178', label:'v', length:57},
      {direction:force, color:'#c6f793', label:'F', length:48},
      {direction:field, color:'#53d7ec', label:'B', length:43},
    ];
    ctx.font = '600 17px system-ui';
    for (const {direction,color,label,length} of arrows) {
      const magnitude = Math.hypot(...direction);
      if (magnitude === 0) continue;
      const [u,v] = project(direction.map(component => component / magnitude) as Vec);
      ctx.fillStyle = color;
      if (Math.hypot(u,v) < .04) {
        if (label === 'B' && camera.view === 'along') ctx.fillText('⊙ B', 20, 30);
        continue;
      }
      const endX = x + u*length;
      const endY = y - v*length;
      const angle = Math.atan2(-v,u);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.7;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(endX,endY); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(endX,endY);
      ctx.lineTo(endX-11*Math.cos(angle-.45),endY-11*Math.sin(angle-.45));
      ctx.lineTo(endX-11*Math.cos(angle+.45),endY-11*Math.sin(angle+.45));
      ctx.closePath(); ctx.fill();
      ctx.fillText(label,endX+10,endY-5);
    }
  }, [camera.view, charge, field, force, points, position, vectors, velocity]);

  return <canvas className="lorentz-diagram" ref={canvas} width={width*2} height={height*2} role="img"
    aria-label="Hình chiếu quỹ đạo và các vectơ của hạt"/>;
}
