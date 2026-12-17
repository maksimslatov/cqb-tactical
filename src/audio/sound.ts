const ctx = new AudioContext(), rate = ctx.sampleRate, bus = ctx.createGain(), master = ctx.createGain(), limiter = ctx.createDynamicsCompressor();
limiter.threshold.value = -12;
limiter.ratio.value = 8;
limiter.attack.value = .002;
limiter.release.value = .19;
bus.connect(limiter).connect(master).connect(ctx.destination);
const noise = () => Math.random() * 2 - 1;
function impulse(indoor: boolean) {
    const reverb = ctx.createConvolver(), send = ctx.createGain();
    const length = indoor ? 1.85 : .82;
    const ir = ctx.createBuffer(2, Math.round(rate * length), rate);
    for (let ch = 0; ch < 2; ch++) {
        const a = ir.getChannelData(ch);
        let last = 0;
        for (let i = 0; i < a.length; i++) {
            const t = i / rate;
            last = last * .78 + .22 * noise();
            if (t > (indoor ? .012 : .08))
                a[i] = last * Math.exp(-6 * t / length);
        }
        for (const t of indoor ? [.015, .029, .041, .083] : [.115, .218])
            a[Math.round((t + .003 * ch) * rate)] = .82;
    }
    reverb.buffer = ir;
    send.gain.value = indoor ? .52 : .16;
    send.connect(reverb).connect(limiter);
    return send;
}
const room = impulse(true), yard = impulse(false);
let inside = false;
function layer(seconds: number, gain: number, fn: (t: number) => number, delay = 0, wet = true) {
    const buf = ctx.createBuffer(1, Math.ceil(rate * seconds), rate), a = buf.getChannelData(0);
    for (let i = 0; i < a.length; i++) {
        const t = i / rate;
        a[i] = fn(t) * gain * Math.min(1, i / 12) * Math.exp(-6 * t / seconds);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(bus);
    if (wet)
        src.connect(inside ? room : yard);
    src.start(ctx.currentTime + delay);
}
function rush(hz: number, d: number, v: number, delay = 0) {
    let x = 0;
    const f = 1 - Math.exp(-6.28 * hz / rate);
    layer(d, v, () => x += f * (noise() - x), delay);
}
function ring(hz: number, d: number, v: number, delay = 0) {
    const w = 6.283 * hz * (.97 + .06 * Math.random());
    layer(d, v, t => Math.sin(w * t) + .46 * Math.sin(w * 1.73 * t) + .23 * Math.sin(w * 2.64 * t), delay);
}
function click(delay = 0) {
    layer(.023, .23, noise, delay, false);
    ring(1740, .045, .087, delay + .004);
}
function thump(freq: number, d: number, v: number, delay = 0) {
    layer(d, v, t => Math.sin(6.283 * (42 * t + freq * .025 * (1 - Math.exp(-40 * t)))), delay);
}
export const sound = {
    room: (indoor: boolean) => { inside = indoor; },
    start: () => ctx.resume(), volume: (n: number) => master.gain.setTargetAtTime(n, ctx.currentTime, .012),
    click,
    shot(p: number, quiet = false, volume = 1) {
        if (quiet || volume < 1) {
            rush(quiet ? 1250 : 8600, .21, (quiet ? .33 : 1.1) * volume);
            thump(95, .18, .51 * volume);
            ring(890, .05, .07 * volume, .04);
            return;
        }
        click();
        rush(13000, .095, 1.36, .006);
        rush(2100, .31, 1.2, .008);
        thump(p ? 145 : 101, .31, p ? .74 : 1, .008);
        rush(510, .47, .94, .018);
        ring(872, .085, .085, .042);
        click(.069);
    },
    mag(insert: boolean) { rush(2600, insert ? .105 : .23, .28); ring(insert ? 460 : 710, .108, .12); click(insert ? .029 : .113); },
    rack() { rush(5400, .17, .33); ring(1190, .09, .14); click(.088); thump(197, .09, .24, .09); },
    ping() { ring(995, .74, .22); ring(2410, .49, .12); },
    shell() { ring(3370, .15, .052); ring(5120, .094, .035, .014); rush(8600, .02, .083); },
    step(floor: 'metal' | 'rubble' | 'concrete', speed: number, low = false, run = false, volume = 1) {
        const pace = Math.min(speed / 6, 1), v = (low ? .28 : run ? 1 : .72) * (.45 + .65 * pace) * volume;
        const variation = .92 + Math.random() * .16, heel = (low ? 75 : run ? 123 : 99) * variation;
        thump(heel, .2, .52 * v);
        thump(heel * .68, .13, .23 * v, .045);
        rush(530, .16, v * .63);
        // Band-limited sole scrape, delayed toe contact and loose equipment.
        let fast = 0, slow = 0;
        layer(.24, .47 * v, t => {
            const n = noise();
            fast += (n - fast) * (.32 + pace * .12);
            slow += (n - slow) * .071;
            return (fast - slow) * Math.min(1, t * 110);
        }, low ? .073 : .04);
        rush(1980 * variation, .12, .23 * v, .09);
        ring(1680 * variation, .056, .045 * v, .028);
        ring(2670 * variation, .067, .035 * v, .095);
        if (run)
            rush(3400, .16, .135 * v, .116);
        if (floor === 'metal') {
            ring(287, .39, .15 * v);
            ring(642, .18, .065 * v, .04);
        }
        if (floor === 'rubble')
            for (let i = 0; i < 7; i++)
                rush(5400, .056, .15 * v, Math.random() * .16);
    },
    slide() { rush(2650, .95, .53); rush(470, .83, .61, .12); }
};
