import { sub, dot, dist, lerp, norm, add, angleDeg, len, mul, cross } from "./vec.mjs";
export function detectJoints(m, opts = {
    planeTol: 0.6,
    minLen: 15,
    step: 1,
    minAng: 45,
    maxAng: 135
}) {
    const planar = m.regions.filter((r)=>r.planar && r.area > 50);
    const raw = [];
    for (const { p, q, t1, t2 } of m.links){
        const body = m.triBody[t1];
        if (m.triBody[t2] !== body) continue;
        const n1 = m.triNormal[t1], n2 = m.triNormal[t2];
        if (angleDeg(n1, n2) < 45) continue;
        if (dist(p, q) < 1e-3) continue;
        for (const rb of planar){
            if (rb.body === body) continue;
            const bb = m.bodies[rb.body];
            if (!segmentBoxOverlap(p, q, bb.min, bb.max, 1)) continue;
            if (Math.abs(dot(rb.normal, p) - rb.d) > opts.planeTol || Math.abs(dot(rb.normal, q) - rb.d) > opts.planeTol) continue;
            const c1 = dot(n1, rb.normal), c2 = dot(n2, rb.normal);
            const [tSide, nSide] = c1 < c2 ? [
                t2,
                n2
            ] : [
                t1,
                n1
            ];
            const ang = 180 - angleDeg(nSide, rb.normal);
            if (ang < opts.minAng || ang > opts.maxAng) continue;
            const ranges = rb.tris.map((t)=>clipSegmentToTriangle(p, q, m.tris[t].map((v)=>m.verts[v]), m.triNormal[t], 0.3)).filter((r)=>r !== null).sort((a, b)=>a[0] - b[0]);
            const merged = [];
            for (const r of ranges){
                const last = merged[merged.length - 1];
                if (last && r[0] <= last[1] + 1e-9) last[1] = Math.max(last[1], r[1]);
                else merged.push([
                    ...r
                ]);
            }
            for (const [t0, t1] of merged){
                const a = lerp(p, q, t0), b = lerp(p, q, t1);
                if (dist(a, b) < 0.5) continue;
                raw.push({
                    bodyA: body,
                    bodyB: rb.body,
                    regionB: rb.id,
                    regionSide: m.triRegion[tSide],
                    p0: a,
                    p1: b,
                    length: dist(a, b),
                    nBase: rb.normal,
                    nSide,
                    angle: ang,
                    bisector: norm(add(rb.normal, nSide))
                });
            }
        }
    }
    return mergeCollinear(raw, opts.minLen);
}
export function segmentBoxOverlap(p, q, mn, mx, tol) {
    return p.every((x, i)=>Math.min(x, q[i]) <= mx[i] + tol && Math.max(x, q[i]) >= mn[i] - tol);
}
export function clipSegmentToTriangle(p, q, tri, n, tol = 0) {
    let lo = 0, hi = 1;
    for(let i = 0; i < 3; i++){
        const u = tri[i], v = tri[(i + 1) % 3], e = sub(v, u);
        const a = dot(cross(e, sub(p, u)), n) + tol * len(e), b = dot(cross(e, sub(q, u)), n) + tol * len(e);
        if (a < 0 && b < 0) return null;
        if (a < 0) lo = Math.max(lo, a / (a - b));
        if (b < 0) hi = Math.min(hi, a / (a - b));
        if (lo > hi) return null;
    }
    return [
        lo,
        hi
    ];
}
function mergeCollinear(segs, minLen) {
    const groups = new Map();
    for (const s of segs){
        const g = `${s.bodyA}|${s.bodyB}|${s.nBase.map((x)=>Math.round(x * 50)).join(",")}|${Math.round(dot(s.nBase, s.p0))}|${s.nSide.map((x)=>Math.round(x * 50)).join(",")}`;
        (groups.get(g) ?? groups.set(g, []).get(g)).push(s);
    }
    const out = [];
    for (const list of groups.values()){
        const used = new Array(list.length).fill(false);
        for(let i = 0; i < list.length; i++){
            if (used[i]) continue;
            used[i] = true;
            let cur = {
                ...list[i]
            };
            let grown = true;
            while(grown){
                grown = false;
                for(let j = 0; j < list.length; j++){
                    if (used[j]) continue;
                    const s = list[j];
                    const d = norm(sub(cur.p1, cur.p0)), e = norm(sub(s.p1, s.p0));
                    if (Math.abs(dot(d, e)) < 0.995) continue;
                    const off = (x)=>len(sub(sub(x, cur.p0), mul(d, dot(sub(x, cur.p0), d))));
                    if (off(s.p0) > 1.5 || off(s.p1) > 1.5) continue;
                    const ts = [
                        cur.p0,
                        cur.p1,
                        s.p0,
                        s.p1
                    ].map((x)=>dot(sub(x, cur.p0), d));
                    const [a0, a1] = [
                        Math.min(ts[0], ts[1]),
                        Math.max(ts[0], ts[1])
                    ];
                    const [b0, b1] = [
                        Math.min(ts[2], ts[3]),
                        Math.max(ts[2], ts[3])
                    ];
                    if (b0 > a1 + 1 || b1 < a0 - 1) continue;
                    const lo = Math.min(a0, b0), hi = Math.max(a1, b1);
                    cur = {
                        ...cur,
                        p0: add(cur.p0, mul(d, lo)),
                        p1: add(cur.p0, mul(d, hi))
                    };
                    cur.length = dist(cur.p0, cur.p1);
                    used[j] = true;
                    grown = true;
                }
            }
            if (cur.length >= minLen) out.push({
                ...cur,
                id: out.length
            });
        }
    }
    return out.map((j, i)=>({
            ...j,
            id: i
        }));
}
