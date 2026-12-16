import {useEffect, useMemo, useRef} from 'react';
import {Canvas, useFrame, useThree} from '@react-three/fiber';
import {Html, Line, OrbitControls, RoundedBox} from '@react-three/drei';
import {eddyDrag, eddySamples, farGap, nearGap, type Pendulum} from './inductionLessonPhysics';
import {Mesh} from 'three';
import type {Vec} from './physics';

const copper='#ffbc83', blue='#65cee8', violet='#c6a8ff';

function Fit({kind}: {kind:'lenz'|'eddy'|'faraday'}){
  const {camera,size,invalidate}=useThree();
  useEffect(()=>{
    if(!size.width||!size.height) return;
    camera.zoom=Math.min(size.width/(kind==='eddy'?10.3:7.3),size.height/5.3);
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

function Lenz({gap,north,current}: {gap:number;north:boolean;current:number}){
  const y=.65+(gap-nearGap)/(farGap-nearGap)*1.37;
  const sign=Math.sign(current);
  return <>
    <Block at={[0,-.70,0]} size={[4.8,.12,3.3]} color="#263b4b"/>
    <Block at={[0,-.58,0]} size={[1.75,.15,1.75]} color="#455567"/>
    {[-.39,-.31,-.23,-.15,-.07,.01,.09].map(height=>
      <Ring key={height} radius={.77} y={height} color={copper}/>)}
    <Circulation radius={.91} y={.20} color="#ebfff9" sign={sign}/>
    <Ring radius={.91} y={.20} color={sign?'#b2fff5':'#a38565'} sign={sign}/>
    <Block at={[0,y+ .21,0]} size={[.43,.42,.52]} color={north?'#b9525a':'#427db3'}/>
    <Block at={[0,y+ .63,0]} size={[.43,.42,.52]} color={north?'#427db3':'#b9525a'}/>
    <Tag at={[0,y+.18,.36]}>{north?'N':'S'}</Tag>
    <Tag at={[0,y+.64,.36]}>{north?'S':'N'}</Tag>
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
  {kind:'lenz';gap:number;north:boolean;current:number} |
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
