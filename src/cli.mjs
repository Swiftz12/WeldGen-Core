#!/usr/bin/env node
import {readFile} from "node:fs/promises";
import {detectSeams} from "./index.mjs";
const args=process.argv.slice(2);
if(args.includes("--help")||args.length===0){
  console.log("Usage: weldgen-core <mesh.json>\nInput: { bodies: [...], options?: {...} }. Output: geometric candidates as JSON.");
} else {
  try {
    if(args.length!==1)throw new Error("expected one mesh JSON path");
    const input=JSON.parse(await readFile(args[0],"utf8"));
    console.log(JSON.stringify({units:"mm",candidates:detectSeams(input.bodies,input.options)},null,2));
  } catch(e){console.error("weldgen-core: "+e.message);process.exitCode=1;}
}
