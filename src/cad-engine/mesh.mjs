import { sub, cross, norm, dot, len, angleDeg, add, mul } from "./vec.mjs";
const key = (a, b)=>a < b ? `${a}|${b}` : `${b}|${a}`;
export function buildModel(raw, weldTol = 0.01, planarTolDeg = 0.5) {
    const verts = [];
    const grid = new Map();
    const remap = [];
    const q = (x)=>Math.round(x / weldTol);
    for(let i = 0; i < raw.positions.length / 3; i++){
        const p = [
            raw.positions[3 * i],
            raw.positions[3 * i + 1],
            raw.positions[3 * i + 2]
        ];
        const gx = q(p[0]), gy = q(p[1]), gz = q(p[2]);
        let found = -1;
        for(let dx = -1; dx <= 1 && found < 0; dx++)for(let dy = -1; dy <= 1 && found < 0; dy++)for(let dz = -1; dz <= 1 && found < 0; dz++){
            const c = grid.get(`${gx + dx},${gy + dy},${gz + dz}`);
            if (c) {
                for (const j of c)if (len(sub(verts[j], p)) <= weldTol) {
                    found = j;
                    break;
                }
            }
        }
        if (found < 0) {
            found = verts.length;
            verts.push(p);
            const k = `${gx},${gy},${gz}`;
            (grid.get(k) ?? grid.set(k, []).get(k)).push(found);
        }
        remap.push(found);
    }
    const tris = [];
    const triNormal = [];
    const triArea = [];
    const triFace = [];
    for(let t = 0; t < raw.index.length / 3; t++){
        const a = remap[raw.index[3 * t]], b = remap[raw.index[3 * t + 1]], c = remap[raw.index[3 * t + 2]];
        if (a === b || b === c || a === c) continue;
        const n = cross(sub(verts[b], verts[a]), sub(verts[c], verts[a]));
        const ar = len(n) / 2;
        if (ar < 1e-6) continue;
        tris.push([
            a,
            b,
            c
        ]);
        triNormal.push(norm(n));
        triArea.push(ar);
        triFace.push(raw.faceOf[t] ?? -1);
    }
    const edges = new Map();
    tris.forEach(([a, b, c], t)=>{
        for (const [i, j] of [
            [
                a,
                b
            ],
            [
                b,
                c
            ],
            [
                c,
                a
            ]
        ]){
            const k = key(i, j);
            (edges.get(k) ?? edges.set(k, []).get(k)).push(t);
        }
    });
    const links = [];
    const open = [];
    for (const [k, ts] of edges){
        const [a, b] = k.split("|").map(Number);
        if (ts.length === 2) links.push({
            p: verts[a],
            q: verts[b],
            t1: ts[0],
            t2: ts[1]
        });
        else if (ts.length === 1) open.push({
            a,
            b,
            t: ts[0]
        });
    }
    const cell = 25, cells = new Map();
    open.forEach((e, i)=>{
        const A = verts[e.a], B = verts[e.b], L = len(sub(B, A)), n = Math.max(1, Math.ceil(L / cell));
        const seen = new Set();
        for(let s2 = 0; s2 <= n; s2++){
            const P = add(A, mul(sub(B, A), s2 / n));
            const ck = P.map((x)=>Math.floor(x / cell)).join(",");
            if (seen.has(ck)) continue;
            seen.add(ck);
            (cells.get(ck) ?? cells.set(ck, []).get(ck)).push(i);
        }
    });
    const done = new Set();
    for (const list of cells.values())for(let x = 0; x < list.length; x++)for(let y = x + 1; y < list.length; y++){
        const i = list[x], j = list[y], pk = i < j ? `${i}|${j}` : `${j}|${i}`;
        if (done.has(pk)) continue;
        done.add(pk);
        const e = open[i], f = open[j];
        if (e.t === f.t) continue;
        const A = verts[e.a], B = verts[e.b], d = norm(sub(B, A)), L = len(sub(B, A));
        const C = verts[f.a], D = verts[f.b];
        const off = (P)=>len(sub(sub(P, A), mul(d, dot(sub(P, A), d))));
        if (off(C) > 0.05 || off(D) > 0.05) continue;
        const tc = dot(sub(C, A), d), td = dot(sub(D, A), d);
        const lo = Math.max(0, Math.min(tc, td)), hi = Math.min(L, Math.max(tc, td));
        if (hi - lo < 0.1) continue;
        links.push({
            p: add(A, mul(d, lo)),
            q: add(A, mul(d, hi)),
            t1: e.t,
            t2: f.t
        });
    }
    const nbr = tris.map(()=>[]);
    for (const l of links){
        nbr[l.t1].push(l.t2);
        nbr[l.t2].push(l.t1);
    }
    const triBody = new Array(tris.length).fill(-1);
    const bodies = [];
    for(let s = 0; s < tris.length; s++){
        if (triBody[s] >= 0) continue;
        const id = bodies.length, list = [], stack = [
            s
        ];
        triBody[s] = id;
        while(stack.length){
            const t = stack.pop();
            list.push(t);
            for (const u of nbr[t])if (triBody[u] < 0) {
                triBody[u] = id;
                stack.push(u);
            }
        }
        const min = [
            Infinity,
            Infinity,
            Infinity
        ], max = [
            -Infinity,
            -Infinity,
            -Infinity
        ];
        for (const t of list)for (const v of tris[t])for(let k = 0; k < 3; k++){
            min[k] = Math.min(min[k], verts[v][k]);
            max[k] = Math.max(max[k], verts[v][k]);
        }
        bodies.push({
            id,
            tris: list,
            min,
            max
        });
    }
    const triRegion = new Array(tris.length).fill(-1);
    const regions = [];
    const cosTol = Math.cos(planarTolDeg * Math.PI / 180);
    for(let s = 0; s < tris.length; s++){
        if (triRegion[s] >= 0) continue;
        const id = regions.length, list = [
            s
        ], stack = [
            s
        ];
        triRegion[s] = id;
        const n0 = triNormal[s], d0 = dot(n0, verts[tris[s][0]]);
        while(stack.length){
            const t = stack.pop();
            for (const u of nbr[t]){
                if (triRegion[u] >= 0 || triBody[u] !== triBody[s]) continue;
                const coplanar = dot(triNormal[u], n0) >= cosTol && tris[u].every((v)=>Math.abs(dot(n0, verts[v]) - d0) < 0.05);
                const sameCurved = triFace[u] >= 0 && triFace[u] === triFace[s] && dot(triNormal[u], triNormal[t]) > 0.9;
                if (coplanar || sameCurved) {
                    triRegion[u] = id;
                    list.push(u);
                    stack.push(u);
                }
            }
        }
        let nsum = [
            0,
            0,
            0
        ], area = 0;
        for (const t of list){
            nsum = add(nsum, mul(triNormal[t], triArea[t]));
            area += triArea[t];
        }
        const nAvg = norm(nsum);
        const planar = list.every((t)=>dot(triNormal[t], nAvg) >= cosTol);
        let d = 0;
        if (planar) {
            for (const t of list)d += dot(nAvg, verts[tris[t][0]]) * triArea[t];
            d /= area;
        }
        regions.push({
            id,
            body: triBody[s],
            tris: list,
            planar,
            normal: nAvg,
            d,
            area
        });
    }
    const faceSizes = new Map();
    for (const f of triFace)faceSizes.set(f, (faceSizes.get(f) ?? 0) + 1);
    const single = [
        ...faceSizes.entries()
    ].filter(([f, n])=>f < 0 || n <= 2).length;
    const source = single / Math.max(1, faceSizes.size) > 0.8 ? "malha" : "cad";
    return {
        source,
        verts,
        tris,
        triNormal,
        triArea,
        triBody,
        triRegion,
        bodies,
        regions,
        edges,
        links
    };
}
export function edgeAngle(m, k) {
    const ts = m.edges.get(k);
    if (ts.length !== 2) return null;
    return angleDeg(m.triNormal[ts[0]], m.triNormal[ts[1]]);
}
export function pointInTri(m, t, p, tol = 0.2) {
    const [a, b, c] = m.tris[t].map((i)=>m.verts[i]);
    const n = m.triNormal[t];
    const inside = (u, v)=>{
        const e = sub(v, u), w = sub(p, u);
        const s = dot(cross(e, w), n);
        return s >= -tol * len(e);
    };
    return inside(a, b) && inside(b, c) && inside(c, a);
}
