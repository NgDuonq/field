import {useEffect, useMemo, useRef} from 'react';
import {Canvas, useFrame, useThree, type ThreeEvent} from '@react-three/fiber';
import {Html, Line, OrbitControls, RoundedBox} from '@react-three/drei';
import {eddyDrag, eddySamples, farGap, nearGap, sampleMagnetDrag, type MagnetSample, type Pendulum} from './inductionLessonPhysics';
import {CanvasTexture, Vector3, type Mesh} from 'three';
import type {OrbitControls as OrbitController} from 'three-stdlib';
import type {Vec} from './physics';

const copper='#ffbc83', blue='#65cee8', violet='#c6a8ff';

function Fit({kind}: {kind:'lenz'|'eddy'|'faraday'}){
  const {camera,size,invalidate}=useThree();
  useEffect(()=>{
    if(!size.width||!size.height) return;
    camera.zoom=Math.min(size.width/(kind==='eddy'?10.3:7.3),size.height/(kind==='lenz'?6.2:5.3));
    camera.updateProjectionMatrix();
    invalidate();
  },[camera,invalidate,kind,size.height,size.width]);
  return null;
}

function Block({at,size,color}: {at:Vec;size:Vec;color:string}){
  return <RoundedBox args={size} position={at} radius={.035} smoothness={2}>
    <meshStandardMaterial color={color} metalness={.36} roughness={.48}/>
  </RoundedBox>;
}

function Tag({at,children}: {at:Vec;children:string}){
  return <Html position={at} center style={{pointerEvents:'none'}}><span className="balance-3d-tag" aria-hidden="true">{children}</span></Html>;
}

function Arrow({at,sign,color,label}: {at:Vec;sign:number;color:string;label:string}){
  if(!sign) return null;
  return <group position={at}>
    <Line points={[[0,0,0],[0,sign*.9,0]]} color={color} lineWidth={3}/>
    <mesh position={[0,sign*.9,0]} rotation={[0,0,sign<0?Math.PI:0]}>
      <coneGeometry args={[.075,.21,12]}/><meshBasicMaterial color={color}/>
    </mesh>
    <Tag at={[0,sign*1.11,0]}>{label}</Tag>
  </group>;
}

function Ring({radius,y,color,sign=0}: {radius:number;y:number;color:string;sign?:number}){
  const points=useMemo<Vec[]>(()=>Array.from({length:49},(_,i)=>{
    const angle=i*Math.PI/24;
    return [radius*Math.cos(angle),y,radius*Math.sin(angle)];
  }),[radius,y]);
  return <><Line points={points} color={color} lineWidth={sign?2.5:2}/>
    {sign!==0 && <mesh position={[radius,y,0]} rotation={[sign>0?-Math.PI/2:Math.PI/2,0,0]}>
      <coneGeometry args={[.065,.20,12]}/><meshBasicMaterial color={color}/>
    </mesh>}
  </>;
}

function Circulation({radius,y,sign,color,count=6}: {
  radius:number;y:number;sign:number;color:string;count?:number;
}){
  const indicators=useRef<(Mesh|null)[]>([]);
  const phase=useRef(0);
  const invalidate=useThree(state=>state.invalidate);
  useEffect(()=>{if(sign) invalidate();},[sign,invalidate]);
  useFrame((_,dt)=>{
    if(!sign) return;
    phase.current=(phase.current-sign*Math.min(dt,.05)*3.7)%(2*Math.PI);
    indicators.current.forEach((mesh,index)=>{
      if(!mesh) return;
      const angle=phase.current+index*2*Math.PI/count;
      mesh.position.set(radius*Math.cos(angle),y,radius*Math.sin(angle));
    });
    invalidate();
  });
  if(!sign) return null;
  return <>{Array.from({length:count},(_,index)=><mesh key={index} ref={mesh=>{indicators.current[index]=mesh;}}>
    <sphereGeometry args={[.041,9,8]}/><meshBasicMaterial color={color}/>
  </mesh>)}</>;
}

const magnetTravel = 1.37;

type LenzProps = {
  gap:number;
  north:boolean;
  current:number;
  onMove:(gap:number,velocity:number)=>void;
  onGrab:(held:boolean)=>void;
};

