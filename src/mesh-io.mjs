/** Parse a conservative subset of Wavefront OBJ into indexed, millimetre bodies. */
export function parseOBJ(text,{units="mm",split="object"}={}){
  if(typeof text!=="string")throw new TypeError("OBJ input must be text");
  const factors={mm:1,cm:10,m:1000,in:25.4};
  if(!Object.hasOwn(factors,units))throw new RangeError("units must be mm, cm, m or in");
  if(split!=="object"&&split!=="group")throw new RangeError("split must be object or group");
  const vertices=[],bodies=[],names=new Map();
  let label="body",body=null,indexMap=null;
  function start(){
    const n=(names.get(label)||0)+1; names.set(label,n);
    let id=n===1?label:label+"#"+n;
    while(bodies.some(b=>b.id===id))id+="#";
    body={id,vertices:[],triangles:[]};bodies.push(body);indexMap=new Map();
  }
  function local(i){
    if(!indexMap.has(i)){indexMap.set(i,body.vertices.length);body.vertices.push(vertices[i]);}
    return indexMap.get(i);
  }
  for(const [lineIndex,line] of text.split(/\r?\n/).entries()){
    const data=line.replace(/#.*/,"").trim();
    if(!data)continue;
    const [tag,...args]=data.split(/\s+/);
    const fail=msg=>{throw new Error("OBJ line "+(lineIndex+1)+": "+msg);};
    if(tag==="v"){
      if(args.length!==3)fail("expected exactly three vertex coordinates (no homogeneous or color extension)");
      const p=args.map(x=>Number(x)*factors[units]);
      if(!p.every(Number.isFinite))fail("non-finite vertex");
      vertices.push(p);
    }else if(tag===(split==="object"?"o":"g")){
      label=args.join(" ")||"body";body=null;indexMap=null;
    }else if(tag==="f"){
      if(args.length!==3)fail("triangulated faces required; triangulate the OBJ before import");
      const ids=args.map(token=>{
        const i=token.split("/")[0];
        if(!/^-?\d+$/.test(i))fail("invalid face index");
        const num=Number(i),idx=num>0?num-1:vertices.length+num;
        if(!Number.isSafeInteger(num)||num===0||idx<0||idx>=vertices.length)fail("face index outside defined vertices");
        return idx;
      });
      if(new Set(ids).size!==3)fail("duplicate face index");
      if(!body)start();
      body.triangles.push(ids.map(local));
    }
  }
  if(!bodies.length)throw new Error("OBJ has no triangulated faces");
  return bodies;
}

/** Report mesh topology issues without modifying input or silently healing geometry. */
export function inspectMesh(bodies){
  if(!Array.isArray(bodies))throw new TypeError("bodies must be an array");
  return bodies.map(body=>{
    if(!body||!Array.isArray(body.vertices)||!Array.isArray(body.triangles))throw new TypeError("invalid body");
    const edges=new Map(),coords=new Set();
    let repeatedVertexPositions=0,degenerateTriangles=0;
    for(const v of body.vertices){
      if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))throw new TypeError("invalid vertex");
      const key=v.join(",");
      if(coords.has(key))repeatedVertexPositions++;else coords.add(key);
    }
    for(const tri of body.triangles){
      if(!Array.isArray(tri)||tri.length!==3||!tri.every(i=>Number.isSafeInteger(i)&&i>=0&&i<body.vertices.length))throw new TypeError("invalid triangle");
      const [a,b,c]=tri.map(i=>body.vertices[i]);
      const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);
      if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<=1e-10)degenerateTriangles++;
      for(let j=0;j<3;j++){
        const x=tri[j],y=tri[(j+1)%3],key=Math.min(x,y)+":"+Math.max(x,y);
        const e=edges.get(key)||{uses:0,balance:0};
        e.uses++;e.balance+=x<y?1:-1;edges.set(key,e);
      }
    }
    let boundaryEdges=0,nonManifoldEdges=0,windingConflicts=0;
    for(const e of edges.values()){
      if(e.uses===1)boundaryEdges++;
      if(e.uses>2)nonManifoldEdges++;
      if(e.uses===2&&e.balance!==0)windingConflicts++;
    }
    return {bodyId:body.id,vertices:body.vertices.length,triangles:body.triangles.length,boundaryEdges,
      nonManifoldEdges,windingConflicts,repeatedVertexPositions,degenerateTriangles};
  });
}
