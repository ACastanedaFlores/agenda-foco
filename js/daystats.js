/* ============================================================
   Estadísticas de días — lectura de hábitos para el cierre y la
   revisión semanal. Solo lee lo guardado por habits.js (claves
   'days', 'rest-weekdays' y 'since'); nunca escribe.
   ============================================================ */

import { loadJSON } from './storage.js';
import { dateKey, isDateKey, isDayDone, weekdayOf } from './streak.js';

function restWeekdays() {
    const raw = loadJSON('rest-weekdays', []);
    return Array.isArray(raw)
        ? raw.filter(function (n) { return Number.isInteger(n) && n >= 0 && n <= 6; })
        : [];
}

// Primer día de uso (la racha y las revisiones no cuentan antes)
export function firstUseDay() {
    const since = loadJSON('since', '');
    return isDateKey(since) ? since : dateKey(new Date());
}

// Estado de los hábitos de un día: { done, total, rest, ok }
export function habitDay(key) {
    const days = loadJSON('days', {});
    const rest = restWeekdays();
    const raw = days && typeof days === 'object' ? days[key] : null;
    const valid = raw && typeof raw === 'object' && Array.isArray(raw.done);
    const record = valid ? raw : undefined;

    return {
        done: valid ? raw.done.length : 0,
        total: valid && Number.isInteger(raw.total) ? raw.total : 0,
        rest: valid ? Boolean(raw.rest) : rest.indexOf(weekdayOf(key)) !== -1,
        ok: isDayDone(record, key, rest)
    };
}
