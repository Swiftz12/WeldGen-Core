export function occtToRaw(result) {
    const positions = [], index = [], faceOf = [];
    let faceBase = 0;
    for (const m of result.meshes){
        const base = positions.length / 3;
        const p = m.attributes.position.array;
        for(let i = 0; i < p.length; i++)positions.push(p[i]);
        const ix = m.index.array;
        const triFace = new Array(ix.length / 3).fill(-1);
        (m.brep_faces ?? []).forEach((f, k)=>{
            for(let t = f.first; t <= f.last; t++)triFace[t] = faceBase + k;
        });
        faceBase += (m.brep_faces ?? []).length;
        for(let t = 0; t < ix.length / 3; t++){
            index.push(base + ix[3 * t], base + ix[3 * t + 1], base + ix[3 * t + 2]);
            faceOf.push(triFace[t]);
        }
    }
    return {
        positions,
        index,
        faceOf
    };
}
export async function readCad(occt, bytes, name) {
    const lower = name.toLowerCase();
    const params = null; // OCCT defaults to millimetres for STEP/IGES.
    if (!(bytes instanceof Uint8Array) || bytes.length === 0) throw new TypeError("CAD file is empty");
    const read = /\.(step|stp)$/.test(lower) ? "ReadStepFile" : /\.(iges|igs)$/.test(lower) ? "ReadIgesFile" : null;
    if (!read) throw new Error("Unsupported CAD format; use STEP or IGES");
    const r = occt[read](bytes, params);
    if (!r?.success || !r.meshes?.length) throw new Error("CAD import failed: " + name);
    return occtToRaw(r);
}
