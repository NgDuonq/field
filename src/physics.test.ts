import {faradayReading, lenzReading, releasePendulums, sampleMagnetDrag, stepPendulums} from './inductionLessonPhysics';
import {defaultInduction, inductionReading} from './inductionPhysics';
import {defaultFlux, fluxReading, immersedFraction} from './fluxPhysics';
import {defaultLorentz, lorentzExperiment, magneticForce, particleAt} from "./lorentzPhysics";

import {test} from 'node:test';import assert from 'node:assert/strict';import {axialField,field,MU0,type Parameters} from './physics';
import {defaultBalance,balanceReadings,wireForce,fieldFromMassChange} from './balancePhysics';
const p:Parameters={model:'wire',current:5,radius:.15,length:.6,turns:12};
test('infinite wire: magnitude, right-hand rule, radial falloff',()=>{assert.ok(Math.abs(axialField(p,.1)-1e-5)<1e-14);assert.ok(field(p,[.1,0,0])[2]<0);assert.equal(axialField(p,.2),axialField(p,.1)/2);});
test('loop: numerical Biot–Savart agrees with axial solution and reverses',()=>{const q={...p,model:'loop' as const,turns:3};for(const x of [0,.1,.4]){const b=field(q,[x,0,0],128);assert.ok(Math.abs(b[0]/axialField(q,x)-1)<1e-10);assert.ok(Math.abs(b[1])+Math.abs(b[2])<1e-15);}assert.equal(axialField({...q,current:-5},0),-axialField(q,0));});
test('finite solenoid approaches long-solenoid limit',()=>{const q={...p,model:'solenoid' as const,radius:.001,length:1};assert.ok(Math.abs(axialField(q,0)/(MU0*q.turns*q.current/q.length)-1)<.00001);});
test('discrete windings converge to current-sheet result',()=>{const q={...p,model:'solenoid' as const,turns:24};for(const x of [0,.2,.6])assert.ok(Math.abs(field(q,[x,0,0],96)[0]/axialField(q,x)-1)<.005);});
test('zero current produces zero field',()=>{for(const model of ['wire','loop','solenoid'] as const){assert.equal(Math.abs(axialField({...p,model,current:0},.1)),0);assert.ok(field({...p,model,current:0},[.1,.1,0]).every(n=>n===0));}});
test('balance: opposite forces change the magnet load with the correct sign',()=>{
 const q={...defaultBalance,current:5,field:.1,length:.05,gravity:10};
 const r=balanceReadings(q);
 assert.ok(Math.abs(r.force-.025)<1e-12);
 assert.equal(r.reaction,-r.force);
 assert.ok(Math.abs((r.scaleMass-q.magnetMass)*1000-2.5)<1e-10);
 assert.ok(Math.abs(fieldFromMassChange(r.scaleMass-q.magnetMass,q)!-.1)<1e-12);
 const reversed=balanceReadings({...q,current:-5});
 assert.ok(reversed.scaleMass<q.magnetMass);
 assert.equal(wireForce({...q,current:-5,polarity:-1}),r.force);
});
test('balance: sine law, turns, zero current and parallel wire',()=>{
 const q={...defaultBalance,angle:90};const f=wireForce(q);
 assert.ok(Math.abs(wireForce({...q,angle:30})-f/2)<1e-12);
 assert.ok(Math.abs(wireForce({...q,angle:150})-f/2)<1e-12);
 assert.equal(wireForce({...q,turns:5}),f*5);
 for(const angle of [0,180]){assert.equal(wireForce({...q,angle}),0);assert.equal(fieldFromMassChange(.001,{...q,angle}),null);}
 assert.equal(wireForce({...q,current:0}),0);
 assert.equal(fieldFromMassChange(.001,{...q,current:0}),null);
});
test('two springs share the load, and unsupported states are flagged',()=>{
 const q={...defaultBalance,current:5,field:.049,length:1,wireMass:.01,stiffness:5,polarity:-1 as const};
 const r=balanceReadings(q);
 assert.ok(Math.abs(r.force+.245)<1e-12);
 assert.ok(Math.abs(r.extension-.0343)<1e-12);
 assert.ok(Math.abs(2*r.tension-(q.wireMass*q.gravity-r.force))<1e-12);
 assert.equal(balanceReadings({...q,polarity:1}).taut,false);
 assert.equal(balanceReadings({...q,magnetMass:.001}).contact,false);
});
test('lever: reference example balances moments and doubles required mass with current',()=>{
 const q={...defaultBalance,current:2,field:.08,length:.3,polarity:-1 as const,counterMass:.012/9.8};
 const r=balanceReadings(q);
 assert.ok(Math.abs(r.force+.048)<1e-12);
 assert.ok(Math.abs(-r.force*q.wireArm-.0048)<1e-12);
 assert.ok(r.balanced);
 assert.ok(balanceReadings({...q,counterMass:.001224}).balanced);
 assert.ok(Math.abs(r.requiredMass!-.012/9.8)<1e-12);
 assert.equal(balanceReadings({...q,current:4}).requiredMass,r.requiredMass!*2);
 assert.equal(balanceReadings({...q,polarity:1}).requiredMass,null);
});

