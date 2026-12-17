export function weight(g: number, v: number[]) {
    return [1, 1.16, .87, 1.32, .77][g] + v[0] * .026 + (v[1] === 1 ? .065 : v[1] * .012) + v[2] * .02;
}
export const kick = [.025, .049, .017, .095, .061];
export const vertical = (v: number[]) => v[1] === 2 ? .65 : 1;
export const lateral = (v: number[]) => v[2] === 2 ? .55 : 1;
export function stats(g: number, v: number[]) {
    return [[34, 48, 25, 100, 38][g], Math.round(100 - kick[g] * vertical(v) * 780 - 15 * lateral(v)), Math.round(75 / weight(g, v)), v[1] === 1 ? 88 : 22];
}
