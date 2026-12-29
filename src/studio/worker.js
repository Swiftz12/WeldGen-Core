let occt;
self.onmessage=async({data})=>{
  try{
    const {name,bytes,units}=data;
    const {detectSeams}=await import('/src/index.mjs');
    const {parseOBJ}=await import('/src/mesh-io.mjs');
    let result;
    if(/\.(step|stp|iges|igs)$/i.test(name)){
      if(!occt){importScripts('/vendor/occt/occt-import-js.js');occt=await self.occtimportjs({locateFile:name=>'/vendor/occt/'+name});}
      const {analyzeCad}=await import('/src/cad.mjs');
      result=await analyzeCad(occt,new Uint8Array(bytes),name);
    }else{
      const text=new TextDecoder().decode(bytes);
      const {bodies,options}=name.toLowerCase().endsWith('.obj')?{bodies:parseOBJ(text,{units})}:JSON.parse(text);
      result={units:'mm',source:'mesh',bodies,candidates:detectSeams(bodies,options)};
    }
    self.postMessage({result});
  }catch(error){self.postMessage({error:error.message||String(error)});}
};
