import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
const fixture=fileURLToPath(new URL("../examples/t-joint.json",import.meta.url));
test("CLI prints valid JSON with expected candidates",()=>{
  const result=spawnSync(process.execPath,[cli,fixture],{encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
  const output=JSON.parse(result.stdout);
  assert.equal(output.units,"mm"); assert.equal(output.candidates.length,4);
});
test("CLI reports missing input without success exit status",()=>{
  const result=spawnSync(process.execPath,[cli,fixture+".missing"],{encoding:"utf8"});
  assert.equal(result.status,1); assert.match(result.stderr,/weldgen-core:/);
});

test("CLI imports OBJ with explicit units and supports inspection without candidates",()=>{
  const obj=fileURLToPath(new URL("../examples/t-joint.obj",import.meta.url));
  const result=spawnSync(process.execPath,[cli,obj,"--units","mm"],{encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
  const output=JSON.parse(result.stdout);
  assert.equal(output.candidates.length,4); assert.equal(output.warnings.length,0);
  const inspected=spawnSync(process.execPath,[cli,obj,"--units","mm","--inspect"],{encoding:"utf8"});
  assert.equal(inspected.status,0,inspected.stderr);
  assert.equal(JSON.parse(inspected.stdout).diagnostics.length,2);
  assert.ok(!("candidates" in JSON.parse(inspected.stdout)));
  const missing=spawnSync(process.execPath,[cli,obj],{encoding:"utf8"});
  assert.equal(missing.status,1); assert.match(missing.stderr,/specify --units/);
});
