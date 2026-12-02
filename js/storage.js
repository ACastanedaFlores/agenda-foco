/* ============================================================
   Storage — envoltorio seguro de localStorage
   Si localStorage no está disponible (modo privado, bloqueado,
   datos corruptos), la app sigue funcionando con memoria temporal.
   ============================================================ */

const PREFIX = 'agenda:v1:';
const memory = new Map();

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

// Lee un valor guardado; devuelve `fallback` si no existe o está dañado
export function loadJSON(key, fallback) {
    try {
        const raw = window.localStorage.getItem(PREFIX + key);
        if (raw !== null) {
            return JSON.parse(raw);
        }
    } catch (err) {
        // localStorage bloqueado o JSON dañado: se usa la copia en memoria
    }
    return memory.has(key) ? clone(memory.get(key)) : fallback;
}

// Guarda un valor; devuelve true si quedó en localStorage
export function saveJSON(key, value) {
    memory.set(key, clone(value));
    try {
        window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
        return true;
    } catch (err) {
        return false;
    }
}

// Borra un valor guardado (también de la copia en memoria)
export function removeJSON(key) {
    memory.delete(key);
    try {
        window.localStorage.removeItem(PREFIX + key);
    } catch (err) {
        // localStorage bloqueado: solo se borró la copia en memoria
    }
}
