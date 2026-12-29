#!/usr/bin/env node
import {readFile} from "node:fs/promises";
import {extname} from "node:path";
import {detectSeams} from "./index.mjs";
import {parseOBJ,inspectMesh} from "./mesh-io.mjs";
import {analyzeCad} from "./cad.mjs";
const args=process.argv.slice(2);
if(args.includes("--help")||args.length===0){
  console.log("Usage: weldgen-core <mesh.json|mesh.obj|part.step|part.iges> [--units mm|cm|m|in] [--split object|group] [--inspect]\nOBJ must have triangulated faces and separate object (or group) records. JSON and CAD output use mm.");
} else {
  try {
    let path,units,split,inspectOnly=false;
    for(let i=0;i<args.length;i++){
      const arg=args[i];
      if(arg==="--inspect")inspectOnly=true;
      else if(arg==="--units"||arg==="--split"){
        if(i+1>=args.length||args[i+1].startsWith("--"))throw new Error("missing value for "+arg);
        if(arg==="--units")units=args[++i];else split=args[++i];
      }else if(arg.startsWith("-")||path)throw new Error("unexpected argument: "+arg);
      else path=arg;
    }
    if(!path)throw new Error("expected a mesh path");
    const extension=extname(path).toLowerCase();
    if([".stp",".step",".igs",".iges"].includes(extension)){
      if(units||split)throw new Error("OBJ-only options used with CAD");
      const {default:createOCCT}=await import("occt-import-js");
      // OCCT logs IGES diagnostics to stdout by default; keep CLI JSON parseable.
      const result=await analyzeCad(await createOCCT({print:message=>console.error(message)}),await readFile(path),path);
      const {bodies,candidates,...meta}=result;
      console.log(JSON.stringify({...meta,diagnostics:inspectMesh(bodies),warnings:["Review CAD-derived candidates before use."],...(inspectOnly?{}:{candidates})},null,2));
    }else{
    const text=await readFile(path,"utf8");
    let bodies,options;
    if(extension===".obj"){
      if(!units)throw new Error("OBJ has no standard units; specify --units mm|cm|m|in");
      bodies=parseOBJ(text,{units,split:split||"object"});
    }else if(extension===".json"){
      if(units||split)throw new Error("OBJ-only options used with JSON");
      ({bodies,options}=JSON.parse(text));
    }else throw new Error("unsupported file extension; use .json, .obj, .step or .iges");
    const diagnostics=inspectMesh(bodies);
    const warnings=diagnostics.filter(d=>d.boundaryEdges||d.nonManifoldEdges||d.windingConflicts||d.repeatedVertexPositions||d.degenerateTriangles)
      .map(d=>"Topology requires review: "+d.bodyId);
    console.log(JSON.stringify({units:"mm",diagnostics,warnings,...(inspectOnly?{}:{candidates:detectSeams(bodies,options)})},null,2));
    }
  } catch(e){console.error("weldgen-core: "+e.message);process.exitCode=1;}
}
