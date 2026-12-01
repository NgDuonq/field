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
