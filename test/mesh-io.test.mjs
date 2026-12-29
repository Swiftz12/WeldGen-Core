import {test} from "node:test";
import assert from "node:assert/strict";
import {parseOBJ,inspectMesh} from "../src/mesh-io.mjs";
import {detectSeams} from "../src/index.mjs";
import {box} from "../examples/box.mjs";
function asOBJ(bodies){
  let offset=0;
  return bodies.map(b=>{
    const lines=["o "+b.id,...b.vertices.map(v=>"v "+v.join(" ")),...b.triangles.map(t=>"f "+t.map(i=>i+1+offset).join(" "))];
    offset+=b.vertices.length;
    return lines.join("\n");
  }).join("\n");
}
test("OBJ round-trip preserves four T-joint candidates",()=>{
  const models=[box("base",[0,0,-10],[100,80,0]),box("plate",[20,35,0],[80,45,40])];
  const bodies=parseOBJ(asOBJ(models));
  assert.deepEqual(bodies.map(b=>b.id),["base","plate"]);
  assert.deepEqual(detectSeams(bodies).map(s=>s.length).sort((a,b)=>a-b),[10,10,60,60]);
  assert.ok(inspectMesh(bodies).every(d=>d.boundaryEdges===0&&d.windingConflicts===0));
});
test("negative indices, vertex normal references and explicit units",()=>{
  const result=parseOBJ("o test\nv 0 0 0\nv 1 0 0\nv 0 1 0\nf -3//1 -2//1 -1//1",{units:"cm"});
  assert.deepEqual(result[0].vertices,[[0,0,0],[10,0,0],[0,10,0]]);
  assert.equal(inspectMesh(result)[0].boundaryEdges,3);
});
test("group splitting and repeated names",()=>{
  const result=parseOBJ("v 0 0 0\nv 1 0 0\nv 0 1 0\ng panel\nf 1 2 3\ng panel\nf 1 3 2",{split:"group"});
  assert.deepEqual(result.map(b=>b.id),["panel","panel#2"]);
});
test("invalid inputs rejected with useful messages",()=>{
  assert.throws(()=>parseOBJ("v 0 0 0\nf 1 2 3"),/line 2/);
  assert.throws(()=>parseOBJ("v 0 0 0\nf 1 1 1 1"),/triangulated/);
  assert.throws(()=>parseOBJ("v 0 0 0"),/no triangulated faces/);
  assert.throws(()=>parseOBJ("",{units:"feet"}),/units/);
});
test("diagnostics identify conflicting winding, duplicate points, degeneracy and nonmanifold edges",()=>{
  const mesh={id:"bad",vertices:[[0,0,0],[1,0,0],[0,1,0],[0,0,0],[0,-1,0]],triangles:[[0,1,2],[0,1,4],[0,3,2]]};
  const diag=inspectMesh([mesh])[0];
  assert.equal(diag.repeatedVertexPositions,1);
  assert.equal(diag.degenerateTriangles,1);
  assert.ok(diag.windingConflicts>0);
  mesh.triangles.push([1,0,2]);
  assert.ok(inspectMesh([mesh])[0].nonManifoldEdges>0);
});
