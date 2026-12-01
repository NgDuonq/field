import {useEffect, useMemo, useRef} from 'react';
import {Canvas, useThree} from '@react-three/fiber';
import {Html, Line, OrbitControls, RoundedBox} from '@react-three/drei';
import {CanvasTexture, Quaternion, SRGBColorSpace, Vector3} from 'three';
import type {OrbitControls as OrbitControlInstance} from 'three-stdlib';
import {balanceReadings, type BalanceMode, type BalanceParameters} from './balancePhysics';

type Point = [number, number, number];
export type BalanceView = 'perspective' | 'front' | 'top';

interface SceneProps {
  mode: BalanceMode;
  parameters: BalanceParameters;
  displayMass: number;
  vectors: boolean;
  camera: {view: BalanceView; revision: number};
}

const palette = {
  copper: '#e79754', steel: '#7694a1', rubber: '#263945', teal: '#71ddd7',
  force: '#cbf98c', reaction: '#ff9eb5', current: '#ffd39a',
};
const up = new Vector3(0, 1, 0);
const pivotY = 2.22;

function joint(a: Point, b: Point) {
  const start = new Vector3(...a);
  const end = new Vector3(...b);
  const difference = end.clone().sub(start);
  return {
    center: start.lerp(end, .5),
    rotation: new Quaternion().setFromUnitVectors(up, difference.clone().normalize()),
    length: difference.length(),
  };
}

function Block({position, size, color, radius = .04, metal = .32}: {
  position: Point; size: Point; color: string; radius?: number; metal?: number;
}) {
  return <RoundedBox position={position} args={size} radius={radius} smoothness={2}>
    <meshStandardMaterial color={color} metalness={metal} roughness={.48}/>
  </RoundedBox>;
}

function Rod({a, b, color, radius = .034}: {a: Point; b: Point; color: string; radius?: number}) {
  const {center, rotation, length} = joint(a, b);
  return <mesh position={center} quaternion={rotation}>
    <cylinderGeometry args={[radius, radius, length, 12]}/>
    <meshStandardMaterial color={color} metalness={.43} roughness={.34}/>
  </mesh>;
}

function Tag({position, color, children}: {position: Point; color: string; children: string}) {
  return <Html position={position} center style={{pointerEvents: 'none'}}>
    <span className="balance-3d-tag" aria-hidden="true" style={{color}}>{children}</span>
  </Html>;
}

function Arrow({origin, vector, color, caption}: {origin: Point; vector: Point; color: string; caption?: string}) {
  const direction = new Vector3(...vector);
  const length = direction.length();
  if (length < .001) return null;
  const rotation = new Quaternion().setFromUnitVectors(up, direction.normalize());
  const tip = Math.min(.18, length * .36);
  const tail = length - tip;
  const labelPosition: Point = [origin[0] + vector[0], origin[1] + vector[1] + .15, origin[2] + vector[2]];
  return <>
    <group position={origin} quaternion={rotation}>
      <mesh position={[0, tail / 2, 0]}>
        <cylinderGeometry args={[.026, .026, tail, 9]}/>
        <meshBasicMaterial color={color} toneMapped={false}/>
      </mesh>
      <mesh position={[0, tail + tip / 2, 0]}>
        <coneGeometry args={[.081, tip, 12]}/>
        <meshBasicMaterial color={color} toneMapped={false}/>
      </mesh>
    </group>
    {caption && <Tag position={labelPosition} color={color}>{caption}</Tag>}
  </>;
}

function VerticalForce({origin, force, color, caption}: {origin: Point; force: number; color: string; caption: string}) {
  const length = Math.sign(force) * (.49 + .53 * Math.tanh(Math.abs(force) / .12));
  return <Arrow origin={origin} vector={[0, length, 0]} color={color} caption={caption}/>;
}

