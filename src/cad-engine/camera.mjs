export function configureCamera(controls, canvas) {
    controls.mouseButtons.LEFT = 0;
    controls.mouseButtons.MIDDLE = 2;
    controls.mouseButtons.RIGHT = 2;
    controls.touches.ONE = 0;
    controls.touches.TWO = 2;
    controls.enableRotate = controls.enablePan = controls.enableZoom = true;
    controls.enableDamping = false;
    controls.screenSpacePanning = true;
    controls.zoomToCursor = true;
    controls.rotateSpeed = 0.85;
    controls.panSpeed = 2.2;
    controls.zoomSpeed = 1.2;
    controls.minDistance = 5;
    controls.maxDistance = 100000;
    canvas.style.touchAction = "none";
}
import { Raycaster, Vector2, Object3D } from "three";
export function installOrbitFocus(controls, canvas, targets, enabled = ()=>true) {
    const ray = new Raycaster(), ndc = new Vector2();
    const active = new Set();
    let down = null;
    canvas.addEventListener("pointerdown", (e)=>{
        active.add(e.pointerId);
        down = active.size === 1 && e.button === 0 && !e.shiftKey && !e.ctrlKey && !e.metaKey ? {
            x: e.clientX,
            y: e.clientY,
            id: e.pointerId
        } : null;
    });
    canvas.addEventListener("pointercancel", (e)=>{
        active.delete(e.pointerId);
        down = null;
    });
    canvas.addEventListener("lostpointercapture", (e)=>{
        active.delete(e.pointerId);
        if (down?.id === e.pointerId) down = null;
    });
    canvas.addEventListener("pointerup", (e)=>{
        active.delete(e.pointerId);
        const click = down;
        down = null;
        if (!click || click.id !== e.pointerId || active.size || !enabled() || e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey || Math.hypot(e.clientX - click.x, e.clientY - click.y) > 5) return;
        const r = canvas.getBoundingClientRect();
        if (!r.width || !r.height) return;
        ndc.set(2 * (e.clientX - r.left) / r.width - 1, 1 - 2 * (e.clientY - r.top) / r.height);
        controls.object.updateMatrixWorld();
        const objects = targets().filter((o)=>!!o && o.visible);
        objects.forEach((o)=>o.updateWorldMatrix(true, true));
        ray.setFromCamera(ndc, controls.object);
        const visible = (o)=>{
            for(let p = o; p; p = p.parent)if (!p.visible) return false;
            return true;
        };
        const hit = ray.intersectObjects(objects, true).find((h)=>h.object.type === "Mesh" && visible(h.object));
        if (hit && controls.object.position.distanceTo(hit.point) > controls.minDistance) {
            controls.target.copy(hit.point);
            controls.update();
        }
    });
}
