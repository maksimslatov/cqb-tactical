export const presets = [
    { name: 'Düşük', ratio: 1, shadow: 0, size: 256 },
    { name: 'Orta', ratio: 1.25, shadow: 512, size: 512 },
    { name: 'Yüksek', ratio: 1.5, shadow: 1536, size: 1024 },
    { name: 'Bodycam Ultra', ratio: 2, shadow: 3072, size: 1024 }
];
export function detect(gl: WebGLRenderingContext | WebGL2RenderingContext) {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    if (/intel|uhd|iris|vega|swiftshader|llvmpipe|radeon\s*\(tm\) graphics/i.test(name) || navigator.hardwareConcurrency <= 4)
        return 0;
    if (/rtx|radeon rx|apple m[2-9]/i.test(name))
        return 2;
    return 1;
}
export function calibrate(level: number, fps: number) {
    return fps < 35 ? 0 : fps < 50 ? Math.max(0, level - 1) : fps > 85 && level === 1 ? 2 : level;
}