function Magnet({x = 0, floor, fieldHeight, parameters, vectors}: {
  x?: number; floor: number; fieldHeight: number; parameters: BalanceParameters; vectors: boolean;
}) {
  const poleHeight = Math.max(.42, fieldHeight - floor + .04);
  const poleY = floor + poleHeight / 2;
  return <group position={[x, 0, 0]}>
    <Block position={[0, floor + .1, 0]} size={[2.18, .2, 2.13]} color="#4a5e69"/>
    {([-1, 1] as const).map(side => {
      const north = side === parameters.polarity;
      const color = north ? '#a64d5b' : '#4477a6';
      return <group key={side}>
        <Block position={[0, poleY, side * 1.01]} size={[2.06, poleHeight, .37]} color={color}/>
        <Block position={[0, fieldHeight + .01, side * 1.01]} size={[2.05, .085, .36]} color={north ? '#d97982' : '#7faee0'}/>
        {vectors && <Tag position={[.66, fieldHeight + .23, side * 1.05]} color={north ? '#ffb3bd' : '#b7d9fa'}>{north ? 'N' : 'S'}</Tag>}
      </group>;
    })}
    {vectors && parameters.field > 0 && [-.75, -.38, 0, .38, .75].map((offset, index) =>
      <Arrow key={offset} origin={[offset, fieldHeight + .09, .75 * parameters.polarity]}
        vector={[0, 0, -1.48 * parameters.polarity]} color={palette.teal} caption={index === 0 ? 'B' : undefined}/>)}
  </group>;
}

function Conductor({parameters, vectors, span, frame = false}: {
  parameters: BalanceParameters; vectors: boolean; span: number; frame?: boolean;
}) {
  const half = .21 + .55 * (parameters.length / .30);
  const currentSign = Math.sign(parameters.current);
  const angle = Math.PI / 2 - parameters.angle * Math.PI / 180;
  return <group rotation={[0, angle, 0]}>
    {Array.from({length: parameters.turns}, (_, i) => {
      const turnOffset = (i - (parameters.turns - 1) / 2) * .105;
      return <group position={[0, 0, turnOffset]} key={i}>
        {frame
          ? <Line points={[[-span, 0, 0], [span, 0, 0], [span, .45, 0], [-span, .45, 0], [-span, 0, 0]]}
              color={palette.copper} lineWidth={3}/>
          : <Rod a={[-span, 0, 0]} b={[span, 0, 0]} color={palette.copper} radius={.041}/>}
        <Rod a={[-half, 0, 0]} b={[half, 0, 0]} color="#ffc686" radius={.058}/>
      </group>;
    })}
    {vectors && currentSign !== 0 && <Arrow origin={[-half * currentSign, .15, 0]}
      vector={[2 * half * currentSign, 0, 0]} color={palette.current} caption="I"/>}
    {vectors && <>
      <Tag position={[-span, .21, 0]} color={palette.current}>P</Tag>
      <Tag position={[span, .21, 0]} color={palette.current}>Q</Tag>
    </>}
  </group>;
}

