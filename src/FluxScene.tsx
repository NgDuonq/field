import {useEffect, useMemo, useRef} from 'react';
import {Canvas, useThree} from '@react-three/fiber';
import {Html, Line, OrbitControls} from '@react-three/drei';
import {DoubleSide} from 'three';
import type {OrbitControls as OrbitControlInstance} from 'three-stdlib';
import type {Vec} from './physics';
import {fluxReading, isSplitField, type FluxMode, type FluxSettings, type LoopShape} from './fluxPhysics';

const copper = '#ffd18f';
const cyan = '#55dbea';
const violet = '#d3adff';
const opposite = '#ff9caf';
const floor = -1.65;

function Arrow({at, length, color, label, thin = false}: {
  at: Vec; length: number; color: string; label?: string; thin?: boolean;
}) {
  const extent = Math.abs(length);
  const head = thin ? .15 : .21;
  return <group position={at} rotation={[0, 0, length < 0 ? Math.PI : 0]}>
    <mesh position={[0, (extent-head)/2, 0]}>
      <cylinderGeometry args={[thin ? .014 : .034, thin ? .014 : .034, extent-head, 8]}/>
      <meshBasicMaterial color={color} transparent={thin} opacity={thin ? .58 : 1} toneMapped={false}/>
    </mesh>
    <mesh position={[0, extent-head/2, 0]}>
      <coneGeometry args={[thin ? .063 : .088, head, 12]}/>
      <meshBasicMaterial color={color} toneMapped={false}/>
    </mesh>
    {label && <Html position={[0,extent+.17,0]} center style={{pointerEvents:'none'}}>
      <span className="balance-3d-tag" style={{color}} aria-hidden="true">{label}</span>
    </Html>}
  </group>;
}

function Outline({half, shape, color, width = 3}: {half:number; shape:LoopShape; color:string; width?:number}) {
  const points = useMemo<Vec[]>(() => shape === 'square'
    ? [[-half,0,-half],[half,0,-half],[half,0,half],[-half,0,half],[-half,0,-half]]
    : Array.from({length:65},(_,i)=>[half*Math.cos(i*Math.PI/32),0,half*Math.sin(i*Math.PI/32)]),[half,shape]);
  return <Line points={points} color={color} lineWidth={width}/>;
}

function Surface({half,shape,color,opacity}: {half:number;shape:LoopShape;color:string;opacity:number}) {
  return <mesh rotation={[-Math.PI/2,0,0]}>
    {shape === 'square' ? <planeGeometry args={[2*half,2*half]}/> : <circleGeometry args={[half,64]}/>}
    <meshBasicMaterial color={color} transparent opacity={opacity} side={DoubleSide} depthWrite={false}/>
  </mesh>;
}

function Camera({top}: {top:boolean}) {
  const controls = useRef<OrbitControlInstance>(null);
  const {camera,size,invalidate} = useThree();
  useEffect(()=>{
    if(!controls.current || size.width===0 || size.height===0) return;
    camera.position.set(...(top ? [0,10,.001] : [-6.8,5.3,8.7]) as Vec);
    camera.zoom=Math.min(size.width/9.5,size.height/(top ? 6.8 : 6.2));
    camera.updateProjectionMatrix();
    controls.current.target.set(.25,0,0);
    controls.current.update();
    invalidate();
  },[camera,invalidate,size.height,size.width,top]);
  return <OrbitControls ref={controls} makeDefault enablePan={false} enableDamping/>;
}

