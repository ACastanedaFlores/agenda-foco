/* ============================================================
   Formato — textos de hora, duración y fecha compartidos
   ============================================================ */

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function pad(n) {
    return n < 10 ? '0' + n : String(n);
}

// Hora local HH:MM de un momento en milisegundos
export function timeOf(ms) {
    const d = new Date(ms);
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
}

export function blocksText(n) {
    return n + (n === 1 ? ' bloque' : ' bloques');
}

export function durationText(minutes) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return m + ' min';
    return m === 0 ? h + ' h' : h + ' h ' + m + ' min';
}

// '2026-11-30' -> '30 nov'
export function formatDay(key) {
    const parts = key.split('-').map(Number);
    return parts[2] + ' ' + MONTHS[parts[1] - 1];
}
