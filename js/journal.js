/* ============================================================
   Diario — tareas completadas y bloques de enfoque, por día

   Claves nuevas (con el prefijo agenda:v1:):
   - done-tasks: { 'AAAA-MM-DD': [{ id, text, at, pos }] }
       at  = hora de completado (ms), pos = lugar que tenía en la fila (0-2)
   - blocks:     { 'AAAA-MM-DD': [{ at, min }] }
       at  = hora en que terminó el bloque (ms), min = duración

   Un bloque cuenta solo si el temporizador llega a cero.
   Se anota en el día en que terminó.
   Se guardan los últimos KEEP_DAYS días.
   ============================================================ */

import { loadJSON, saveJSON } from './storage.js';
import { addDays, dateKey, isDateKey } from './streak.js';

const KEY_TASKS = 'done-tasks';
const KEY_BLOCKS = 'blocks';
const KEEP_DAYS = 120;
const MAX_TASKS_PER_DAY = 50;
const MAX_BLOCKS_PER_DAY = 20;
const MAX_TEXT = 80;
const DEFAULT_BLOCK_MIN = 90;

let doneTasks = null;
let blocks = null;

/* ---------- Carga y validación ---------- */

function cleanText(text) {
    return String(text).replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
}

function loadMap(key, readEntry, maxPerDay) {
    const raw = loadJSON(key, {});
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;

    Object.keys(raw).forEach(function (day) {
        if (!isDateKey(day) || !Array.isArray(raw[day])) return;
        const list = raw[day].map(readEntry).filter(Boolean).slice(0, maxPerDay);
        if (list.length > 0) out[day] = list;
    });
    return out;
}

function readTask(t) {
    if (!t || typeof t.id !== 'string' || t.id === '') return null;
    if (typeof t.text !== 'string' || cleanText(t.text) === '') return null;
    if (!Number.isFinite(t.at)) return null;
    return {
        id: t.id,
        text: cleanText(t.text),
        at: t.at,
        pos: Number.isInteger(t.pos) && t.pos >= 0 && t.pos <= 2 ? t.pos : 0
    };
}

function readBlock(b) {
    if (!b || !Number.isFinite(b.at)) return null;
    const min = Number.isFinite(b.min) && b.min > 0 && b.min <= 600
        ? Math.round(b.min)
        : DEFAULT_BLOCK_MIN;
    return { at: b.at, min: min };
}

function ensureLoaded() {
    if (doneTasks === null) doneTasks = loadMap(KEY_TASKS, readTask, MAX_TASKS_PER_DAY);
    if (blocks === null) blocks = loadMap(KEY_BLOCKS, readBlock, MAX_BLOCKS_PER_DAY);
}

/* ---------- Guardado ---------- */

function prune(map) {
    const cutoff = addDays(dateKey(new Date()), -KEEP_DAYS);
    Object.keys(map).forEach(function (day) {
        if (day < cutoff) delete map[day];
    });
}

function save() {
    prune(doneTasks);
    prune(blocks);
    saveJSON(KEY_TASKS, doneTasks);
    saveJSON(KEY_BLOCKS, blocks);
}

function changed(day) {
    document.dispatchEvent(new CustomEvent('journal:change', { detail: { date: day } }));
}

/* ---------- Tareas completadas ---------- */

export function logTaskDone(task, pos, at) {
    ensureLoaded();
    const entry = readTask({ id: task.id, text: task.text, at: at, pos: pos });
    if (!entry) return false;

    const day = dateKey(new Date(at));
    if (!doneTasks[day]) doneTasks[day] = [];
    doneTasks[day].push(entry);
    save();
    changed(day);
    return true;
}

// Copia de las completadas de un día, de la más antigua a la más reciente
export function getDoneTasks(day) {
    ensureLoaded();
    return (doneTasks[day] || [])
        .map(function (t) { return { id: t.id, text: t.text, at: t.at, pos: t.pos }; })
        .sort(function (a, b) { return a.at - b.at; });
}

// Saca una tarea del registro (para deshacerla) y la devuelve
export function takeDoneTask(day, id) {
    ensureLoaded();
    const list = doneTasks[day];
    if (!list) return null;
    const index = list.findIndex(function (t) { return t.id === id; });
    if (index === -1) return null;

    const entry = list.splice(index, 1)[0];
    if (list.length === 0) delete doneTasks[day];
    save();
    changed(day);
    return entry;
}

/* ---------- Bloques de enfoque ---------- */

export function logBlock(at, minutes) {
    ensureLoaded();
    const entry = readBlock({ at: at, min: minutes });
    if (!entry) return false;

    const day = dateKey(new Date(at));
    if (!blocks[day]) blocks[day] = [];
    // Evita anotar dos veces el mismo bloque
    if (blocks[day].some(function (b) { return b.at === entry.at; })) return false;

    blocks[day].push(entry);
    save();
    changed(day);
    return true;
}

export function getBlocks(day) {
    ensureLoaded();
    return (blocks[day] || [])
        .map(function (b) { return { at: b.at, min: b.min }; })
        .sort(function (a, b) { return a.at - b.at; });
}

export function focusMinutes(day) {
    return getBlocks(day).reduce(function (sum, b) { return sum + b.min; }, 0);
}

/* ---------- Inicio ---------- */

export function initJournal() {
    ensureLoaded();
    // El temporizador avisa cuando un bloque de trabajo profundo termina
    document.addEventListener('timer:blockcomplete', function (event) {
        const d = event.detail || {};
        logBlock(d.endedAt, d.minutes);
    });
}
