export type Model = 'wire' | 'loop' | 'solenoid';
export type Vec = [number, number, number];
export interface Parameters { model:Model; current:number; radius:number; length:number; turns:number }
export const MU0 = 4*Math.PI*1e-7;
// Length inputs are metres. Right-handed winding: (x, R cos θ, R sin θ).
export function axialField(p:Parameters, x:number):number {
 const {current:I,radius:R,length:L,turns:N,model}=p;
 if(model==='wire')return MU0*I/(2*Math.PI*Math.max(Math.abs(x),1e-6));
 if(model==='loop')return MU0*N*I*R*R/(2*Math.pow(R*R+x*x,1.5));
 // Finite, thin current-sheet solenoid; the long-solenoid limit is μ₀NI/L.
 return MU0*N*I/(2*L)*((x+L/2)/Math.hypot(R,x+L/2)-(x-L/2)/Math.hypot(R,x-L/2));
}
export function field(p:Parameters, pos:Vec, samples=48):Vec {
 const [x,y,z]=pos;
 if(p.model==='wire') {const r2=x*x+z*z;if(r2<1e-12)return [0,0,0];const f=MU0*p.current/(2*Math.PI*r2);return [z*f,0,-x*f];}
 let bx=0,by=0,bz=0; const n=p.model==='loop'?1:p.turns;
 const k=MU0*p.current/(4*Math.PI)*(p.model==='loop'?p.turns:1);
 for(let j=0;j<n;j++){
  const cx=n===1?0:-p.length/2+(j+.5)*p.length/n;
  for(let i=0;i<samples;i++){
   const a=(i+.5)*2*Math.PI/samples,c=Math.cos(a),s=Math.sin(a);
   const ry=y-p.radius*c,rz=z-p.radius*s,rx=x-cx;
   const dy=-p.radius*s*2*Math.PI/samples,dz=p.radius*c*2*Math.PI/samples;
   const d=Math.pow(rx*rx+ry*ry+rz*rz,1.5);if(d<1e-14)continue;
   bx+=(dy*rz-dz*ry)/d;by+=dz*rx/d;bz-=dy*rx/d;
  }
 }
 return [k*bx,k*by,k*bz];
}
// Display coordinates: one scene unit = 0.1 m. Field lines are numerical,
// normalized Biot–Savart streamlines, sampled in a meridional plane.
export function fieldPaths(p:Parameters,density:number):Vec[][] {
 if(p.model==='wire') {
  const paths:Vec[][]=[];
  for(const y of [-1.6,0,1.6])for(let j=0;j<density;j++){
   const r=.65+j*2.8/Math.max(density-1,1);
   paths.push(Array.from({length:129},(_,i)=>{const a=-i/128*Math.PI*2;return [r*Math.cos(a),y,r*Math.sin(a)] as Vec;}));
  }return paths;
 }
 const R=p.radius*10;
 const paths:Vec[][]=[];
 const evalDir=(v:Vec):Vec=>{const b=field({...p,current:1},[v[0]/10,v[1]/10,0],32),l=Math.hypot(...b);return l>1e-16?[b[0]/l,b[1]/l,0]:[0,0,0];};
 for(let j=0;j<density;j++){
  const start:Vec=[0,R*(.16+.70*j/Math.max(1,density-1)),0];
  const half=(sign:number)=>{const pts:Vec[]=[start];let v:Vec=[...start];
   for(let k=0;k<520;k++){
    const d=evalDir(v),mid:Vec=[v[0]+sign*.028*d[0],v[1]+sign*.028*d[1],0],e=evalDir(mid);
    v=[v[0]+sign*.056*e[0],v[1]+sign*.056*e[1],0];
    if(Math.abs(v[0])>7||Math.abs(v[1])>6||v[1]<0)break;
    pts.push(v); if(k>30&&Math.hypot(v[0]-start[0],v[1]-start[1])<.045)break;
   }return pts;
  };
  const base=[...half(-1).reverse().slice(0,-1),...half(1)];
  for(let k=0;k<6;k++){const a=k*Math.PI/3;paths.push(base.map(v=>[v[0],v[1]*Math.cos(a),v[1]*Math.sin(a)] as Vec));}
 }
 return paths;
}