test('Lorentz force reverses with charge and vanishes along the magnetic field',()=>{
 const speed=[2,0,0] as [number,number,number], field=[0,0,-3] as [number,number,number];
 assert.deepEqual(magneticForce(1,speed,field),[0,6,0]);
 assert.deepEqual(magneticForce(-1,speed,field),[0,-6,0]);
 assert.deepEqual(magneticForce(1,[0,0,2],field),[0,0,0]);
});

test('Lorentz trajectory is analytic and conserves speed over a full orbit',()=>{
 const experiment=lorentzExperiment(defaultLorentz);
 assert.equal(experiment.trajectory,'circle');
 const initial=particleAt(experiment,0), quarter=particleAt(experiment,experiment.period!/4);
 assert.ok(initial.force[2]>0);
 assert.ok(Math.abs(quarter.position[0]-experiment.radius!)<1e-14);
 assert.ok(Math.abs(quarter.position[2]-experiment.radius!)<1e-14);
 assert.ok(Math.abs(Math.hypot(...quarter.velocity)-experiment.speed)<1e-8);
 assert.ok(Math.hypot(...particleAt(experiment,experiment.period!).position)<1e-14);
 assert.equal(lorentzExperiment({...defaultLorentz,speed:4}).period,experiment.period);
});

test('Lorentz helix advances one pitch per turn, with a straight limit',()=>{
 const experiment=lorentzExperiment({...defaultLorentz,angle:135,polarity:-1});
 const afterTurn=particleAt(experiment,experiment.period!);
 assert.equal(experiment.trajectory,'helix');
 assert.ok(afterTurn.position[1]>0);
 assert.ok(Math.abs(afterTurn.position[1]+experiment.parallel*experiment.period!)<1e-14);
 assert.ok(Math.hypot(afterTurn.position[0],afterTurn.position[2])<1e-14);
 for(const change of [{charge:0},{field:0},{angle:0},{angle:180}]){
  const straight=lorentzExperiment({...defaultLorentz,...change});
  assert.equal(straight.trajectory,'straight');
  assert.equal(straight.period,null);
  assert.deepEqual(particleAt(straight,straight.duration).force,[0,0,0]);
 }
 assert.equal(lorentzExperiment({...defaultLorentz,speed:0}).trajectory,'stationary');
});

test('flux: worksheet example, orientation and turn count', () => {
 const p={...defaultFlux,angle:60,size:Math.sqrt(12),field:50,turns:8};
 const result=fluxReading('rotate',p);
 assert.ok(Math.abs(result.single-3e-5)<1e-14);
 assert.ok(Math.abs(result.linked-2.4e-4)<1e-14);
 assert.equal(fluxReading('rotate',{...p,angle:90}).single,0);
 assert.ok(Math.abs(fluxReading('rotate',{...p,angle:120}).single+result.single)<1e-14);
 assert.equal(fluxReading('rotate',{...p,normal:-1}).single,-result.single);
});

test('flux: partial circular area is a segment, and opposite zones can cancel', () => {
 const p={...defaultFlux,shape:'circle' as const};
 for(const entry of [0,50,100]) assert.equal(immersedFraction('circle',entry),entry/100);
 assert.ok(Math.abs(immersedFraction('circle',25)-.1955011)<1e-7);
 assert.equal(fluxReading('entry',{...p,insertion:0}).single,0);
 const zones=fluxReading('zones',{...p,field:60,outerField:-20,innerRatio:50});
 assert.ok(zones.innerFlux>0 && zones.outerFlux<0);
 assert.ok(Math.abs(zones.single)<1e-14);
});