function MagnetPole({north,y}:{north:boolean;y:number}){
  const label=useMemo(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=64;
    const context=canvas.getContext('2d')!;
    context.fillStyle='#fff';
    context.font='bold 48px sans-serif';
    context.textAlign='center';
    context.textBaseline='middle';
    context.fillText(north?'N':'S',32,34);
    return new CanvasTexture(canvas);
  },[north]);
  useEffect(()=>()=>label.dispose(),[label]);
  return <>
    <Block at={[0,y,0]} size={[.43,.42,.52]} color={north?'#b9525a':'#427db3'}/>
    <sprite position={[0,y,.34]} scale={[.27,.27,1]}>
      <spriteMaterial map={label} transparent toneMapped={false}/>
    </sprite>
  </>;
}

function DraggableMagnet({gap,north,onMove,onGrab}: Omit<LenzProps,'current'>){
  const y=.65+(gap-nearGap)/(farGap-nearGap)*magnetTravel;
  const {camera,gl,size,controls}=useThree();
  const orbit=controls as OrbitController | null;
  const drag=useRef<{
    id:number;
    startY:number;
    startGap:number;
    metresPerPixel:number;
    previous:MagnetSample;
  }|null>(null);
  const idle=useRef<number|undefined>(undefined);
  const endDrag=useRef<(() => void)|null>(null);
  const canvas=gl.domElement;

  useEffect(()=>()=>{
    endDrag.current?.();
    window.clearTimeout(idle.current);
    if(orbit) orbit.enabled=true;
    canvas.style.cursor='';
  },[canvas,orbit]);

  function start(event:ThreeEvent<PointerEvent>){
    if(event.button!==0||drag.current) return;
    event.stopPropagation();
    if(orbit) orbit.enabled=false;
    const pointer=event.target as HTMLElement;
    const nativeTarget=event.nativeEvent.target as HTMLElement;
    pointer.setPointerCapture(event.pointerId);
    const low=new Vector3(0,y,0).project(camera);
    const high=new Vector3(0,y+magnetTravel,0).project(camera);
    const travelPixels=Math.max(72, Math.abs(high.y-low.y)*size.height/2);
    drag.current={
      id:event.pointerId,
      startY:event.clientY,
      startGap:gap,
      metresPerPixel:(farGap-nearGap)/travelPixels,
      previous:{gap,time:event.timeStamp},
    };
    function stop(){
      if(!drag.current) return;
      const finalGap=drag.current.previous.gap;
      drag.current=null;
      endDrag.current=null;
      window.clearTimeout(idle.current);
      window.removeEventListener('blur',stop);
      window.removeEventListener('pointercancel',stopOnPointer,true);
      window.removeEventListener('lostpointercapture',stopOnPointer,true);
      if(orbit) orbit.enabled=true;
      if(nativeTarget.hasPointerCapture(event.pointerId)&&pointer.hasPointerCapture(event.pointerId)){
        pointer.releasePointerCapture(event.pointerId);
      }
      canvas.style.cursor='';
      onMove(finalGap,0);
      onGrab(false);
    }
    function stopOnPointer(nativeEvent:PointerEvent){
      if(nativeEvent.pointerId===event.pointerId) stop();
    }
    endDrag.current=stop;
    window.addEventListener('blur',stop);
    window.addEventListener('pointercancel',stopOnPointer,true);
    window.addEventListener('lostpointercapture',stopOnPointer,true);
    canvas.style.cursor='grabbing';
    onGrab(true);
    onMove(gap,0);
  }

  function move(event:ThreeEvent<PointerEvent>){
    const active=drag.current;
    if(!active||event.pointerId!==active.id) return;
    event.stopPropagation();
    const desiredGap=active.startGap-(event.clientY-active.startY)*active.metresPerPixel;
    const next=sampleMagnetDrag(active.previous,desiredGap,event.timeStamp);
    active.previous=next;
    onMove(next.gap,next.velocity);
    window.clearTimeout(idle.current);
    idle.current=window.setTimeout(()=>{
      if(!drag.current) return;
      drag.current.previous={gap:next.gap,time:performance.now()};
      onMove(next.gap,0);
    },110);
  }

  function finish(event:ThreeEvent<PointerEvent>){
    if(!drag.current||event.pointerId!==drag.current.id) return;
    event.stopPropagation();
    endDrag.current?.();
  }

  return <group position={[0,y,0]} onPointerDown={start} onPointerMove={move}
    onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
    onPointerOver={()=>{if(!drag.current) canvas.style.cursor='ns-resize';}}
    onPointerOut={()=>{if(!drag.current) canvas.style.cursor='';}}>
    <mesh position={[0,.42,0]}>
      <boxGeometry args={[.94,.96,.61]}/><meshBasicMaterial visible={false}/>
    </mesh>
    <MagnetPole north={north} y={.21}/>
    <MagnetPole north={!north} y={.63}/>
  </group>;
}

