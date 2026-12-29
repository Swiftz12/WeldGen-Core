const add = (a,b) => a.map((v,i)=>v+b[i]);
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const scale = (a,s) => a.map(v=>v*s);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const length = a => Math.hypot(...a);
const unit = a => scale(a,1/length(a));
const lerp = (a,b,t) => add(a,scale(sub(b,a),t));
const clamp = (x,l,h) => Math.min(h,Math.max(l,x));
const angle = (a,b) => Math.acos(clamp(dot(a,b),-1,1))*180/Math.PI;
const EPS = 1e-10;
const bounds = points => ({
  min:[0,1,2].map(i=>points.reduce((v,p)=>Math.min(v,p[i]),Infinity)),
  max:[0,1,2].map(i=>points.reduce((v,p)=>Math.max(v,p[i]),-Infinity))
});
const overlaps = (a,b,tol) => a.min.every((v,i)=>v<=b.max[i]+tol&&a.max[i]>=b.min[i]-tol);

export const defaults = Object.freeze({maxGap:0.5, planeTolerance:0.05, minLength:5,
  minSharpAngle:35, minJointAngle:45, maxJointAngle:135, contactAngle:15, edgeTolerance:1e-6});

function optionsOf(raw){
  if(raw===null || typeof raw!=="object" || Array.isArray(raw)) throw new TypeError("options must be an object");
  for(const key of Object.keys(raw)) if(!(key in defaults)) throw new TypeError("unknown option: "+key);
  const o={...defaults,...raw};
  for(const [k,v] of Object.entries(o)) if(!Number.isFinite(v)||v<0) throw new RangeError(k+" must be finite and nonnegative");
  for(const k of ["minSharpAngle","minJointAngle","maxJointAngle","contactAngle"]) if(o[k]>180) throw new RangeError(k+" must be <=180");
  if(o.minJointAngle>o.maxJointAngle || o.minLength<=0 || o.contactAngle>=90 || o.edgeTolerance<=0) throw new RangeError("invalid angle/length tolerances");
  return o;
}

function prepare(raw, seen){
  if(!raw || typeof raw.id!=="string" || !raw.id || seen.has(raw.id)) throw new TypeError("unique nonempty body id required");
  seen.add(raw.id);
  if(!Array.isArray(raw.vertices)||!Array.isArray(raw.triangles)) throw new TypeError("vertices and triangles required");
  for(const p of raw.vertices) if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)) throw new TypeError("invalid vertex");
  const edges=new Map();
  const triangles=raw.triangles.map((ids,i)=>{
    if(!Array.isArray(ids)||ids.length!==3||new Set(ids).size!==3||!ids.every(j=>Number.isInteger(j)&&j>=0&&j<raw.vertices.length)) throw new TypeError("invalid triangle index");
    const [a,b,c]=ids.map(j=>raw.vertices[j]);
    const n=cross(sub(b,a),sub(c,a));
    if(length(n)<=EPS) throw new RangeError("degenerate triangle in "+raw.id);
    for(let k=0;k<3;k++){
      const x=ids[k],y=ids[(k+1)%3], key=[Math.min(x,y),Math.max(x,y)].join(":");
      if(!edges.has(key)) edges.set(key,{a:Math.min(x,y),b:Math.max(x,y),faces:[]});
      edges.get(key).faces.push(i);
    }
    return {points:[a,b,c],normal:unit(n),bounds:bounds([a,b,c])};
  });
  return {id:raw.id,vertices:raw.vertices,triangles,edges:[...edges.values()],bounds:bounds(raw.vertices)};
}

// Clip a coplanar segment against three oriented half-planes of a triangle.
function clipTriangle(p,q,tri,tol){
  let lo=0,hi=1;
  for(let i=0;i<3;i++){
    const a=tri.points[i], b=tri.points[(i+1)%3];
    const inward=unit(cross(tri.normal,sub(b,a)));
    const f0=dot(inward,sub(p,a))+tol, f1=dot(inward,sub(q,a))+tol;
    const d=f1-f0;
    if(Math.abs(d)<EPS){if(f0<0)return null;continue;}
    const t=-f0/d;
    if(d>0)lo=Math.max(lo,t);else hi=Math.min(hi,t);
    if(hi-lo<=EPS)return null;
  }
  return [lo,hi];
}

function union(intervals,tolerance){
  const out=[];
  for(const [lo,hi] of intervals.sort((a,b)=>a[0]-b[0])){
    const last=out.at(-1);
    if(last && lo<=last[1]+tolerance) last[1]=Math.max(last[1],hi);
    else out.push([lo,hi]);
  }
  return out;
}

/** Detect straight geometric fillet-seam candidates in mm. Offline inspection only. */
export function detectSeams(bodies,rawOptions={}){
  const o=optionsOf(rawOptions),seen=new Set();
  if(!Array.isArray(bodies))throw new TypeError("bodies must be an array");
  const mesh=bodies.map(b=>prepare(b,seen));
  const results=[];
  for(const source of mesh)for(const e of source.edges){
    if(e.faces.length!==2)continue;
    const n0=source.triangles[e.faces[0]].normal,n1=source.triangles[e.faces[1]].normal;
    if(angle(n0,n1)<o.minSharpAngle)continue;
    const a=source.vertices[e.a],b=source.vertices[e.b],len=length(sub(b,a));
    if(len<o.minLength)continue;
    const edgeBounds=bounds([a,b]), slack=o.maxGap+o.planeTolerance+o.edgeTolerance;
    for(const target of mesh){
      if(target===source||!overlaps(edgeBounds,target.bounds,slack))continue;
      const groups=[];
      for(const tri of target.triangles){
        if(!overlaps(edgeBounds,tri.bounds,slack))continue;
        const n=tri.normal, h0=dot(sub(a,tri.points[0]),n),h1=dot(sub(b,tri.points[0]),n);
        if(Math.min(h0,h1)<-o.planeTolerance||Math.max(h0,h1)>o.maxGap+o.planeTolerance||Math.abs(h0-h1)>o.planeTolerance)continue;
        const contact=dot(n0,n)<dot(n1,n)?n0:n1, side=contact===n0?n1:n0;
        if(angle(contact,scale(n,-1))>o.contactAngle)continue;
        const jointAngle=180-angle(side,n);
        if(jointAngle<o.minJointAngle||jointAngle>o.maxJointAngle)continue;
        const p=sub(a,scale(n,h0)),q=sub(b,scale(n,h1));
        const range=clipTriangle(p,q,tri,o.edgeTolerance);
        if(!range)continue;
        let g=groups.find(g=>dot(g.n,n)>1-1e-9&&Math.abs(g.offset-dot(n,tri.points[0]))<=o.edgeTolerance&&dot(g.side,side)>1-1e-9);
        if(!g){g={n,side,p,q,offset:dot(n,tri.points[0]),gap:Math.max(0,(h0+h1)/2),jointAngle,intervals:[]};groups.push(g);}
        g.intervals.push(range);
      }
      for(const g of groups)for(const [lo,hi] of union(g.intervals,o.edgeTolerance/len)){
        const start=lerp(g.p,g.q,lo),end=lerp(g.p,g.q,hi),distance=length(sub(end,start));
        if(distance+o.edgeTolerance<o.minLength)continue;
        results.push({sourceBody:source.id,targetBody:target.id,start,end,length:distance,gap:g.gap,
          jointAngle:g.jointAngle,baseNormal:g.n,sideNormal:g.side,classification:"fillet-candidate"});
      }
    }
  }
  return results;
}
