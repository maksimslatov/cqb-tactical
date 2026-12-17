import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
export const scene = new T.Scene(), camera = new T.PerspectiveCamera(80, 1, .015, 240);
export const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
document.body.append(renderer.domElement);
export const sun = new T.DirectionalLight(0xe1eafa, 1.68);
sun.position.set(11, 32, -14);
sun.target.position.set(0, 0, 8);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, far: 90 });
sun.shadow.normalBias = .014;
sun.shadow.bias = -.00012;
sun.shadow.radius = 1.15;
sun.shadow.camera.updateProjectionMatrix();
const fill = new T.DirectionalLight(0xacc9e3, .36);
fill.position.set(-12, 9, 14);
scene.add(fill, new T.AmbientLight(0xffe1bd, .19));
// Broad cool skylight and bright roof strips for rough metal reflections.
const data = new Uint8Array(256 * 128 * 4);
for (let y = 0; y < 128; y++)
    for (let x = 0; x < 256; x++) {
        const strip = y > 71 && y < 92 && x % 64 < 11;
        const sky = y < 64 ? 38 : 86 + 52 * (y - 64) / 64;
        data.set(strip ? [250, 252, 255, 255] : [sky * .86, sky * .94, sky, 255], 4 * (y * 256 + x));
    }
const reflection = new T.DataTexture(data, 256, 128);
reflection.mapping = T.EquirectangularReflectionMapping;
reflection.colorSpace = T.SRGBColorSpace;
reflection.needsUpdate = true;
scene.environment = reflection;
scene.environmentIntensity = .64;
renderer.shadowMap.type = T.PCFSoftShadowMap;
scene.add(sun, sun.target, new T.HemisphereLight(0xcbd8e2, 0x97836e, .82));
scene.background = new T.Color(0x929fa6);
scene.fog = new T.FogExp2(0x89969c, .021);
export let world: R.World;
export async function init() { await R.init(); world = new R.World({ x: 0, y: -16, z: 0 }); }
export function replaceWorld() {
    world.free();
    world = new R.World({ x: 0, y: -16, z: 0 });
    renderer.renderLists.dispose();
}
export const V = T.Vector3;
const cube = new T.BoxGeometry(), mats = new Map<number, T.MeshStandardMaterial>();
export function box(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    if (!mats.has(color))
        mats.set(color, new T.MeshStandardMaterial({ color, roughness: .68, metalness: color < 0x555555 ? .32 : .04 }));
    const m = new T.Mesh(cube, mats.get(color));
    m.userData.sharedBox = true;
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    parent.add(m);
    m.castShadow = m.receiveShadow = true;
    return m;
}
export const damp = (a: number, b: number, k: number, t: number) => T.MathUtils.damp(a, b, k, t);
