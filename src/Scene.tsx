import {Suspense,useEffect,useMemo,useRef,useState} from 'react';
import {Canvas,useFrame,useThree,type ThreeEvent} from '@react-three/fiber';
import {OrbitControls,Line,Html,ContactShadows,GizmoHelper,GizmoViewport} from '@react-three/drei';
import * as THREE from 'three';import type {OrbitControls as OrbitImpl} from 'three-stdlib';
import {fieldPaths,type Parameters,type Vec} from './physics';
export type Part='conductor'|'field'|'current'|'probe'|'base';
export interface SceneProps {p:Parameters;selected:Part;onSelect:(p:Part)=>void;hidden:Part[];isolate:Part|null;playing:boolean;speed:number;epoch:number;rotate:boolean;labels:boolean;axes:boolean;mode:'solid'|'xray'|'wireframe';explode:boolean;density:number;probe:number;camera:{view:string;id:number};exportRef:React.MutableRefObject<(()=>void)|null>}
function Arrow({a,b,color,size=.1}:{a:Vec;b:Vec;color:string;size?:number}){
 const q=useMemo(()=>new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize()),[a,b]);
 return <mesh position={a} quaternion={q}><coneGeometry args={[size*.44,size*1.7,7]}/><meshBasicMaterial color={color}/></mesh>;
}
function Flow({points,props,color,current=false}:{points:Vec[];props:SceneProps;color:string;current?:boolean}){
 const ref=useRef<THREE.Group>(null),phase=useRef(0);const [hover,setHover]=useState(false);
 useEffect(()=>{phase.current=0},[props.epoch]);
 const vectors=useMemo(()=>points.map(v=>new THREE.Vector3(...v)),[points]);
 const lengths=useMemo(()=>{const a=[0];for(let i=1;i<vectors.length;i++)a.push(a[i-1]+vectors[i].distanceTo(vectors[i-1]));return a},[vectors]);
 const sample=(f:number)=>{const d=((f%1+1)%1)*lengths[lengths.length-1];let i=1;while(i<lengths.length-1&&lengths[i]<d)i++;return vectors[i-1].clone().lerp(vectors[i],(d-lengths[i-1])/(lengths[i]-lengths[i-1]||1));};
 useFrame((_,dt)=>{if(props.playing)phase.current+=Math.min(dt,.05)*props.speed*.14*Math.sign(props.p.current);if(ref.current){ref.current.children.forEach((child,j)=>{child.position.copy(sample(phase.current+j/3));});}});
 if(points.length<2||props.p.current===0)return null;
 const key:Part=current?'current':'field';
 return <group onPointerOver={e=>{e.stopPropagation();setHover(true);document.body.style.cursor='pointer'}} onPointerOut={()=>{setHover(false);document.body.style.cursor='auto'}} onClick={(e:ThreeEvent<MouseEvent>)=>{e.stopPropagation();props.onSelect(key)}}>
 {hover&&<Html position={points[Math.floor(points.length/2)]} center style={{pointerEvents:'none'}}><span className="hover-name">{current?'Conventional current':'Magnetic field line'}</span></Html>}
  {!current&&<Line points={points} color={color} lineWidth={props.selected==='field'?1.6:1.05} transparent opacity={props.mode==='xray'?.55:.7}/>}
  {!current&&[.18,.55,.84].map(t=>{const a=sample(t),b=sample(t+.008*Math.sign(props.p.current));return <Arrow key={t} a={a.toArray() as Vec} b={b.toArray() as Vec} color={color} size={.11}/>})}
  <group ref={ref}>{[0,1,2].map(i=><mesh key={i}><sphereGeometry args={[current?(props.selected==='current'?.075:.052):.031,8,6]}/><meshBasicMaterial color={color}/></mesh>)}</group>
 </group>;
}
function Winding({props,showCurrent,showConductor=true}:{props:SceneProps;showCurrent:boolean;showConductor?:boolean}){
 const {p,mode,selected}=props;
 const points=useMemo(()=>{
  if(p.model==='wire')return Array.from({length:81},(_,i)=>[0,-3.5+i*7/80,0] as Vec);
  const n=p.model==='loop'?1:p.turns,steps=n*64;
  return Array.from({length:steps+1},(_,i)=>{const a=i/steps*Math.PI*2*n;return [(p.model==='loop'?0:(i/steps-.5)*p.length*10),p.radius*10*Math.cos(a),p.radius*10*Math.sin(a)] as Vec;});
 },[p.model,p.radius,p.length,p.turns]);
 const geom=useMemo(()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(v=>new THREE.Vector3(...v))),Math.min(points.length*2,1800),p.model==='wire'?.11:.065,10,false),[points,p.model]);
 useEffect(()=>()=>geom.dispose(),[geom]);
 const [hover,setHover]=useState(false);
 return <group position={[0,props.explode?1.3:0,0]}>
 {showConductor&&<mesh geometry={geom} onClick={e=>{e.stopPropagation();props.onSelect('conductor')}} onPointerOver={e=>{e.stopPropagation();setHover(true);document.body.style.cursor='pointer'}} onPointerOut={()=>{setHover(false);document.body.style.cursor='auto'}}>
 <meshStandardMaterial color={selected==='conductor'?'#ffbe76':'#c57d4a'} metalness={.78} roughness={.28} emissive={selected==='conductor'?'#b96320':'#2c1508'} emissiveIntensity={selected==='conductor'?.35:.1} transparent={mode==='xray'} opacity={mode==='xray'?.25:1} wireframe={mode==='wireframe'}/>
 {hover&&<Html distanceFactor={10} position={p.model==='wire'?[0,2.9,0]:[0,p.radius*10+.3,0]} style={{pointerEvents:'none'}}><span className="hover-name">{p.model==='wire'?'Copper conductor':p.model==='loop'?'Current loop':'Copper winding'}</span></Html>}
 </mesh>}
 {showCurrent&&<Flow points={points} props={props} color="#ffe0a3" current/>}
 {props.labels&&showConductor&&<Html position={p.model==='wire'?[.2,2.7,0]:[0,p.radius*10+.5,0]} center><span className="scene-label copper">I <b>{p.current.toFixed(1)} A</b></span></Html>}
 </group>;
}
function Camera({props}:{props:SceneProps}){
 const controls=useRef<OrbitImpl>(null);const {camera,gl,scene}=useThree();
 const destination=useRef<THREE.Vector3|null>(null),target=useRef(new THREE.Vector3());
 useEffect(()=>{
 const views:Record<string,Vec>={front:[0,1,10],back:[0,1,-10],top:[.01,11,.01],side:[11,.7,0],iso:[7,5,8],reset:[7,5,8]};
 let pos=views[props.camera.view]??views.iso;target.current.set(0,0,0);
 if(props.camera.view==='focus'){const c=props.selected==='probe'?[props.probe/10,0,0]:[0,0,0];target.current.set(...c as Vec);pos=[c[0]+4,c[1]+2.5,c[2]+4];}
 destination.current=new THREE.Vector3(...pos);
 },[props.camera.id]);
 useEffect(()=>{props.exportRef.current=()=>{gl.render(scene,camera);const link=document.createElement('a');link.download=`fieldlab-${props.p.model}.png`;link.href=gl.domElement.toDataURL('image/png');link.click();};return()=>{props.exportRef.current=null}},[gl,scene,camera,props.p.model]);
 useFrame((_,dt)=>{if(destination.current&&controls.current){const t=1-Math.exp(-dt*5);camera.position.lerp(destination.current,t);controls.current.target.lerp(target.current,t);controls.current.update();if(camera.position.distanceTo(destination.current)<.01)destination.current=null;}});
 return <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={.08} minDistance={2.2} maxDistance={23} autoRotate={props.rotate} autoRotateSpeed={.55} onStart={()=>{destination.current=null}}/>;
}
function World(props:SceneProps){
 const {p}=props;
 const paths=useMemo(()=>fieldPaths(p,props.density),[p.model,p.radius,p.length,p.turns,props.density]);
 const visible=(part:Part)=>!props.hidden.includes(part)&&(!props.isolate||props.isolate===part||(props.isolate==='conductor'&&part==='current'));
 const probePos:Vec=p.model==='wire'?[props.probe/10,0,0]:[props.probe/10,0,0];
 return <>
 <color attach="background" args={['#0c131b']}/><fog attach="fog" args={['#0c131b',17,35]}/>
 <ambientLight intensity={.8}/><hemisphereLight args={['#b6e2ff','#3a2417',1.1]}/><directionalLight position={[3,7,4]} intensity={3} castShadow/><pointLight position={[-5,2,-3]} color="#30c9d2" intensity={25}/>
 <Camera props={props}/>
 {visible('base')&&<group position={[0,-3.65-(props.explode?.6:0),0]} onClick={e=>{e.stopPropagation();props.onSelect('base')}}>
 <mesh receiveShadow><cylinderGeometry args={[4.15,4.25,.16,96]}/><meshStandardMaterial color={props.selected==='base'?'#2d4857':'#192630'} metalness={.65} roughness={.48} wireframe={props.mode==='wireframe'}/></mesh>
 <mesh position={[0,.09,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[3.92,3.94,128]}/><meshBasicMaterial color="#405967"/></mesh>
 <mesh position={[0,.091,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[3.7,3.705,128]}/><meshBasicMaterial color="#293d48"/></mesh>
 <gridHelper args={[7.2,24,'#2a424e','#20323f']} position={[0,.09,0]}/>
 </group>}
 {visible('conductor')&&<Winding props={props} showCurrent={visible('current')}/>}
 {!visible('conductor')&&visible('current')&&<Winding props={props} showCurrent showConductor={false}/>}
 {visible('field')&&paths.map((points,i)=><Flow key={`${p.model}-${i}`} points={points} props={props} color={props.selected==='field'?'#64eff2':'#26bbc8'}/>)}
 {visible('probe')&&<group position={[probePos[0],probePos[1]+(props.explode?2.5:0),probePos[2]]} onClick={e=>{e.stopPropagation();props.onSelect('probe')}}>
 <mesh><sphereGeometry args={[.105,20,12]}/><meshStandardMaterial color="#b9f7de" emissive="#74e4b3" emissiveIntensity={.6} metalness={.4} roughness={.2}/></mesh>
 <mesh rotation={[Math.PI/2,0,0]}><torusGeometry args={[.19,props.selected==='probe'?.026:.012,8,40]}/><meshBasicMaterial color="#87edc7"/></mesh>
 <Line points={[[0,-.3,0],[0,.3,0]]} color="#91efd0" lineWidth={1}/><Line points={[[-.3,0,0],[.3,0,0]]} color="#91efd0" lineWidth={1}/>
 {props.labels&&<Html position={[0,.52,0]} center><span className="scene-label green">P <b>FIELD PROBE</b></span></Html>}
 {p.current!==0&&<Arrow a={[0,0,0]} b={p.model==='wire'?[0,0,-Math.sign(p.current)]:[Math.sign(p.current),0,0]} color="#9bf1c8" size={.3}/>}
 </group>}
 {props.labels&&visible('field')&&p.current!==0&&<Html position={p.model==='wire'?[2.8,1.6,0]:[-2.7,1.7,0]} center><span className="scene-label cyan">B <b>MAGNETIC FIELD</b></span></Html>}
 {props.labels&&p.model!=='wire'&&p.current!==0&&<><Html position={[p.model==='loop'?1:p.length*5+.5,0,0]} center><span className="pole north">{p.current>0?'N':'S'}</span></Html><Html position={[-(p.model==='loop'?1:p.length*5+.5),0,0]} center><span className="pole south">{p.current>0?'S':'N'}</span></Html></>}
 {props.axes&&<GizmoHelper alignment="bottom-right" margin={[65,70]}><GizmoViewport axisColors={['#e89086','#96c9a7','#8fbcf1']} labelColor="#fff"/></GizmoHelper>}
 <ContactShadows position={[0,-3.76,0]} opacity={.3} scale={16} blur={2.6} far={8} resolution={256}/>
 </>;
}
export default function Scene(props:SceneProps){return <Canvas camera={{position:[7,5,8],fov:43}} dpr={[1,1.7]} gl={{antialias:true,preserveDrawingBuffer:true}} onCreated={({gl})=>{gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.2;}}><Suspense fallback={null}><World {...props}/></Suspense></Canvas>}
