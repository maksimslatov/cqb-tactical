import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { scene, camera, renderer } from './core';
import { overlay, view } from '../weapons/model';
const composer = new EffectComposer(renderer), weapon = new RenderPass(overlay, view);
weapon.clear = false;
weapon.clearDepth = true;
const film = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 }, motion: { value: new T.Vector2() } },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float time;uniform vec2 motion;varying vec2 v;
 void main(){
 vec2 p=v*2.-1.;float r=dot(p,p);
 vec2 u=.5+.5*p*(.94+.03*r);
 vec3 c=texture2D(tDiffuse,u).rgb*.6+.2*(texture2D(tDiffuse,u-motion).rgb+texture2D(tDiffuse,u+motion).rgb);
 float l=dot(c,vec3(.2126,.7152,.0722));
 c=mix(c,vec3(l),.19);
 c*=mix(vec3(.80,.94,1.09),vec3(1.07,1.,.91),smoothstep(.04,.85,l));
 c=pow(max(c,vec3(0.)),vec3(1.09))*1.13;
 c=c/(1.+.37*c);
 float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+time)*43758.5453)-.5;
 gl_FragColor=vec4(c*(1.-.33*smoothstep(.25,1.8,r))+grain*(.004+.022*sqrt(l)),1.);
 }`
});
for (const pass of [new RenderPass(scene, camera), weapon, film, new OutputPass()])
    composer.addPass(pass);
let bypass = false;
export function resizeFilm(low: boolean) {
    bypass = low;
    composer.setPixelRatio(low ? 1 : renderer.getPixelRatio());
    composer.setSize(low ? 1 : innerWidth, low ? 1 : innerHeight);
}
const fx = document.getElementById('fx') as HTMLInputElement;
const prev = new T.Quaternion(), delta = new T.Quaternion();
export function render(active: boolean, dt: number) {
    if (bypass) {
        renderer.setRenderTarget(null);
        renderer.clear();
        renderer.render(scene, camera);
        if (active) {
            renderer.clearDepth();
            renderer.render(overlay, view);
        }
        return;
    }
    weapon.enabled = active;
    film.enabled = fx.checked;
    const q = delta.copy(prev).invert().multiply(camera.quaternion);
    film.uniforms.motion.value.set(q.y, -q.x).multiplyScalar(.09).clampLength(0, .004);
    prev.copy(camera.quaternion);
    film.uniforms.time.value += dt * 33;
    composer.render(dt);
}
