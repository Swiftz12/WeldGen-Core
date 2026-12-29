import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname,extname,sep} from 'node:path';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url), root=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const threeRoot=resolve(dirname(require.resolve('three')),'..');
const occtRoot=dirname(require.resolve('occt-import-js'));
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.wasm':'application/wasm'};
function below(base,tail){const p=resolve(base,tail);return p.startsWith(base+sep)?p:null;}
function route(path){
  if(path==='/')return resolve(root,'src/studio/index.html');
  if(path==='/demo.json')return resolve(root,'examples/t-joint.json');
  if(/^\/src\/(studio\/(app\.mjs|worker\.js|style\.css)|cad-engine\/[a-z-]+\.mjs|cad\.mjs|index\.mjs|mesh-io\.mjs)$/.test(path))return below(root,path.slice(1));
  if(path.startsWith('/vendor/three/')&&path.endsWith('.js'))return below(threeRoot,path.slice('/vendor/three/'.length));
  if(/^\/vendor\/occt\/occt-import-js\.(js|wasm)$/.test(path))return below(occtRoot,path.split('/').at(-1));
  return null;
}
export function createStudioServer(){return createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self'; worker-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  if(req.method!=='GET'){res.writeHead(405);res.end('Method not allowed');return;}
  try{const p=route(new URL(req.url,'http://localhost').pathname);if(!p)throw new Error('not found');const buf=await readFile(p);res.writeHead(200,{'Content-Type':types[extname(p)]||'application/octet-stream'});res.end(buf);}catch{res.writeHead(404);res.end('Not found');}
});}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const port=Number(process.env.PORT||4173);
  createStudioServer().listen(port,'127.0.0.1',()=>console.log(`WeldGen Studio: http://127.0.0.1:${port}`));
}
