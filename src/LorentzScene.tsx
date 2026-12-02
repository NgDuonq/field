import {useEffect, useRef} from 'react';
import {Canvas, useThree} from '@react-three/fiber';
import {Html, Line, OrbitControls} from '@react-three/drei';
import {Quaternion, Vector3} from 'three';
import type {OrbitControls as OrbitControlInstance} from 'three-stdlib';
import type {Vec} from './physics';

export const lorentzColors = {
  field: '#53d7ec', velocity: '#ffd178', force: '#c6f793', path: '#a28bfe', positive: '#d7bdff', negative: '#7ab9ff',
};

export type LorentzView = 'perspective' | 'along' | 'side';
export interface LorentzSceneProps {
  points: Vec[];
  position: Vec;
  velocity: Vec;
  field: Vec;
  force: Vec;
  charge: number;
  camera: {view: LorentzView; revision: number};
  vectors: boolean;
}

const yAxis = new Vector3(0, 1, 0);
const fieldGuides = [[-2.75, -2.2], [-2.75, 0], [-2.75, 2.2], [2.75, -2.2], [2.75, 0], [2.75, 2.2]];

function Arrow({origin, direction, length, color, label, faint = false}: {
  origin: Vec; direction: Vec; length: number; color: string; label?: string; faint?: boolean;
}) {
  if (!direction.some(Boolean)) return null;
  const unit = new Vector3(...direction).normalize();
  const rotation = new Quaternion().setFromUnitVectors(yAxis, unit);
  const thickness = faint ? .015 : .035;
  const tip = faint ? .18 : .24;
  const end = new Vector3(...origin).addScaledVector(unit, length + .13);
  return <>
    <group position={origin} quaternion={rotation}>
      <mesh position={[0, (length - tip) / 2, 0]}>
        <cylinderGeometry args={[thickness, thickness, length - tip, 8]}/>
        <meshBasicMaterial color={color} transparent={faint} opacity={faint ? .38 : 1} toneMapped={false}/>
      </mesh>
      <mesh position={[0, length - tip / 2, 0]}>
        <coneGeometry args={[thickness * 2.45, tip, 12]}/>
        <meshBasicMaterial color={color} transparent={faint} opacity={faint ? .62 : 1} toneMapped={false}/>
      </mesh>
    </group>
    {label && <Html position={end} center style={{pointerEvents:'none'}}>
      <span className="balance-3d-tag" aria-hidden="true" style={{color}}>{label}</span>
    </Html>}
  </>;
}

function Camera({camera: preset, field}: {camera: LorentzSceneProps['camera']; field: Vec}) {
  const {camera, size, invalidate} = useThree();
  const controls = useRef<OrbitControlInstance>(null);
  const polarity = field[1] < 0 ? -1 : 1;
  useEffect(() => {
    if (!controls.current || size.width === 0 || size.height === 0) return;
    const positions: Record<LorentzView, Vec> = {
      perspective: [7, 5, 10], along: [0, polarity * 10, .001], side: [0, 0, 10],
    };
    const zoom = Math.min(size.width / 7.4, size.height / 6.6);
    camera.position.set(...positions[preset.view]);
    camera.zoom = zoom;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    controls.current.target.set(0, 0, 0);
    controls.current.minZoom = zoom * .65;
    controls.current.maxZoom = zoom * 2.8;
    controls.current.update();
    invalidate();
  }, [camera, invalidate, polarity, preset, size.height, size.width]);
  return <OrbitControls ref={controls} makeDefault enablePan={false} enableDamping/>;
}

export default function LorentzScene(props: LorentzSceneProps) {
  const {points, position, velocity, field, force, charge, camera, vectors} = props;
  const sphere = charge > 0 ? lorentzColors.positive : charge < 0 ? lorentzColors.negative : '#d6e0ea';
  const fieldSign = Math.sign(field[1]);
  const moving = velocity.some(Boolean);
  return <Canvas orthographic frameloop="demand" dpr={[1,1.7]} camera={{position:[7,5,10],zoom:70,near:.1,far:80}}
    fallback={<p className="balance-render-message">Thiết bị này không hỗ trợ WebGL. Sơ đồ 2D và số liệu vẫn xem được.</p>}>
    <color attach="background" args={['#0d1823']}/>
    <ambientLight intensity={1.16}/>
    <directionalLight position={[2,5,4]} intensity={2.3}/>
    <Camera camera={camera} field={field}/>
    <gridHelper position={[0,-2.81,0]} args={[6.8,17,'#345364','#233946']}/>
    {vectors && fieldSign !== 0 && fieldGuides.map(([x,z], i) =>
      <Arrow key={i} origin={[x,-2.55*fieldSign,z]} direction={field} length={5.1} color={lorentzColors.field} faint/>)}
    {moving && <Line points={points} color={lorentzColors.path} lineWidth={2.6} transparent opacity={.85}/>}
    {moving && <mesh position={points[0]}>
      <sphereGeometry args={[.065,12,8]}/>
      <meshBasicMaterial color="#aa9ac4"/>
    </mesh>}
    <mesh position={position}>
      <sphereGeometry args={[.15,24,16]}/>
      <meshStandardMaterial color={sphere} emissive={sphere} emissiveIntensity={.30} roughness={.34}/>
    </mesh>
    <Html position={[position[0],position[1]+.26,position[2]]} center style={{pointerEvents:'none'}}>
      <span className="balance-3d-tag" aria-hidden="true" style={{color:sphere}}>{charge > 0 ? '+q' : charge < 0 ? '−q' : 'q = 0'}</span>
    </Html>
    {vectors && <>
      <Arrow origin={position} direction={field} length={.81} color={lorentzColors.field} label="B"/>
      <Arrow origin={position} direction={velocity} length={1.16} color={lorentzColors.velocity} label="v"/>
      <Arrow origin={position} direction={force} length={.96} color={lorentzColors.force} label="F"/>
    </>}
  </Canvas>;
}