function Lenz({gap,north,current,onMove,onGrab}: LenzProps){
  const sign=Math.sign(current);
  return <>
    <Block at={[0,-.70,0]} size={[4.8,.12,3.3]} color="#263b4b"/>
    <Block at={[0,-.58,0]} size={[1.75,.15,1.75]} color="#455567"/>
    {[-.39,-.31,-.23,-.15,-.07,.01,.09].map(height=>
      <Ring key={height} radius={.77} y={height} color={copper}/>)}
    <Circulation radius={.91} y={.20} color="#ebfff9" sign={sign}/>
    <Ring radius={.91} y={.20} color={sign?'#b2fff5':'#a38565'} sign={sign}/>
    <DraggableMagnet gap={gap} north={north} onMove={onMove} onGrab={onGrab}/>
    <Arrow at={[-1.27,.33,0]} sign={north?-1:1} color={blue} label="B ngoài"/>
    <Arrow at={[1.21,.33,0]} sign={sign} color={violet} label="B cảm ứng"/>
    <Line points={[[.75,-.32,.29],[1.28,-.44,1.06],[2.01,-.44,1.06]]} color={copper} lineWidth={3}/>
    <Line points={[[.76,-.34,-.18],[1.39,-.49,.78],[2.03,-.49,.78]]} color={copper} lineWidth={3}/>
    <Block at={[1.82,-.27,.93]} size={[.83,.41,.67]} color="#456676"/>
    <Tag at={[1.82,.12,.93]}>G</Tag>
  </>;
}

function Eddy({pendulums,field,running}: {pendulums:Pendulum[];field:number;running:boolean}){
  return <group>
    <Block at={[0,-1.45,0]} size={[8.8,.13,2.9]} color="#263b4b"/>
    {eddySamples.map((sample,index)=>{
      const pendulum=pendulums[index];
      const drag=eddyDrag(pendulum,sample.damping,field);
      const motion=running && Math.abs(drag*pendulum.velocity)>.05;
      const swirl=Math.sign(pendulum.velocity)*(pendulum.angle>0?1:-1);
      const heat=Math.min(1,pendulum.heat/1.55);
      const bobArc:Vec[]=Array.from({length:25},(_,i)=>{
        const angle=(i/24-.5)*1.28;
        return [2.06*Math.sin(angle),1.27-2.06*Math.cos(angle),-.08];
      });
      return <group key={sample.name} position={[(index-1)*2.8,0,0]}>
        <Block at={[-.96,.10,-.61]} size={[.12,2.56,.16]} color="#6c8797"/>
        <Block at={[0,1.36,-.32]} size={[2.04,.11,.19]} color="#7893a2"/>
        <Tag at={[0,1.63,0]}>{sample.name}</Tag>
        <Line points={bobArc} color={sample.color} transparent opacity={.27} lineWidth={1}/>{heat>0&&
          <pointLight position={[2.06*Math.sin(pendulum.angle),1.27-2.06*Math.cos(pendulum.angle),.38]}
            color="#ff9552" intensity={heat*2.1} distance={1.8}/>}
        {field>0&&<>
          <Block at={[0,-.79,-.7]} size={[1.05,.73,.42]} color="#a95060"/>
          <Block at={[0,-1.19,.65]} size={[1.05,.32,.42]} color="#447eb0"/>
        </>}
        <group position={[0,1.27,0]} rotation={[0,0,pendulum.angle]}>
          <Line points={[[0,0,0],[0,-1.84,0]]} color="#cedeeb" lineWidth={2}/>
          {index===1 ? [-.26,0,.26].map(x=><Block key={x} at={[x,-2.06,0]} size={[.17,.67,.09]} color={sample.color}/>)
            : <Block at={[0,-2.06,0]} size={[.76,.67,.09]} color={sample.color}/>}
          {index===1&&<Block at={[0,-1.78,0]} size={[.70,.11,.10]} color={sample.color}/>}
          {motion&&<group position={[0,-2.05,.075]} rotation={[Math.PI/2,0,0]}>
            <Ring radius={index===1?.13:.24} y={0} color="#ffd68d" sign={swirl}/>
            <Circulation radius={index===1?.13:.24} y={0} color="#fff3bf" sign={swirl} count={index===1?3:5}/>
          </group>}
        </group>
      </group>;
    })}
  </group>;
}