export default function FluxScene({mode,p,top,guides}: {mode:FluxMode;p:FluxSettings;top:boolean;guides:boolean}) {
  const {shape} = fluxReading(mode,p);
  const half = p.size * .074;
  const angle = isSplitField(mode) ? 0 : p.angle * Math.PI / 180;
  const position = mode==='entry' ? half*(p.insertion/50-1) : 0;
  const inner = half*p.innerRatio/100;
  const projection = Math.abs(Math.cos(angle));
  const layers = p.turns === 1 ? 1 : Math.min(4,p.turns);
  const arrows = [];
  // A uniform lattice shows direction and which lines meet the loop. It is not a flux counter.
  const step = mode==='zones' ? .37 : p.field >= 65 ? .59 : p.field >= 30 ? .76 : .98;
  for(let ix=-6;ix<=6;ix++) for(let iz=-4;iz<=4;iz++) {
    const x = ix*step, z = iz*step;
    if(Math.abs(x)>3.7 || Math.abs(z)>2.4 || (mode==='entry' && x<0)) continue;
    const distance = Math.hypot(x,z);
    if(mode==='zones' && distance>half) continue;
    const strength = mode==='zones' && distance>inner ? p.outerField : p.field;
    if(strength===0) continue;
    const localX = projection>1e-6 ? (x-position)/projection : Infinity;
    const meets = shape==='circle' ? Math.hypot(localX,z)<half : Math.abs(localX)<half && Math.abs(z)<half;
    const length = 2.15 + Math.abs(strength)/100*.65;
    if(top){
      const paint=strength>0 ? cyan : opposite;
      const mark=.055;
      const y=.07;
      arrows.push(<group key={`${ix},${iz}`}>
        <mesh position={[x,y,z]} rotation={[-Math.PI/2,0,0]}>
          <ringGeometry args={[mark,mark+.014,14]}/><meshBasicMaterial color={paint}/>
        </mesh>
        {strength>0 ? <mesh position={[x,y+.005,z]} rotation={[-Math.PI/2,0,0]}>
          <circleGeometry args={[.023,10]}/><meshBasicMaterial color={paint}/>
        </mesh> : <>
          <Line points={[[x-.04,y+.01,z-.04],[x+.04,y+.01,z+.04]]} color={paint} lineWidth={1}/>
          <Line points={[[x-.04,y+.01,z+.04],[x+.04,y+.01,z-.04]]} color={paint} lineWidth={1}/>
        </>}
      </group>);
      continue;
    }
    arrows.push(<Arrow key={`${ix},${iz}`} at={[x,strength>0 ? -length/2 : length/2,z]}
      length={Math.sign(strength)*length} color={strength>0 ? (meets ? cyan : '#458aa3') : opposite} thin/>);
  }
  return <Canvas orthographic frameloop="demand" dpr={[1,1.5]}
    camera={{position:[-6.8,5.3,8.7],zoom:64,near:.1,far:80}}
    fallback={<p className="balance-render-message">WebGL không khả dụng. Bạn vẫn có thể dùng số đo và đồ thị bên dưới.</p>}>
    <color attach="background" args={['#101a26']}/>
    <Camera top={top}/>
    <gridHelper position={[0,floor,0]} args={[7.6,19,'#3a5d6c','#253f50']}/>
    {mode==='entry' && <>
      <mesh position={[1.85,floor+.015,0]} rotation={[-Math.PI/2,0,0]}>
        <planeGeometry args={[3.7,4.8]}/>
        <meshBasicMaterial color={cyan} transparent opacity={.15} depthWrite={false}/>
      </mesh>
      <Line points={[[0,floor+.035,-2.4],[0,floor+.035,2.4]]} color={cyan} lineWidth={2.5}/>
    </>}
    {mode==='zones' && <group position={[0,floor+.03,0]} rotation={[-Math.PI/2,0,0]}>
      <mesh><circleGeometry args={[inner,64]}/><meshBasicMaterial color={cyan} transparent opacity={.25}/></mesh>
      <mesh><ringGeometry args={[inner,half,64]}/><meshBasicMaterial color={p.outerField<0 ? opposite : cyan} transparent opacity={.18}/></mesh>
    </group>}
    {!isSplitField(mode) && guides && projection>1e-6 && <group position={[0,floor+.04,0]} scale={[projection,1,1]}>
      <Surface half={half} shape={shape} color={violet} opacity={.25}/>
      <Outline half={half} shape={shape} color={violet} width={2}/>
    </group>}
    {guides && arrows}
    <group position={[position,0,0]} rotation={[0,0,angle]}>
      <Surface half={half} shape={shape} color={copper} opacity={.16}/>
      {Array.from({length:layers},(_,i)=><group key={i} position={[0,(i-(layers-1)/2)*.047,0]}>
        <Outline half={half} shape={shape} color={copper}/>
      </group>)}
      {guides && <Arrow at={[0,0,0]} length={1.3*p.normal} color={violet} label="n"/>}
    </group>
    {mode==='zones' && <group position={[0,.015,0]}><Outline half={inner} shape="circle" color={cyan} width={1.5}/></group>}
    {guides && !top && !isSplitField(mode) && p.field>0 && <Arrow at={[-3.0,-.18,1.95]} length={1.45} color={cyan} label="B"/>}
  </Canvas>;
}
