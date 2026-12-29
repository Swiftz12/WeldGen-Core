export const add = (a, b)=>[
        a[0] + b[0],
        a[1] + b[1],
        a[2] + b[2]
    ];
export const sub = (a, b)=>[
        a[0] - b[0],
        a[1] - b[1],
        a[2] - b[2]
    ];
export const mul = (a, s)=>[
        a[0] * s,
        a[1] * s,
        a[2] * s
    ];
export const dot = (a, b)=>a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b)=>[
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
    ];
export const len = (a)=>Math.hypot(a[0], a[1], a[2]);
export const dist = (a, b)=>len(sub(a, b));
export const norm = (a)=>{
    const l = len(a);
    return l > 1e-12 ? [
        a[0] / l,
        a[1] / l,
        a[2] / l
    ] : [
        0,
        0,
        0
    ];
};
export const lerp = (a, b, t)=>add(a, mul(sub(b, a), t));
export const angleDeg = (a, b)=>Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b))))) * 180 / Math.PI;
export const fmt = (a, d = 1)=>`(${a.map((x)=>x.toFixed(d)).join(', ')})`;
export function basis(n) {
    const a = Math.abs(n[0]) < 0.9 ? [
        1,
        0,
        0
    ] : [
        0,
        1,
        0
    ];
    const u = norm(cross(n, a));
    const v = cross(n, u);
    return [
        u,
        v
    ];
}
