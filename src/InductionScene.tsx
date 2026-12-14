import {useEffect} from 'react';
import {Canvas, useThree} from '@react-three/fiber';
import {Html, Line, OrbitControls, RoundedBox} from '@react-three/drei';
import {inductionReading, magnetGap, overlap, type InductionMode, type InductionSettings} from './inductionPhysics';
import type {Vec} from './physics';

const copper = '#dfa978';
const aqua = '#69e1da';

function Block({at,size,color}: {at:Vec;size:Vec;color:string}) {
  return <RoundedBox position={at} args={size} radius={.09} smoothness={3}>
    <meshStandardMaterial color={color} roughness={.43} metalness={.29}/>
  </RoundedBox>;
}

function Pole({at,label,color,size=[.65,1.18,.82]}: {at:Vec;label:string;color:string;size?:Vec}) {
  return <group position={at}><Block at={[0,0,0]} size={size} color={color}/>
    <Html position={[0,size[1]/2+.16,0]} center style={{pointerEvents:'none'}}>
      <span className="balance-3d-tag" aria-hidden="true">{label}</span>
    </Html>
  </group>;
}

function Lamp({glow}: {glow:number}){
  return <group position={[2.72,-.25,.55]}>
    <Block at={[0,-.45,0]} size={[1,.22,.86]} color="#233b4c"/>
    <mesh position={[0,-.2,0]}>
      <cylinderGeometry args={[.22,.26,.35,18]}/>
      <meshStandardMaterial color="#6e8797" metalness={.7} roughness={.35}/>
    </mesh>
    <mesh position={[0,.29,0]} scale={[1,1.13,1]}>
      <sphereGeometry args={[.36,28,20]}/>
      <meshStandardMaterial color={glow>.015?'#ffc776':'#849ca9'} emissive="#ff9a2d"
        emissiveIntensity={glow*2.5} transparent opacity={.53} roughness={.32} depthWrite={false}/>
    </mesh>
    <Line points={[[-.11,0,0],[-.07,.30,0],[0,.23,0],[.07,.30,0],[.11,0,0]]}
      color={glow>.015?'#fff2a1':'#b7a689'} lineWidth={glow>.015?3:1.5}/>
    {glow>.015&&<pointLight position={[0,.34,0]} color="#ffb960" intensity={glow*18} distance={3.2}/>}
  </group>;
}

function FieldArrows({strength, boundary}: {strength:number;boundary:boolean}){
  if(strength===0) return null;
  const xs=boundary?[-1.4,-.9,-.4]:[-.74,-.35,.04];
  return <group>
    {xs.flatMap(x=>[-.65,0,.65].map(z=><group key={`${x},${z}`} position={[x,0,z]}>
      <Line points={[[0,-.83,0],[0,.89,0]]} color="#56bbcf" transparent opacity={.48} lineWidth={1.5}/>
      <mesh position={[0,.91,0]}><coneGeometry args={[.055,.14,10]}/><meshBasicMaterial color="#78dcea"/></mesh>
    </group>))}
  </group>;
}

function Coil({circle}: {circle:boolean}){
  const outline:Vec[]=circle
    ? Array.from({length:49},(_,i)=>{const a=.15+(2*Math.PI-.30)*i/48;return [.87*Math.sin(a),0,.87*Math.cos(a)];})
    : [[-.11,0,.87],[-.87,0,.87],[-.87,0,-.87],[.87,0,-.87],[.87,0,.87],[.11,0,.87]];
  return <>{[0,.045,-.045].map(y=><Line key={y} position={[0,y,0]} points={outline} color={copper} lineWidth={3}/>)}</>;
}

function FitCamera(){
  const {camera,size,invalidate}=useThree();
  useEffect(()=>{
    if(size.width===0||size.height===0) return;
    camera.zoom=Math.min(size.width/8.2,size.height/4.55);
    camera.updateProjectionMatrix();
    invalidate();
  },[camera,invalidate,size.width,size.height]);
  return null;
}

