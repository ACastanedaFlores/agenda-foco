/* ============================================================
   Historial — tareas completadas y bloques de enfoque
   Sin DOM. Guarda en claves nuevas (no toca los datos anteriores):
   - 'done-tasks': [{ id, text, pos, at, date }]
        pos = lugar que ocupaba en la fila (para deshacer)
        at  = momento exacto (ms) · date = día local AAAA-MM-DD
   - 'focus-log': { 'AAAA-MM-DD': { blocks, minutes } }
   Solo cuenta un bloque cuando termina completo (no al reiniciar).
   Emite 'history:change' cada vez que algo cambia.
   ============================================================ */

import { loadJSON, saveJSON } from './storage.js';
import { dateKey, isDateKey, addDays } from './streak.js';

const DONE_KEY = 'done-tasks';
const FOCUS_KEY = 'focus-log';
const KEEP_DONE_DAYS = 30;
const KEEP_FOCUS_DAYS = 120;
const MAX_DONE = 200;
const MAX_TEXT = 80;
const MAX_BLOCKS_PER_DAY = 50;

// Tras este tiempo de enfoque en el día se muestra "Suficiente por hoy"
export const SUFFICIENT_MINUTES = 240;

let completed = null;   // se carga la primera vez que se usa
let focusLog = null;

/* ---------- Carga y validación ---------- */

function cleanText(text) {
    return String(text).replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
}

function loadCompleted() {
    const raw = loadJSON(DONE_KEY, []);
    if (!Array.isArray(raw)) return [];

    const oldest = addDays(dateKey(new Date()), -KEEP_DONE_DAYS);
    const out = [];
    raw.forEach(function (e) {
        if (!e || typeof e.id !== 'string' || e.id === '' || typeof e.text !== 'string') return;
        const text = cleanText(e.text);
        if (text === '' || !Number.isFinite(e.at)) return;
        const date = isDateKey(e.date) ? e.date : dateKey(new Date(e.at));
        if (date < oldest) return;
        const pos = Number.isInteger(e.pos) && e.pos >= 0 && e.pos <= 9 ? e.pos : 0;
        out.push({ id: e.id, text: text, pos: pos, at: e.at, date: date });
    });
    return out.slice(-MAX_DONE);
}

function loadFocus() {
    const raw = loadJSON(FOCUS_KEY, {});
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;

    const oldest = addDays(dateKey(new Date()), -KEEP_FOCUS_DAYS);
    Object.keys(raw).forEach(function (key) {
        const r = raw[key];
        if (!isDateKey(key) || key < oldest || !r || typeof r !== 'object') return;
        if (!Number.isInteger(r.blocks) || r.blocks < 1 || r.blocks > MAX_BLOCKS_PER_DAY) return;
        const minutes = Number.isInteger(r.minutes) && r.minutes >= 0 && r.minutes <= 5000
            ? r.minutes
            : 0;
        out[key] = { blocks: r.blocks, minutes: minutes };
    });
    return out;
}

function ensureLoaded() {
    if (completed === null) completed = loadCompleted();
    if (focusLog === null) focusLog = loadFocus();
}

function emitChange() {
    document.dispatchEvent(new CustomEvent('history:change'));
}

/* ---------- Tareas completadas ---------- */

export function recordCompleted(task, pos) {
    ensureLoaded();
    const now = new Date();
    completed.push({
        id: task.id,
        text: cleanText(task.text),
        pos: Number.isInteger(pos) && pos >= 0 ? Math.min(pos, 9) : 0,
        at: now.getTime(),
        date: dateKey(now)
    });
    completed = completed.slice(-MAX_DONE);
    saveJSON(DONE_KEY, completed);
    emitChange();
}

// Quita una tarea completada del registro y la devuelve (para deshacer)
export function takeCompleted(id) {
    ensureLoaded();
    const index = completed.findIndex(function (e) { return e.id === id; });
    if (index === -1) return null;
    const entry = completed.splice(index, 1)[0];
    saveJSON(DONE_KEY, completed);
    emitChange();
    return entry;
}

// Completadas de un día, la más reciente primero
export function completedOn(key) {
    ensureLoaded();
    return completed
        .filter(function (e) { return e.date === key; })
        .sort(function (a, b) { return b.at - a.at; })
        .map(function (e) { return { id: e.id, text: e.text, pos: e.pos, at: e.at, date: e.date }; });
}

/* ---------- Bloques de enfoque ---------- */

export function recordFocusBlock(minutes) {
    ensureLoaded();
    const key = dateKey(new Date());
    const day = focusLog[key] || { blocks: 0, minutes: 0 };
    day.blocks = Math.min(day.blocks + 1, MAX_BLOCKS_PER_DAY);
    day.minutes = Math.min(day.minutes + Math.round(minutes), 5000);
    focusLog[key] = day;
    saveJSON(FOCUS_KEY, focusLog);
    emitChange();
}

export function focusOn(key) {
    ensureLoaded();
    const day = focusLog[key];
    return day ? { blocks: day.blocks, minutes: day.minutes } : { blocks: 0, minutes: 0 };
}

/* ---------- Inicio ---------- */

export function initHistory() {
    ensureLoaded();
    // El temporizador avisa cuando un bloque de trabajo profundo termina completo
    document.addEventListener('ultradian:blockdone', function (event) {
        const minutes = event.detail && Number.isFinite(event.detail.minutes)
            ? event.detail.minutes
            : 90;
        recordFocusBlock(minutes);
    });
}
