import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStudioServer} from '../src/studio/server.mjs';
test('loopback studio serves only public application and dependency assets',async t=>{
  const server=createStudioServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
  const base='http://127.0.0.1:'+server.address().port;
  for(const path of ['/','/demo.json','/src/studio/app.mjs','/src/studio/worker.js','/src/cad.mjs','/vendor/three/build/three.module.js','/vendor/occt/occt-import-js.js','/vendor/occt/occt-import-js.wasm']){
    const r=await fetch(base+path);assert.equal(r.status,200,path);await r.arrayBuffer();
  }
  for(const path of ['/package.json','/src/cli.mjs','/vendor/three/../occt-import-js/test/testfiles/simple-basic-cube/cube.stp','/.git/config'])assert.equal((await fetch(base+path)).status,404,path);
  assert.equal((await fetch(base+'/',{method:'POST'})).status,405);
});
