import { profile, uid, kit, choices, labels, slot, guns, equip, notify } from '../profile/store';
import { stats } from '../weapons/stats';
import { preview } from './preview';
const el = (id: string) => document.getElementById(id)!;
const dialog = el('purchase') as HTMLDialogElement, buy = el('buy') as HTMLButtonElement, cancel = el('cancel') as HTMLButtonElement;
let current = -1, gun = 0, k = 0, busy = false;
const effects = [
    ['Standart nişangâh', '1,45× yakınlaştırma', '1,48× yakınlaştırma', '2× yakınlaştırma', '4× yakınlaştırma'],
    ['Standart ses ve tepme', 'Atış sesini azaltır ve namlu alevini gizler', 'Dikey tepmeyi %35 azaltır'],
    ['Standart tutuş', 'Kalçadan atışta dağılımı %41 azaltır', 'Yatay tepmeyi %45 azaltır']
];
const owned = (j: number) => !j || profile.inventory.includes(slot(gun, k) + '-' + j);
function bars(target: string, v: number[]) {
    const parent = el(target);
    parent.replaceChildren();
    if (current === 2)
        return;
    const base = stats(gun, kit(gun)), next = stats(gun, v);
    ['Hasar', 'Tepme kontrolü', 'ADS hızı', 'Gizlilik'].forEach((name, i) => {
        const diff = next[i] - base[i], row = document.createElement('div');
        row.className = diff === 0 ? 'metric' : diff > 0 ? 'metric gain' : 'metric loss';
        row.innerHTML = '<span>' + name + '</span><strong>' + next[i] + (diff ? ' (' + (diff > 0 ? '+' : '') + diff + ')' : '') + '</strong><div><i style="width:' + next[i] + '%"></i></div>';
        parent.append(row);
    });
}
function show(j: number, modal = false) {
    const v = kit(gun);
    v[k] = j;
    preview(current === 2, gun, v, modal);
    bars(modal ? 'compare' : 'stats', v);
}
function confirmPurchase(j: number) {
    const identity = uid;
    el('itemName').textContent = (current === 1 ? guns[gun] : 'Operatör') + ' / ' + labels[k] + ' · ' + choices[k][j];
    el('impact').textContent = (effects[k]?.[j] ?? 'Kozmetik görünüm · Performans değişmez') + '. Satın alındığında kuşanılır.';
    el('balance').textContent = 'Bakiye  ' + profile.coins + ' ₵';
    buy.disabled = profile.coins < 25;
    el('warning').textContent = buy.disabled ? 'Yetersiz bakiye' : '';
    dialog.showModal();
    show(j, true);
    buy.onclick = async () => {
        if (busy || !dialog.open || identity !== uid || owned(j)) {
            if (!busy)
                dialog.close();
            return;
        }
        busy = buy.disabled = cancel.disabled = true;
        try {
            await equip(gun, k, j);
            dialog.close();
            notify(choices[k][j] + ' satın alındı ve kuşanıldı');
        }
        catch (e) {
            el('warning').textContent = (e as Error).message;
        }
        finally {
            busy = buy.disabled = cancel.disabled = false;
        }
    };
}
cancel.onclick = () => dialog.close();
dialog.oncancel = e => { if (busy)
    e.preventDefault(); };
dialog.onclose = () => { buy.onclick = null; workshop(current, gun); };
function button(id: string, text: string, active: boolean, click: () => void) {
    const b = document.createElement('button');
    b.textContent = text;
    b.classList.toggle('selected', active);
    b.onclick = click;
    el(id).append(b);
    return b;
}
export function workshop(page: number, g: number) {
    if (dialog.open)
        return;
    const bench = el('bench');
    bench.hidden = page !== 1 && page !== 2;
    if (bench.hidden)
        return;
    if (current !== page)
        k = page === 1 ? 0 : 4;
    current = page;
    gun = g;
    const gear = kit(g), character = page === 2;
    el(character ? 'operator' : 'guns').append(bench);
    for (const id of ['nodes', 'slots', 'items'])
        el(id).replaceChildren();
    el('category').textContent = labels[k];
    for (let i = character ? 4 : 0; i < (character ? 8 : 4); i++) {
        const pick = () => { k = i; workshop(page, g); };
        button('slots', labels[i], k === i, pick);
        if (!character)
            button('nodes', labels[i] + '  /  ' + choices[i][gear[i]], k === i, pick);
    }
    choices[k].forEach((name, j) => {
        const b = button('items', name + (gear[k] === j ? '  ✓' : owned(j) ? '' : '   ·   25 ₵'), j === gear[k], async () => {
            if (busy || dialog.open || gear[k] === j)
                return;
            if (!owned(j))
                return confirmPurchase(j);
            busy = true;
            try {
                await equip(gun, k, j);
                notify(name + ' kuşanıldı');
            }
            catch (e) {
                notify((e as Error).message);
            }
            finally {
                busy = false;
            }
        });
        b.onmouseenter = b.onfocus = () => { if (!dialog.open)
            show(j); };
        b.onmouseleave = b.onblur = () => { if (!dialog.open)
            show(gear[k]); };
    });
    show(gear[k]);
}
