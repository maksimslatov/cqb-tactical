import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
export const scene = new T.Scene(), camera = new T.PerspectiveCamera(80, 1, .015, 240);
export const renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
export const sun = new T.DirectionalLight(0xe1eafa, 1.42);
sun.position.set(11, 32, -14);
sun.target.position.set(0, 0, 8);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, far: 90 });
sun.shadow.normalBias = .025;
renderer.shadowMap.type = T.PCFSoftShadowMap;
scene.add(sun, sun.target, new T.HemisphereLight(0xcbd8e2, 0x746958, .57));
scene.background = new T.Color(0x929fa6);
scene.fog = new T.FogExp2(0x89969c, .021);
export let world: R.World;
export async function init() { await R.init(); world = new R.World({ x: 0, y: -16, z: 0 }); }
export const V = T.Vector3;
const cube = new T.BoxGeometry(), mats = new Map<number, T.MeshStandardMaterial>();
export function box(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    if (!mats.has(color))
        mats.set(color, new T.MeshStandardMaterial({ color, roughness: .68, metalness: color < 0x555555 ? .32 : .04 }));
    const m = new T.Mesh(cube, mats.get(color));
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    parent.add(m);
    m.castShadow = m.receiveShadow = true;
    return m;
}
export const damp = (a: number, b: number, k: number, t: number) => T.MathUtils.damp(a, b, k, t);
