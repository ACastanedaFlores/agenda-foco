/* ============================================================
   Racha adaptativa — lógica pura (sin DOM ni almacenamiento)

   Regla "nunca falles dos veces": un día fallido aislado no rompe la
   racha; dos seguidos sí (ver computeStreakInfo).

   Un día "cumplido" es uno de estos:
   - Día de descanso planificado (cuenta como cumplido).
   - Día con al menos la mitad de los hábitos completados.

   Formato de un registro diario:
   { done: [ids], total: n, manualRest: bool, rest: bool }
   `rest` ya incluye el descanso fijo de la semana, así el
   historial queda congelado aunque luego cambies tus días fijos.
   ============================================================ */

// Fecha local en formato AAAA-MM-DD (no UTC)
export function dateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
}

export function isDateKey(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

// Se usa el mediodía para evitar problemas con cambios de horario
function parseKey(key) {
    const parts = key.split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2], 12);
}

export function addDays(key, delta) {
    const date = parseKey(key);
    date.setDate(date.getDate() + delta);
    return dateKey(date);
}

// 0 = domingo ... 6 = sábado
export function weekdayOf(key) {
    return parseKey(key).getDay();
}

// Lunes de la semana a la que pertenece una fecha (la semana empieza en lunes)
export function mondayOf(key) {
    return addDays(key, -((weekdayOf(key) + 6) % 7));
}

// Hábitos necesarios para cumplir el día: la mitad, redondeando hacia arriba
export function requiredCount(total) {
    return total > 0 ? Math.ceil(total / 2) : 0;
}

// ¿Cuenta este día como cumplido?
// Sin registro, solo cuenta si cae en un día de descanso fijo.
export function isDayDone(record, key, restWeekdays) {
    if (!record) {
        return restWeekdays.indexOf(weekdayOf(key)) !== -1;
    }
    if (record.rest) return true;
    return record.total > 0 && record.done.length >= requiredCount(record.total);
}

// Racha con "nunca falles dos veces".
// Un día fallido (sin cumplir ni descanso) NO rompe la racha si es un
// fallo aislado: el día anterior cuenta y el siguiente cuenta (o es hoy,
// que aún está pendiente). Dos fallidos seguidos sí la rompen. El día
// fallido perdonado no suma a la racha. Se calcula siempre desde los
// registros, así que también vale para los días ya guardados.
// Si hoy aún no está cumplido, la racha se cuenta desde ayer.
// Devuelve { count, lapseYesterday }: lapseYesterday es true cuando ayer
// quedó pendiente y hoy es el día que mantiene viva la racha.
export function computeStreakInfo(days, restWeekdays, since, today) {
    function ok(key) {
        return isDayDone(days[key], key, restWeekdays);
    }

    const yesterday = addDays(today, -1);
    const todayDone = ok(today);
    let key = todayDone ? today : yesterday;
    let count = 0;
    let lapseYesterday = false;
    let guard = 0;

    while (key >= since && guard < 36600) {
        if (ok(key)) {
            count++;
        } else {
            const prev = addDays(key, -1);
            const prevOk = prev >= since && ok(prev);
            // Ayer fallido: el siguiente es hoy, ya cumplido o todavía pendiente
            const nextOk = key === yesterday ? true : ok(addDays(key, 1));
            if (!(prevOk && nextOk)) break;
            if (key === yesterday && !todayDone) lapseYesterday = true;
        }
        key = addDays(key, -1);
        guard++;
    }
    return { count: count, lapseYesterday: lapseYesterday };
}

// Días cumplidos consecutivos (ver computeStreakInfo)
export function computeStreak(days, restWeekdays, since, today) {
    return computeStreakInfo(days, restWeekdays, since, today).count;
}
