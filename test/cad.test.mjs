import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {analyzeRawCad,analyzeCad,readCad} from '../src/cad.mjs';
import {nearestWeld,weldKey} from '../src/cad-engine/weld-selection.mjs';
import {box} from '../examples/box.mjs';

const rawOf=bodies=>{const positions=[],index=[],faceOf=[];let f=0;for(const b of bodies){const o=positions.length/3;positions.push(...b.vertices.flat());b.triangles.forEach((t,i)=>{index.push(...t.map(v=>v+o));faceOf.push(f+Math.floor(i/2));});f+=6;}return {positions,index,faceOf};};
test('ported CAD engine reconstructs two solids and finds support edges',()=>{
  const raw=rawOf([box('base',[0,0,0],[100,80,10]),box('web',[20,35,10],[80,45,50])]);
  const r=analyzeRawCad(raw,{minLength:5});assert.equal(r.bodies.length,2);assert.equal(r.units,'mm');
  assert.ok(r.candidates.some(s=>Math.abs(s.length-60)<1));assert.ok(r.candidates.every(s=>Number.isFinite(s.jointAngle)));
});
test('CAD input and tolerance validation',async()=>{
  assert.throws(()=>analyzeRawCad({positions:[0,0,0],index:[0,1,2],faceOf:[0]}),/Invalid/);
  assert.throws(()=>analyzeRawCad(rawOf([]),{minLength:-1}),/Invalid/);
  await assert.rejects(readCad({},new Uint8Array([0]),'fake.txt'),/Unsupported/);
  await assert.rejects(readCad({ReadStepFile:()=>({success:false})},new Uint8Array([0]),'fake.step'),/failed/);
});
test('actual OpenCascade WASM imports upstream generic STEP and IGES cubes',async()=>{
  const require=createRequire(import.meta.url);const fixtures=resolve(dirname(require.resolve('occt-import-js')),'../test/testfiles');
  const {default:createOCCT}=await import('occt-import-js');const occt=await createOCCT();
  for(const name of ['simple-basic-cube/cube.stp','cube-10x10mm/Cube 10x10.igs']){
    const r=await analyzeCad(occt,await readFile(resolve(fixtures,name)),name);
    assert.equal(r.bodies.length,1);assert.equal(r.candidates.length,0);assert.ok(r.regionCount>=6);
  }
});
test('ported visible-surface selection rejects hidden candidates and uses stable geometry keys',()=>{
  const j={id:1,p0:[0,0,0],p1:[20,0,0]},behind={id:2,p0:[0,0,-10],p1:[20,0,-10]};
  assert.equal(nearestWeld([behind,j],[10,0,0],30,[0,0,1]).id,1);assert.equal(nearestWeld([behind],[10,0,0],30,[0,0,1]),null);
  assert.equal(weldKey(j),weldKey({...j,p0:j.p1,p1:j.p0}));
});
test('IGES CLI stdout remains valid JSON when OCCT prints importer diagnostics',()=>{
  const require=createRequire(import.meta.url),fixture=resolve(dirname(require.resolve('occt-import-js')),'../test/testfiles/cube-10x10mm/Cube 10x10.igs');
  const out=spawnSync(process.execPath,[fileURLToPath(new URL('../src/cli.mjs',import.meta.url)),fixture],{encoding:'utf8'});
  assert.equal(out.status,0,out.stderr);assert.deepEqual(JSON.parse(out.stdout).candidates,[]);
});