export default function InductionScene({mode,p,phase,running}: {
  mode:InductionMode;p:InductionSettings;phase:number;running:boolean;
}){
  const reading=inductionReading(mode,p,phase,running);
  const generator=mode==='generator';
  const magnet=mode==='magnet';
  // The field starts at x = -0.5 and extends to the left in the boundary model.
  const center=mode==='boundary' ? -.5+.87-1.74*overlap(phase) : -.61;
  const wire=reading.current===0?copper:aqua;
  const connectorA:Vec=[center-.11,-.03,.87];
  const connectorB:Vec=[center+.11,-.03,.87];
  return <Canvas orthographic frameloop="demand" dpr={[1,1.5]}
    camera={{position:[-5.3,6.2,10],zoom:59,near:.1,far:70}}
    fallback={<p className="balance-render-message">WebGL không khả dụng. Đèn báo, số đo và đồ thị bên dưới vẫn hoạt động.</p>}>
    <color attach="background" args={['#101b27']}/>
    <ambientLight intensity={1.15}/>
    <directionalLight position={[1,6,4]} intensity={2.2}/>
    <FitCamera/>
    <OrbitControls makeDefault enablePan={false} minZoom={26} maxZoom={138}/>
    <Block at={[.3,-.88,0]} size={[7,.18,3.8]} color="#243f52"/>
    <gridHelper position={[.25,-.77,0]} args={[3.7,13,'#375d6c','#294759']}/>
    {magnet&&p.strength>0&&<group position={[-.61,.42+(magnetGap(phase)-.055)*7,0]}>
      <Pole at={[0,0,0]} label="N" color="#bd5761" size={[.55,.41,.63]}/>
      <Pole at={[0,.39,0]} label="S" color="#417cb2" size={[.55,.40,.63]}/>
    </group>}
    {!magnet&&<FieldArrows strength={p.strength} boundary={!generator}/>}
    {mode==='boundary'&&<mesh position={[-1.79,-.70,0]} rotation={[-Math.PI/2,0,0]}>
      <planeGeometry args={[2.58,2.10]}/><meshBasicMaterial color="#55b5c3" transparent opacity={.24}/>
    </mesh>}
    {generator&&<>
      <Pole at={[-.61,-.61,-.57]} size={[2.15,.28,.96]} color="#a14856" label="N"/>
      <Pole at={[-.61,1.04,-.57]} size={[2.15,.21,.96]} color="#3c6e9d" label="S"/>
      <Block at={[-1.86,.12,-.56]} size={[.27,1.8,.40]} color="#385360"/>
      <Line points={[[-.61,0,-1.42],[-.61,0,1.17]]} color="#c5d3db" lineWidth={3}/>
      {[[.99,'#dbab73'],[1.13,'#ecbe84']].map(([z,color])=>
        <mesh key={z} position={[-.61,0,Number(z)]}><torusGeometry args={[.1,.026,8,22]}/><meshStandardMaterial color={color}/></mesh>)}
    </>}
    <group position={[center,0,0]} rotation={[0,0,generator?phase:0]}><Coil circle={magnet}/></group>
    <Line points={[generator?[-.72,-.10,.99]:connectorA,[center-.47,-.42,1.56],[1.19,-.42,1.56]]} color={wire} lineWidth={3}/>
    <Line points={[[1.60,-.42,1.56],[2.52,-.42,1.56],[2.52,-.42,.62]]} color={wire} lineWidth={3}/>
    <Line points={[[1.19,-.42,1.56],p.closed?[1.60,-.42,1.56]:[1.57,-.14,1.56]]} color="#f1d397" lineWidth={4}/>
    <Line points={[generator?[-.50,-.10,1.13]:connectorB,[center+.58,-.29,1.22],[2.92,-.29,1.22],[2.92,-.40,.61]]} color={wire} lineWidth={3}/>
    <Lamp glow={reading.glow}/>
  </Canvas>;
}
