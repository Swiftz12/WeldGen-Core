import { sub, dot, dist, lerp } from "./vec.mjs";
export function nearestWeld(joints, point, maxDist, normal, maxDepth = 2) {
    let best = null, minimum = maxDist;
    for (const j of joints){
        const d = sub(j.p1, j.p0), d2 = dot(d, d);
        if (!(d2 > 0)) continue;
        const t = Math.max(0, Math.min(1, dot(sub(point, j.p0), d) / d2));
        const closest = lerp(j.p0, j.p1, t), gap = dist(closest, point);
        if (normal && Math.abs(dot(normal, sub(closest, point))) > maxDepth) continue;
        if (gap < minimum) {
            best = j;
            minimum = gap;
        }
    }
    return best;
}
export function weldKey(j) {
    const end = (p)=>p.map((x)=>Math.round(x * 10)).join(',');
    return [
        end(j.p0),
        end(j.p1)
    ].sort().join('|') + (j.bisector ? '|' + j.bisector.map((x)=>Math.round(x * 100)).join(',') : '');
}