function Faraday({field,current,area}: {field:number;current:number;area:number}){
  const sign=Math.sign(current);
  const fieldSign=Math.sign(field);
  const radius=1.05*Math.sqrt(area/100);
  const magnitude=Math.min(1,Math.abs(field)/.10);
  const length=.40+magnitude*1.65;
  const vectorXs=magnitude>.55?[-1.30,-.65,0,.65,1.30]:[-1.05,0,1.05];
  return <>
    <Block at={[0,-.78,0]} size={[5.5,.14,3.55]} color="#263b4b"/>
    <gridHelper position={[0,-.70,0]} args={[3.3,10,'#4b6371','#334a59']}/>
    <Block at={[0,-.59,0]} size={[radius*2+.16,.2,radius*2+.16]} color="#425c6a"/>
    {[-.42,-.34,-.26,-.18,-.10,-.02,.06].map(height=>
      <Ring key={height} radius={radius} y={height} color={copper}/>)}
    {fieldSign!==0&&vectorXs.flatMap(x=>[-.60,.60].map(z=>
      <group key={`${x},${z}`} position={[x,-fieldSign*length/2,z]}>
        <Line points={[[0,0,0],[0,fieldSign*length,0]]} color={blue} lineWidth={2} transparent opacity={.64}/>
        <mesh position={[0,fieldSign*length,0]} rotation={[0,0,fieldSign<0?Math.PI:0]}>
          <coneGeometry args={[.048,.14,9]}/><meshBasicMaterial color={blue}/>
        </mesh>
      </group>))}
    {fieldSign!==0&&<Tag at={[-1.75,.42,0]}>B ngoài</Tag>}
    <Ring radius={radius+.13} y={.16} color={sign?'#b2fff5':'#a38565'} sign={sign}/>
    <Circulation radius={radius+.13} y={.16} color="#ebfff9" sign={sign}/>
    <Arrow at={[1.65,.20,0]} sign={sign} color={violet} label="B cảm ứng"/>
    <Line points={[[radius*.87,-.30,radius*.49],[1.58,-.48,1.36],[2.04,-.48,1.36]]} color={copper} lineWidth={3}/>
    <Line points={[[radius*.95,-.30,radius*.31],[1.53,-.51,1.08],[2.04,-.51,1.08]]} color={copper} lineWidth={3}/>
    <Block at={[2.02,-.27,1.20]} size={[.70,.38,.63]} color="#456676"/>
    <Tag at={[2.02,.05,1.20]}>Mạch đo</Tag>
  </>;
}

export default function LessonScene(props:
  ({kind:'lenz'} & LenzProps) |
  {kind:'eddy';pendulums:Pendulum[];field:number;running:boolean} |
  {kind:'faraday';field:number;current:number;area:number}
){
  return <Canvas orthographic frameloop="demand" dpr={[1,1.5]}
    camera={{position:[3,3.7,9],zoom:68,near:.1,far:60}}
    fallback={<p className="balance-render-message">WebGL không khả dụng. Số đo vẫn hoạt động.</p>}>
    <color attach="background" args={['#101b27']}/>
    <ambientLight intensity={1.13}/>
    <directionalLight position={[2,4,4]} intensity={2.25}/>
    <Fit kind={props.kind}/>
    <OrbitControls makeDefault enablePan={false} minZoom={26} maxZoom={170}/>
    {props.kind==='lenz' ? <Lenz {...props}/> : props.kind==='faraday' ? <Faraday {...props}/> : <Eddy {...props}/>}
  </Canvas>;
}
