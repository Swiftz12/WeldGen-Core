// General CAD geometry from the original WeldGen engine; no industrial cell data.
import {readCad} from './cad-engine/occt.mjs';
import {buildModel} from './cad-engine/mesh.mjs';
import {detectJoints} from './cad-engine/joints.mjs';

export {readCad,buildModel,detectJoints};
export function analyzeRawCad(raw,{minLength=15,planeTolerance=0.6}={}) {
  if (!Number.isFinite(minLength)||minLength<=0 || !Number.isFinite(planeTolerance)||planeTolerance<0) throw new RangeError('Invalid CAD tolerances');
  const {positions,index,faceOf}=raw;
  if (!Array.isArray(positions)||positions.length%3||!positions.length||!positions.every(Number.isFinite)||
      !Array.isArray(index)||index.length%3||!index.length||!index.every(i=>Number.isSafeInteger(i)&&i>=0&&i<positions.length/3)||
      !Array.isArray(faceOf)||faceOf.length!==index.length/3) throw new TypeError('Invalid triangulated CAD geometry');
  const model=buildModel(raw);
  const candidates=detectJoints(model,{minLen:minLength,planeTol:planeTolerance,step:1,minAng:45,maxAng:135}).map(j=>({
    id:j.id,sourceBody:String(j.bodyA),targetBody:String(j.bodyB),start:j.p0,end:j.p1,length:j.length,jointAngle:j.angle,
    baseNormal:j.nBase,sideNormal:j.nSide,bisector:j.bisector,classification:'fillet-candidate'
  }));
  const bodies=model.bodies.map(b=>{
    const map=new Map(),vertices=[],triangles=[];
    const local=i=>{if(!map.has(i)){map.set(i,vertices.length);vertices.push(model.verts[i]);}return map.get(i);};
    for(const t of b.tris)triangles.push(model.tris[t].map(local));
    return {id:String(b.id),vertices,triangles};
  });
  return {units:'mm',source:model.source==='cad'?'cad':'triangulated-cad',bodies,candidates,regionCount:model.regions.length};
}

export async function analyzeCad(occt,bytes,name,options) {
  return analyzeRawCad(await readCad(occt,bytes,name),options);
}