test('induction: Faraday derivative and open-circuit voltage agree in all three models', () => {
 const p=defaultInduction, omega=2*Math.PI*p.frequency, phase=.6, dt=1e-6;
 for(const mode of ['magnet','boundary','generator'] as const){
  const point=inductionReading(mode,p,phase,true);
  const before=inductionReading(mode,p,phase-omega*dt,true);
  const after=inductionReading(mode,p,phase+omega*dt,true);
  assert.ok(Math.abs(point.emf+(after.linkage-before.linkage)/(2*dt))<1e-7);
  assert.ok(point.power>0);
  const open=inductionReading(mode,{...p,closed:false},phase,true);
  assert.equal(open.emf,point.emf);
  assert.equal(open.current,0);
  assert.equal(open.power,0);
  assert.equal(inductionReading(mode,p,phase,false).emf,0);
  assert.equal(inductionReading(mode,{...p,direction:-1},phase,true).emf,-point.emf);
 }
});

test('induction: stationary flux, fully immersed loop, and alternating generator', () => {
 const p=defaultInduction;
 assert.ok(inductionReading('magnet',p,1,false).linkage>0);
 assert.equal(inductionReading('boundary',p,Math.PI/2,true).emf,0);
 assert.equal(inductionReading('boundary',p,3*Math.PI/2,true).linkage,0);
 const positive=inductionReading('generator',p,Math.PI/2,true);
 const negative=inductionReading('generator',p,3*Math.PI/2,true);
 assert.ok(positive.current>0);
 assert.equal(negative.current,-positive.current);
 assert.equal(negative.power,positive.power);
});

test('lesson 07: signed flux and induced field for each Lenz case', () => {
 const cases = [
  {north:true, velocity:-.08, external:-1, induced:1},
  {north:true, velocity:.08, external:-1, induced:-1},
  {north:false, velocity:-.08, external:1, induced:-1},
  {north:false, velocity:.08, external:1, induced:1},
 ];
 for (const {north,velocity,external,induced} of cases) {
  const closed=lenzReading(.13,velocity,north,true);
  assert.equal(Math.sign(closed.linkage),external);
  assert.equal(closed.externalDirection,external);
  assert.equal(closed.inducedDirection,induced);
  assert.equal(Math.sign(closed.current),induced);
  assert.equal(Math.sign(closed.fluxRate),-induced);
  assert.equal(closed.emf,-closed.fluxRate);
  const open=lenzReading(.13,velocity,north,false);
  assert.equal(open.current,0);
  assert.equal(open.inducedDirection,0);
  assert.equal(open.emf,closed.emf);
 }
 const still=lenzReading(.13,0,true,true);
 assert.ok(still.linkage<0);
 assert.equal(still.fluxRate,0);
 assert.equal(still.emf,0);
 assert.equal(still.inducedDirection,0);
});

test('lesson 07: the ramp induces emf only while flux is changing', () => {
 const at=(time:number,closed=true)=>faradayReading(.02,.08,.5,.01,100,10,closed,time);
 assert.equal(at(-.1).emf,0);
 assert.equal(at(.25).emf,-.12);
 assert.equal(at(.25,false).current,0);
 assert.equal(at(.6).emf,0);
 assert.equal(at(.6).field,.08);
});

test('lesson 07: slotted plate heats less and no field gives no eddy braking', () => {
 const start=releasePendulums();
 const after=stepPendulums(start,1,3);
 assert.ok(after[0].heat>after[1].heat);
 assert.ok(after[1].heat>after[2].heat);
 assert.equal(after[2].heat,0);
 const fieldOff=stepPendulums(start,0,3);
 assert.deepEqual(fieldOff[0],fieldOff[1]);
 assert.deepEqual(fieldOff[1],fieldOff[2]);
});

test('manual magnet drag: faster motion increases deflection, holding and end stops give zero', () => {
  const start = {gap:.17,time:1000};
  const slow = sampleMagnetDrag(start,.14,1600);
  const fast = sampleMagnetDrag(start,.14,1150);
  const current = (sample:typeof slow) => lenzReading(sample.gap,sample.velocity,true,true).current;
  assert.ok(current(slow)>0);
  assert.ok(Math.abs(current(fast)-4*current(slow))<1e-12);
  assert.ok(current(sampleMagnetDrag(fast,.16,1250))<0);
  assert.equal(current(sampleMagnetDrag(fast,fast.gap,1450)),0);
  const bottom=sampleMagnetDrag(fast,0,1500);
  assert.equal(bottom.gap,.055);
  assert.equal(current(sampleMagnetDrag(bottom,0,1550)),0);
});
