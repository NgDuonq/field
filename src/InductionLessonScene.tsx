import {useEffect, useMemo} from 'react';
import {Canvas, useThree} from '@react-three/fiber';
import {Html, Line, OrbitControls, RoundedBox} from '@react-three/drei';
import {eddyDrag, eddySamples, farGap, nearGap, type Pendulum} from './inductionLessonPhysics';
import type {Vec} from './physics';

const copper='#ffbc83', blue='#65cee8', violet='#c6a8ff';

function Fit({kind}: {kind:'lenz'|'eddy'}){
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

function Lenz({gap,north,current}: {gap:number;north:boolean;current:number}){
  const y=.65+(gap-nearGap)/(farGap-nearGap)*1.37;
  const sign=Math.sign(current);
  return <>
    <Block at={[0,-.70,0]} size={[4.8,.12,3.3]} color="#263b4b"/>
    <Block at={[0,-.58,0]} size={[1.75,.15,1.75]} color="#455567"/>
    {[-.39,-.31,-.23,-.15,-.07,.01,.09].map(height=>
      <Ring key={height} radius={.77} y={height} color={copper}/>)}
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

function Eddy({pendulums,field}: {pendulums:Pendulum[];field:number}){
  return <group>
    <Block at={[0,-1.45,0]} size={[8.8,.13,2.9]} color="#263b4b"/>
    {eddySamples.map((sample,index)=>{
      const pendulum=pendulums[index];
      const drag=eddyDrag(pendulum,sample.damping,field);
      const motion=Math.abs(drag*pendulum.velocity)>.05;
      return <group key={sample.name} position={[(index-1)*2.8,0,0]}>
        <Block at={[-.96,.10,-.61]} size={[.12,2.56,.16]} color="#6c8797"/>
        <Block at={[0,1.36,-.32]} size={[2.04,.11,.19]} color="#7893a2"/>
        <Tag at={[0,1.63,0]}>{sample.name}</Tag>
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
            <Ring radius={index===1?.13:.24} y={0} color="#fff1bb" sign={Math.sign(pendulum.velocity)*(pendulum.angle>0?1:-1)}/>
          </group>}
        </group>
      </group>;
    })}
  </group>;
}

export default function LessonScene(props:
  {kind:'lenz';gap:number;north:boolean;current:number} |
  {kind:'eddy';pendulums:Pendulum[];field:number}
){
  return <Canvas orthographic frameloop="demand" dpr={[1,1.5]}
    camera={{position:[3,3.7,9],zoom:68,near:.1,far:60}}
    fallback={<p className="balance-render-message">WebGL không khả dụng. Số đo vẫn hoạt động.</p>}>
    <color attach="background" args={['#101b27']}/>
    <ambientLight intensity={1.13}/>
    <directionalLight position={[2,4,4]} intensity={2.25}/>
    <Fit kind={props.kind}/>
    <OrbitControls makeDefault enablePan={false} minZoom={26} maxZoom={170}/>
    {props.kind==='lenz' ? <Lenz {...props}/> : <Eddy {...props}/>}
  </Canvas>;
}