function ScaleDisplay({value}: {value: number}) {
  const texture = useMemo(() => {
    const surface = document.createElement('canvas');
    surface.width = 512;
    surface.height = 128;
    const ctx = surface.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#102926';
    ctx.fillRect(0, 0, surface.width, surface.height);
    ctx.fillStyle = '#baf3d9';
    ctx.font = '600 76px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${value.toFixed(2)} g`, 256, 68);
    const display = new CanvasTexture(surface);
    display.colorSpace = SRGBColorSpace;
    display.anisotropy = 4;
    return display;
  }, [value]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return <mesh position={[0, .31, 1.328]}>
    <planeGeometry args={[1.46, .28]}/>
    <meshBasicMaterial map={texture} toneMapped={false}/>
  </mesh>;
}

function Digital({parameters, displayMass, vectors}: SceneProps) {
  const reading = balanceReadings(parameters);
  const wireY = 1.68;
  const magnetRise = reading.contact ? 0 : .14;
  return <>
    <Block position={[0, .29, 0]} size={[2.9, .49, 2.6]} color={palette.rubber} radius={.11}/>
    <Block position={[0, .58, 0]} size={[2.72, .13, 2.4]} color={palette.steel}/>
    <Block position={[0, .31, 1.295]} size={[1.66, .33, .05]} color="#101c21"/>
    <ScaleDisplay value={displayMass}/>
    <group position={[0, magnetRise, 0]}>
      <Magnet floor={.65} fieldHeight={1.49} parameters={parameters} vectors={vectors}/>
    </group>
    <group position={[0, wireY, 0]} rotation={[0, Math.PI / 2 - parameters.angle * Math.PI / 180, 0]}>
      {[-2.23, 2.23].map(x => <group key={x}>
        <Block position={[x, .12 - wireY, 0]} size={[.54, .14, .46]} color={palette.rubber}/>
        <Rod a={[x, .12 - wireY, 0]} b={[x, .02, 0]} color={palette.steel} radius={.044}/>
        <Block position={[x, 0, 0]} size={[.24, .22, .25]} color="#567486"/>
      </group>)}
    </group>
    <group position={[0, wireY, 0]}><Conductor parameters={parameters} vectors={vectors} span={2.23}/></group>
    {vectors && <>
      <VerticalForce origin={[0, wireY + .02, .11]} force={reading.force} color={palette.force} caption="F dây"/>
      <VerticalForce origin={[1.06, 1.41 + magnetRise, 1.23]} force={reading.reaction} color={palette.reaction} caption="F nam châm"/>
    </>}
  </>;
}

function Spring({x, top, bottom}: {x: number; top: number; bottom: number}) {
  const points = Array.from({length: 145}, (_, i): Point => {
    const t = i / 144;
    const theta = t * Math.PI * 18;
    return [x + .093 * Math.cos(theta), top + (bottom - top) * t, .093 * Math.sin(theta)];
  });
  return <Line points={points} color="#b4d4de" lineWidth={2.7}/>;
}

function SpringRig({parameters, vectors}: SceneProps) {
  const reading = balanceReadings(parameters);
  const wireY = 2.12 - .43 * Math.tanh(reading.extension / .026);
  const angle = Math.PI / 2 - parameters.angle * Math.PI / 180;
  return <>
    <Block position={[0, .24, 0]} size={[2.66, .38, 2.43]} color={palette.rubber}/>
    <Magnet floor={.43} fieldHeight={1.6} parameters={parameters} vectors={vectors}/>
    <group rotation={[0, angle, 0]}>
      <Rod a={[-2.04, 3.07, 0]} b={[2.04, 3.07, 0]} color={palette.steel} radius={.055}/>
      {[-2.04, 2.04].map(x => <group key={x}>
        <Block position={[x, .12, 0]} size={[.52, .14, .47]} color={palette.rubber}/>
        <Rod a={[x, .13, 0]} b={[x, 3.07, 0]} color={palette.steel} radius={.048}/>
      </group>)}
      {[-1.44, 1.44].map(x => <group key={x}>
        <Spring x={x} top={2.98} bottom={wireY + .19}/>
        <Rod a={[x, wireY, 0]} b={[x, wireY + .2, 0]} color="#a5bfca" radius={.024}/>
      </group>)}
    </group>
    <group position={[0, wireY, 0]}><Conductor parameters={parameters} vectors={vectors} span={1.44}/></group>
    {vectors && <VerticalForce origin={[.18, wireY, .14]} force={reading.force} color={palette.force} caption="F dây"/>}
  </>;
}

function Lever({parameters, vectors}: SceneProps) {
  const reading = balanceReadings(parameters);
  const left = -1.12 - (parameters.wireArm - .05) * 4.4;
  const right = .75 + (parameters.massArm - .1) * 4.2;
  const tilt = reading.balanced ? 0 : .19 * Math.tanh(reading.torque / .009);
  // Rotate the beam, then keep the force arrows and the counterweight vertical in world space.
  const movingPoint = (x: number): Point => [x * Math.cos(tilt), pivotY + x * Math.sin(tilt), 0];
  const [wireX, beamY] = movingPoint(left);
  const [weightX, weightY] = movingPoint(right);
  const wireY = beamY - .47;
  return <>
    <Magnet x={left} floor={.10} fieldHeight={1.38} parameters={parameters} vectors={vectors}/>
    <Block position={[0, .12, 0]} size={[.8, .14, 1.08]} color={palette.rubber}/>
    <Rod a={[0, .2, -.30]} b={[0, pivotY, -.3]} color={palette.steel} radius={.085}/>
    <Rod a={[0, .2, .30]} b={[0, pivotY, .3]} color={palette.steel} radius={.085}/>
    <Rod a={[0, pivotY, -.4]} b={[0, pivotY, .4]} color="#aec5cf" radius={.096}/>
    <group position={[0, pivotY, 0]} rotation={[0, 0, tilt]}>
      <Block position={[(left + right) / 2, 0, -.20]} size={[right - left + .43, .12, .18]} color="#dfac72" radius={.03}/>
      <Tag position={[left / 2, .25, -.2]} color="#ffd6a4">a</Tag>
      <Tag position={[right / 2, .25, -.2]} color="#ffd6a4">b</Tag>
    </group>
    <Rod a={[wireX, beamY, -.2]} b={[wireX, wireY + .43, 0]} color={palette.copper} radius={.028}/>
    <group position={[wireX, wireY, 0]}><Conductor parameters={parameters} vectors={vectors} span={.82} frame/></group>
    {parameters.counterMass > 0 && <>
      <Rod a={[weightX, weightY, -.2]} b={[weightX, weightY - .34, -.2]} color={palette.steel} radius={.025}/>
      <Block position={[weightX, weightY - .46, -.2]} size={[.34, .25, .34]} color="#9c7254"/>
      {vectors && <VerticalForce origin={[weightX, weightY - .58, -.2]}
        force={-parameters.counterMass * parameters.gravity} color={palette.reaction} caption="P"/>}
    </>}
    {vectors && <VerticalForce origin={[wireX + .15, wireY, .13]} force={reading.force} color={palette.force} caption="F dây"/>}
  </>;
}

function CameraRig({preset}: {preset: SceneProps['camera']}) {
  const controls = useRef<OrbitControlInstance>(null);
  const {camera, size, invalidate} = useThree();
  const {view, revision} = preset;
  useEffect(() => {
    if (!controls.current || !size.width || !size.height) return;
    const positions: Record<BalanceView, Point> = {perspective: [6.6, 5.2, 8.2], front: [0, 1.45, 9], top: [0, 9, .001]};
    const target = new Vector3(0, 1.45, 0);
    const zoom = Math.min(size.width / 7.4, size.height / (view === 'top' ? 5.5 : 4.72));
    camera.zoom = zoom;
    camera.position.set(...positions[view]);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    controls.current.target.copy(target);
    controls.current.minZoom = zoom * .65;
    controls.current.maxZoom = zoom * 2.6;
    controls.current.update();
    invalidate();
  }, [camera, invalidate, revision, size.width, size.height, view]);
  return <OrbitControls ref={controls} makeDefault enableDamping enablePan={false} maxPolarAngle={Math.PI * .51}/>;
}

export default function BalanceScene(props: SceneProps) {
  const Apparatus = {digital: Digital, spring: SpringRig, lever: Lever}[props.mode];
  return <Canvas orthographic frameloop="demand" camera={{position: [6.6, 5.2, 8.2], zoom: 75, near: .1, far: 60}}
    dpr={[1, 1.75]} gl={{antialias: true}} fallback={<p className="balance-render-message">Thiết bị này không hỗ trợ WebGL. Bạn có thể mở sơ đồ 2D.</p>}>
    <color attach="background" args={['#0e1923']}/>
    <ambientLight intensity={.48}/>
    <hemisphereLight args={['#d1ebff', '#36515d', .95]}/>
    <directionalLight position={[4, 7, 6]} intensity={2.25} color="#ffe4cc"/>
    <directionalLight position={[-4, 2, -5]} intensity={1.18} color="#83cad9"/>
    <CameraRig preset={props.camera}/>
    <Block position={[0, -.08, 0]} size={[6.9, .17, 4.7]} color="#263945" radius={.06}/>
    <gridHelper args={[4.4, 16, '#466571', '#314a57']} position={[0, .02, 0]}/>
    <Apparatus {...props}/>
  </Canvas>;
}
