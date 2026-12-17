import * as T from 'three';
type Surface = 'wall' | 'ground' | 'rust' | 'timber' | 'glass';
const cache = new Map<Surface, T.MeshStandardMaterial>();
let size = 512;
function releaseMaps(m: T.MeshStandardMaterial) {
    m.map?.dispose();
    m.bumpMap?.dispose();
    m.roughnessMap?.dispose();
}
export function disposeSurfaces() {
    for (const m of cache.values()) {
        releaseMaps(m);
        m.dispose();
    }
    cache.clear();
}
export function textureSize(n: number) {
    if (n === size)
        return;
    size = n;
    for (const [kind, old] of [...cache]) {
        cache.delete(kind);
        const fresh = surface(kind);
        releaseMaps(old);
        old.copy(fresh);
        old.needsUpdate = true;
        fresh.dispose();
        cache.set(kind, old);
    }
}
let seed = 7729;
const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
function field() {
    const a = new Float32Array(size * size);
    for (let n = 4; n <= size / 2; n *= 2) {
        const grid = Float32Array.from({ length: n * n }, () => random() - .5);
        const gain = 1 / Math.pow(n / 4, .43);
        for (let y = 0; y < size; y++) {
            const v = y * n / size, j = v | 0, b = v - j, k = j * n, l = ((j + 1) % n) * n;
            for (let x = 0; x < size; x++) {
                const u = x * n / size, i = u | 0, r = (i + 1) % n, t = u - i;
                a[y * size + x] += gain * ((grid[k + i] * (1 - t) + grid[k + r] * t) * (1 - b) + (grid[l + i] * (1 - t) + grid[l + r] * t) * b);
            }
        }
    }
    return a;
}
const palettes = {
    wall: [[164, 160, 146], [82, 82, 72]], ground: [[101, 101, 94], [48, 57, 40]],
    rust: [[65, 77, 78], [142, 71, 39]], timber: [[154, 121, 83], [69, 52, 36]], glass: [[162, 183, 181], [74, 84, 79]]
};
export function surface(kind: Surface) {
    const cached = cache.get(kind);
    if (cached)
        return cached;
    const maps = Array.from({ length: 3 }, () => new OffscreenCanvas(size, size).getContext('2d')!);
    const imgs = maps.map(c => c.createImageData(size, size));
    const [base, stain] = palettes[kind], a = field(), b = field();
    for (let i = 0; i < a.length; i++) {
        const x = i % size, y = Math.floor(i / size), grain = random() - .5;
        const wood = kind === 'timber', joint = kind === 'ground' && (x % (size / 2) < 3 || y % (size / 2) < 3);
        const stripe = wood ? Math.sin(y * .36 + a[i] * 11) * .23 : 0;
        const f = a[i] + grain * .11 + stripe;
        const peel = Math.min(1, Math.max(0, (f - .18) * 17));
        const pits = grain < -.47 ? 24 : 0;
        const val = b[i] * 45 + grain * 31 + stripe * 74 - pits - (joint ? 40 : 0);
        const depth = 145 + val * 1.23 - peel * 53 - (joint ? 47 : 0);
        for (let c = 0; c < 3; c++) {
            imgs[0].data[i * 4 + c] = base[c] + (stain[c] - base[c]) * peel + val;
            imgs[1].data[i * 4 + c] = depth;
            imgs[2].data[i * 4 + c] = (kind === 'glass' ? 50 : kind === 'rust' ? 94 : 178) + peel * 66 + val * 1.24;
        }
        for (const img of imgs)
            img.data[i * 4 + 3] = 255;
    }
    maps.forEach((c, i) => c.putImageData(imgs[i], 0, 0));
    for (let i = 0; i < 130; i++) {
        const x = random() * size, y = random() * size;
        for (const c of maps) {
            c.fillStyle = '#1b160e22';
            c.fillRect(x, y, 1 + i % 4, kind === 'timber' ? 2 : 10 + i);
        }
    }
    for (let i = 0; i < 17; i++) {
        let x = random() * size, y = random() * size;
        for (const c of maps)
            c.beginPath(), c.moveTo(x, y);
        for (let j = 0; j < 22; j++) {
            x += random() * 13 - 5;
            y += random() * 7;
            for (const c of maps)
                c.lineTo(x, y);
        }
        for (const c of maps) {
            c.strokeStyle = kind === 'glass' ? '#ffffff99' : '#110e0980';
            c.stroke();
        }
    }
    const [map, bumpMap, roughnessMap] = maps.map(c => {
        const t = new T.CanvasTexture(c.canvas);
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.anisotropy = size >= 1024 ? 4 : 1;
        return t;
    });
    map.colorSpace = T.SRGBColorSpace;
    const glass = kind === 'glass';
    const mat = new T.MeshStandardMaterial({ emissive: kind === "glass" ? 0x14202a : 0x030403, map, bumpMap, roughnessMap, bumpScale: glass ? .004 : .054, metalness: kind === 'rust' ? .65 : .04, transparent: glass, opacity: glass ? .42 : 1, depthWrite: !glass });
    if (size === 256) {
        bumpMap.dispose();
        roughnessMap.dispose();
        mat.bumpMap = mat.roughnessMap = null;
    }
    cache.set(kind, mat);
    return mat;
}
export function finish(m: T.Mesh<T.BoxGeometry, T.MeshStandardMaterial>, kind: Surface) {
    const g = m.geometry = m.geometry.clone(), uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) * m.scale.x + m.position.x, y = p.getY(i) * m.scale.y + m.position.y, z = p.getZ(i) * m.scale.z + m.position.z;
        uv.setXY(i, (n.getX(i) ? z : x) / 3, (n.getY(i) ? z : y) / 3);
    }
    m.userData.sharedBox = false;
    m.userData.staticBlock = true;
    m.material = surface(kind);
    return m;
}
