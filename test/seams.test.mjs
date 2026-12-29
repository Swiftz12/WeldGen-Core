import {test} from "node:test";
import assert from "node:assert/strict";
import {detectSeams} from "../src/index.mjs";
import {box} from "../examples/box.mjs";
const base=()=>box("base",[0,0,-10],[100,80,0]);
const plate=(gap=0)=>box("plate",[20,35,gap],[80,45,40+gap]);
const lengths=xs=>xs.map(x=>Math.round(x.length*1e5)/1e5).sort((a,b)=>a-b);
test("T joint: four edges, coplanar triangulation does not split seams",()=>{
  const seams=detectSeams([base(),plate()]);
  assert.deepEqual(lengths(seams),[10,10,60,60]);
  assert.ok(seams.every(s=>s.jointAngle===90&&s.gap===0&&s.start[2]===0&&s.end[2]===0));
});
test("gap projection respects explicit maximum",()=>{
  assert.equal(detectSeams([base(),plate(1)]).length,0);
  const seams=detectSeams([base(),plate(1)],{maxGap:1.1});
  assert.equal(seams.length,4); assert.ok(seams.every(s=>s.gap===1&&s.start[2]===0));
});
test("minimum length filters short seams",()=>{
  assert.deepEqual(lengths(detectSeams([base(),plate()],{minLength:15})),[60,60]);
});
test("partial support clips both endpoints, even when both outside",()=>{
  const target=box("base",[30,0,-10],[70,80,0]);
  const seams=detectSeams([target,plate()]).filter(s=>s.sourceBody==="plate");
  assert.deepEqual(lengths(seams),[40,40]);
  assert.ok(seams.every(s=>Math.abs(Math.min(s.start[0],s.end[0])-30)<1e-5&&Math.abs(Math.max(s.start[0],s.end[0])-70)<1e-5));
});
test("disconnected support patches preserve a physical gap",()=>{
  const left=box("base",[25,0,-10],[35,80,0]), right=box("unused",[65,0,-10],[75,80,0]);
  const shift=left.vertices.length;
  left.vertices.push(...right.vertices);
  left.triangles.push(...right.triangles.map(t=>t.map(i=>i+shift)));
  const seams=detectSeams([left,plate()]).filter(s=>s.sourceBody==="plate");
  assert.deepEqual(lengths(seams),[10,10,10,10]);
});
test("non-contacting bodies yield no candidates",()=>{
  assert.equal(detectSeams([base(),box("plate",[200,200,0],[230,210,40])]).length,0);
});
test("single body and empty assemblies",()=>{
  assert.deepEqual(detectSeams([base()]),[]); assert.deepEqual(detectSeams([]),[]);
});
test("translation preserves geometry and candidate counts",()=>{
  const moved=[base(),plate()].map(b=>({...b,vertices:b.vertices.map(([x,y,z])=>[x+999,y-432,z+71])}));
  assert.deepEqual(lengths(detectSeams(moved)),[10,10,60,60]);
});
test("degenerate triangles and invalid indices rejected",()=>{
  assert.throws(()=>detectSeams([{id:"a",vertices:[[0,0,0],[1,0,0],[2,0,0]],triangles:[[0,1,2]]}]),/degenerate/);
  assert.throws(()=>detectSeams([{id:"a",vertices:[],triangles:[[0,1,2]]}]),/index/);
});
test("invalid options and duplicate IDs rejected",()=>{
  assert.throws(()=>detectSeams([], {maxGap:-1}),/nonnegative/);
  assert.throws(()=>detectSeams([], {unknown:1}),/unknown/);
  assert.throws(()=>detectSeams([base(),base()]),/unique/);
});
