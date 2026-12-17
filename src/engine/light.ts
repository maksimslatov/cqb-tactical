import * as T from 'three';
import { scene, camera, V } from './core';
function shaft(r: number, end: number, len: number, alpha: number) {
    const geo = new T.CylinderGeometry(r, end, len, 28, 1, true);
    geo.translate(0, -len / 2, 0);
    const mat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
        uniforms: { opacity: { value: alpha } },
        vertexShader: `varying float density; void main(){
 vec3 p=(modelViewMatrix*vec4(position,1.)).xyz;
 density=pow(abs(dot(normalize(normalMatrix*normal),normalize(p))),.72)*uv.y*(1.-smoothstep(.87,1.,uv.y));
 gl_Position=projectionMatrix*vec4(p,1.);}`,
        fragmentShader: `varying float density;uniform float opacity;void main(){gl_FragColor=vec4(.78,.88,1.,density*opacity);}`
    });
    const m = new T.Mesh(geo, mat);
    scene.add(m);
    return m;
}
const shafts: T.Mesh[] = [], pools: T.PointLight[] = [];
const dust = new T.Group();
scene.add(dust);
for (const [x, y, z] of [[0, 5.98, 9], [-4.5, 2.17, 3], [4.5, 2.17, 3], [-4.5, 5.17, 3], [4.5, 5.17, 3]]) {
    const origin = new V(x, y, z), axis = new V(-.24, -1, .74).normalize();
    const beam = shaft(.63, 1.24, 3.55, .085);
    shafts.push(beam);
    beam.position.copy(origin);
    beam.quaternion.setFromUnitVectors(new V(0, -1, 0), axis);
    const pts = Array.from({ length: 155 }, () => origin.clone().addScaledVector(axis, Math.random() * 2.5).add(new V(Math.random() - .5, -Math.random() * .44, Math.random() - .5)));
    dust.add(new T.Points(new T.BufferGeometry().setFromPoints(pts), new T.PointsMaterial({ color: 0xe1e6d9, transparent: true, opacity: .46, size: .009, depthWrite: false })));
}
const lamp = new T.SpotLight(0xfff6de, 68, 18, .29, .66, 1.7), cone = shaft(.022, 2.3, 8, .065);
lamp.castShadow = true;
lamp.shadow.mapSize.set(1024, 1024);
lamp.shadow.bias = -.00025;
lamp.shadow.normalBias = .012;
scene.add(lamp, lamp.target);
lamp.visible = cone.visible = false;
export function toggle() { lamp.visible = cone.visible = !lamp.visible; }
let level = 1, nextCheck = 0;
const facing = new V(), relative = new V();
export function lightLevel(q: number) {
    level = q;
    nextCheck = 0;
    lamp.castShadow = q > 0;
    lamp.shadow.map?.dispose();
    lamp.shadow.map = null;
    lamp.shadow.mapSize.setScalar(q < 2 ? 512 : 1024);
    dust.visible = q > 0;
    for (const pool of pools)
        pool.visible = q > 0;
    for (const shaft of shafts)
        shaft.visible = q > 0;
}
let time = 0;
export function light(dt: number, anchor: T.Vector3, tuck: number, limit: number) {
    time += dt;
    cone.visible = level > 0 && lamp.visible;
    if (level && time >= nextCheck) {
        nextCheck = time + .17;
        camera.getWorldDirection(facing);
        shafts.forEach((shaft, i) => {
            relative.copy(shaft.position).sub(camera.position);
            const near = relative.lengthSq() < (level === 1 ? 144 : 625);
            const visible = near && (relative.dot(facing) > -2 || relative.lengthSq() < 18);
            shaft.visible = dust.children[i].visible = visible;
            pools[i].visible = near;
        });
    }
    if (level && dust.children.some(m => m.visible))
        dust.position.set(.09 * Math.sin(time * .5), .11 * Math.sin(time * .36), .05 * Math.cos(time));
    if (!lamp.visible)
        return;
    const d = new V(0, tuck * .95, -1).normalize().applyQuaternion(camera.quaternion);
    lamp.position.copy(anchor);
    lamp.target.position.copy(anchor).add(d);
    cone.position.copy(anchor);
    cone.quaternion.setFromUnitVectors(new V(0, -1, 0), d);
    cone.scale.setScalar(Math.min(1, limit / 8));
}
// Cloud layers projected onto a distant hemisphere.
const sky = new T.Mesh(new T.SphereGeometry(155, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    vertexShader: `varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 direction;
 float hash(vec2 a){return fract(sin(dot(a,vec2(37.3,73.1)))*37179.8);}
 float cloud(vec2 p){
 vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
 return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
 }
 void main(){
 vec3 d=normalize(direction);vec2 p=d.xz*3./max(.08,d.y+.12);
 float cover=.52*cloud(p)+.28*cloud(2.4*p)+.14*cloud(5.2*p)+.06*cloud(p*15.);
 vec3 sky=mix(vec3(.12,.16,.19),vec3(.66,.70,.71),cover);
 gl_FragColor=vec4(mix(vec3(.25,.305,.334),sky,smoothstep(.0,.3,d.y)),1.);
 }`
}));
sky.renderOrder = -1;
scene.add(sky);
for (const [x, y, z] of [[0, 5.4, 9], [4.5, 2, 3.45], [-4.5, 2, 3.45], [-4.5, 5, 3.45], [4.5, 5, 3.45]]) {
    const light = new T.PointLight(0xddeeff, 2.2, 4.8);
    light.position.set(x, y, z);
    pools.push(light);
    scene.add(light);
}
const places = [
    [[0, 5.98, 9], [-4.5, 2.17, 3], [4.5, 2.17, 3], [-4.5, 5.17, 3], [4.5, 5.17, 3]],
    [[0, 6.8, 0], [-5, 6.8, -1], [5, 6.8, -1], [-10, 6.8, 0], [10, 6.8, 0]],
    [[0, 3.2, 0], [-18, 6, -17], [18, 6, -17], [-18, 6, 17], [18, 6, 17]]
];
export function relight(arena: number) {
    places[arena].forEach(([x, y, z], i) => {
        shafts[i].position.set(x, y, z);
        pools[i].position.set(x, y - .6, z);
        const [ox, oy, oz] = places[0][i];
        dust.children[i].position.set(x - ox, y - oy, z - oz);
    });
}
