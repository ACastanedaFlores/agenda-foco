/* ============================================================
   Micro-hábitos del día, descansos, racha adaptativa e identidad

   Cada hábito puede tener (opcional, al crearlo):
   - señal: "Después de…" (ej. tomar café)
   - versión mínima de 2 minutos (ej. leer una página): el botón
     "2 min" marca el hábito como cumplido igual.
   Un registro diario guarda además `min`: los hábitos que se
   cumplieron con la versión mínima (siempre dentro de `done`).
   La frase de identidad ("Soy alguien que…") es una sola, global.
   ============================================================ */

import { loadJSON, saveJSON } from './storage.js';
import { playHabitTick } from './audio.js';
import {
    dateKey,
    isDateKey,
    weekdayOf,
    requiredCount,
    computeStreakInfo
} from './streak.js';

export const MAX_HABITS = 5;
const MAX_LENGTH = 60;
const ROLLOVER_CHECK_MS = 30000;
const IDENTITY_KEY = 'identity';

// Nombres de días (índice = día de la semana de JavaScript, 0 = domingo)
const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // la semana empieza en lunes

let habits = [];        // [{ id, text, cue?, min? }]
let days = {};          // { 'AAAA-MM-DD': { done, min, total, manualRest, rest } }
let restWeekdays = [];  // días fijos de descanso (0-6)
let since = '';         // primer día de uso: la racha no cuenta antes
let identity = '';
let today = '';
let els = null;

/* ---------- Utilidades ---------- */

function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function cleanText(text) {
    return String(text).replace(/\s+/g, ' ').trim().slice(0, MAX_LENGTH);
}

// La señal se guarda sin el "Después de" inicial (se añade al mostrarla)
function cleanCue(text) {
    return cleanText(String(text).replace(/^\s*despu[eé]s de\s+/i, ''));
}

/* ---------- Carga y validación de lo guardado ---------- */

function loadHabits() {
    const raw = loadJSON('habits', []);
    if (!Array.isArray(raw)) return [];
    return raw
        .filter(function (h) {
            return h && typeof h.text === 'string' && cleanText(h.text) !== '';
        })
        .map(function (h) {
            const habit = {
                id: typeof h.id === 'string' && h.id ? h.id : newId(),
                text: cleanText(h.text)
            };
            const cue = typeof h.cue === 'string' ? cleanCue(h.cue) : '';
            const min = typeof h.min === 'string' ? cleanText(h.min) : '';
            if (cue !== '') habit.cue = cue;
            if (min !== '') habit.min = min;
            return habit;
        })
        .slice(0, MAX_HABITS);
}

function loadDays() {
    const raw = loadJSON('days', {});
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;

    Object.keys(raw).forEach(function (key) {
        const r = raw[key];
        if (!isDateKey(key) || !r || typeof r !== 'object') return;
        const done = Array.isArray(r.done)
            ? r.done.filter(function (id) { return typeof id === 'string'; })
            : [];
        const total = Number.isInteger(r.total) && r.total >= 0 && r.total <= MAX_HABITS
            ? r.total
            : 0;
        const doneIds = done.slice(0, MAX_HABITS);
        const min = Array.isArray(r.min)
            ? r.min.filter(function (id) { return typeof id === 'string' && doneIds.indexOf(id) !== -1; })
            : [];
        out[key] = {
            done: doneIds,
            min: min,
            total: total,
            manualRest: Boolean(r.manualRest),
            rest: Boolean(r.rest)
        };
    });
    return out;
}

function loadRestWeekdays() {
    const raw = loadJSON('rest-weekdays', []);
    if (!Array.isArray(raw)) return [];
    const result = [];
    raw.forEach(function (n) {
        if (Number.isInteger(n) && n >= 0 && n <= 6 && result.indexOf(n) === -1) {
            result.push(n);
        }
    });
    return result;
}

function loadIdentity() {
    const raw = loadJSON(IDENTITY_KEY, '');
    return typeof raw === 'string' ? cleanText(raw) : '';
}

/* ---------- Registro de hoy ---------- */

function isFixedRestDay() {
    return restWeekdays.indexOf(weekdayOf(today)) !== -1;
}

// Mantiene al día el registro de hoy (hábitos existentes, total y descanso)
function syncToday() {
    const rec = days[today] || { done: [], min: [], total: 0, manualRest: false, rest: false };
    rec.done = rec.done.filter(function (id) {
        return habits.some(function (h) { return h.id === id; });
    });
    rec.min = (rec.min || []).filter(function (id) { return rec.done.indexOf(id) !== -1; });
    rec.total = habits.length;
    rec.rest = rec.manualRest || isFixedRestDay();
    days[today] = rec;
}

/* ---------- Render ---------- */

function metaText(habit, doneByMin) {
    const parts = [];
    if (habit.cue) parts.push('Después de ' + habit.cue);
    if (habit.min) parts.push('Mínimo: ' + habit.min);
    if (doneByMin) parts.push('hecho en versión mínima');
    return parts.join(' · ');
}

function buildItem(habit) {
    const li = document.createElement('li');
    li.className = 'habits__item';
    li.dataset.id = habit.id;

    const label = document.createElement('label');
    label.className = 'habits__label';

    const check = document.createElement('input');
    check.type = 'checkbox';
    check.className = 'habits__check';

    const body = document.createElement('span');
    body.className = 'habits__body';

    const text = document.createElement('span');
    text.className = 'habits__text';
    text.textContent = habit.text;

    const meta = document.createElement('span');
    meta.className = 'habits__meta';
    meta.hidden = true;

    body.appendChild(text);
    body.appendChild(meta);
    label.appendChild(check);
    label.appendChild(body);
    li.appendChild(label);

    if (habit.min) {
        const minBtn = document.createElement('button');
        minBtn.type = 'button';
        minBtn.className = 'link-btn habits__min';
        minBtn.dataset.action = 'min';
        minBtn.textContent = '2 min';
        minBtn.setAttribute('aria-label', 'Hacerlo en versión mínima: ' + habit.min);
        li.appendChild(minBtn);
    }

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'icon-btn';
    remove.dataset.action = 'remove';
    remove.textContent = '×';
    remove.setAttribute('aria-label', 'Eliminar hábito: ' + habit.text);
    li.appendChild(remove);

    return li;
}

function renderList() {
    els.list.replaceChildren();

    if (habits.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'habits__item habits__item--empty';
        empty.textContent = 'Añade de 3 a 5 hábitos para tu día.';
        els.list.appendChild(empty);
        return;
    }

    habits.forEach(function (habit) {
        els.list.appendChild(buildItem(habit));
    });
}

// Estado de cada hábito de la lista (casilla, tachado, texto auxiliar, botón 2 min)
function renderItems(rec) {
    Array.prototype.forEach.call(els.list.children, function (li) {
        const id = li.dataset.id;
        if (!id) return;
        const habit = habits.find(function (h) { return h.id === id; });
        if (!habit) return;

        const done = rec.done.indexOf(id) !== -1;
        const byMin = done && rec.min.indexOf(id) !== -1;

        li.classList.toggle('habits__item--done', done);
        li.querySelector('input.habits__check').checked = done;

        const meta = li.querySelector('.habits__meta');
        const text = metaText(habit, byMin);
        meta.textContent = text;
        meta.hidden = text === '';

        const minBtn = li.querySelector('[data-action="min"]');
        if (minBtn) minBtn.hidden = done;
    });
}

function renderIdentity() {
    els.identity.hidden = identity === '';
    els.identity.textContent = identity === '' ? '' : 'Soy alguien que ' + identity;
}

function renderSummary() {
    const rec = days[today];
    const total = habits.length;
    const need = requiredCount(total);
    const doneCount = rec.done.length;
    const info = computeStreakInfo(days, restWeekdays, since, today);
    const streak = info.count;

    renderItems(rec);
    renderIdentity();

    // Racha
    els.streak.textContent = streak === 0
        ? 'Sin racha todavía'
        : 'Racha · ' + streak + (streak === 1 ? ' día' : ' días');

    // Estado del día
    if (rec.rest) {
        els.status.textContent = 'Día de descanso: cuenta como cumplido.';
        els.status.hidden = false;
    } else if (total === 0) {
        els.status.textContent = '';
        els.status.hidden = true;
    } else if (doneCount >= need) {
        els.status.textContent = 'Día cumplido.';
        els.status.hidden = false;
    } else {
        els.status.textContent = 'Hoy basta con ' + need + ' de ' + total + '.' +
            (info.lapseYesterday ? ' Ayer quedó pendiente: hoy mantiene tu racha.' : '');
        els.status.hidden = false;
    }

    // Formulario
    const full = total >= MAX_HABITS;
    els.input.disabled = full;
    els.add.disabled = full;
    els.more.hidden = full;
    els.input.placeholder = full ? 'Máximo ' + MAX_HABITS + ' hábitos' : 'Nuevo hábito…';

    // Descanso de hoy
    const fixed = isFixedRestDay();
    els.restToday.checked = rec.manualRest || fixed;
    els.restToday.disabled = fixed;
    els.restLabel.textContent = fixed ? 'Hoy descanso (día fijo)' : 'Hoy descanso';

    // Días fijos de descanso
    Array.prototype.forEach.call(els.restDays.querySelectorAll('input'), function (input) {
        input.checked = restWeekdays.indexOf(Number(input.value)) !== -1;
    });
}

function render(rebuildList) {
    if (rebuildList) renderList();
    renderSummary();
}

/* ---------- Cambios ---------- */

function commit(rebuildList) {
    syncToday();
    saveJSON('habits', habits);
    saveJSON('days', days);
    saveJSON('rest-weekdays', restWeekdays);
    saveJSON('since', since);
    render(rebuildList);

    const rec = days[today];
    const info = computeStreakInfo(days, restWeekdays, since, today);
    document.dispatchEvent(new CustomEvent('habits:change', {
        detail: {
            date: today,
            done: rec.done.length,
            total: habits.length,
            rest: rec.rest,
            streak: info.count,
            lapse: info.lapseYesterday
        }
    }));
}

function addHabit(rawText, rawCue, rawMin) {
    const text = cleanText(rawText);
    if (text === '' || habits.length >= MAX_HABITS) return false;

    const habit = { id: newId(), text: text };
    const cue = cleanCue(rawCue);
    const min = cleanText(rawMin);
    if (cue !== '') habit.cue = cue;
    if (min !== '') habit.min = min;

    habits.push(habit);
    commit(true);
    return true;
}

function removeHabit(id) {
    habits = habits.filter(function (h) { return h.id !== id; });
    commit(true);
}

function toggleHabit(id, checked) {
    const rec = days[today];
    const has = rec.done.indexOf(id) !== -1;
    if (checked && !has) {
        rec.done.push(id);
        playHabitTick();
    } else if (!checked && has) {
        rec.done = rec.done.filter(function (x) { return x !== id; });
    }
    // Marcar con la casilla o desmarcar deja de ser "versión mínima"
    rec.min = rec.min.filter(function (x) { return x !== id; });
    commit(false); // sin reconstruir la lista: el foco del teclado se conserva
}

// Cumple el hábito con su versión mínima de 2 minutos
function markMinimal(id) {
    const rec = days[today];
    if (rec.done.indexOf(id) !== -1) return;
    rec.done.push(id);
    rec.min.push(id);
    playHabitTick();
    commit(false);
}

// Cambio de día mientras la app está abierta
function checkRollover() {
    const key = dateKey(new Date());
    if (key !== today) {
        today = key;
        commit(true);
    }
}

/* ---------- Inicio ---------- */

function buildWeekdayChips() {
    DAY_ORDER.forEach(function (weekday) {
        const label = document.createElement('label');
        label.className = 'chip';

        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = String(weekday);

        const text = document.createElement('span');
        text.textContent = DAY_NAMES[weekday];

        label.appendChild(input);
        label.appendChild(text);
        els.restDays.appendChild(label);
    });
}

export function initHabits() {
    els = {
        list: document.getElementById('habits-list'),
        status: document.getElementById('habits-status'),
        streak: document.getElementById('streak'),
        identity: document.getElementById('identity'),
        identityInput: document.getElementById('identity-input'),
        form: document.getElementById('habit-form'),
        input: document.getElementById('habit-input'),
        cue: document.getElementById('habit-cue'),
        min: document.getElementById('habit-min'),
        more: document.getElementById('habit-more'),
        add: document.getElementById('habit-add'),
        restToday: document.getElementById('rest-today'),
        restLabel: document.getElementById('rest-today-label'),
        restDays: document.getElementById('rest-days')
    };

    today = dateKey(new Date());
    habits = loadHabits();
    days = loadDays();
    restWeekdays = loadRestWeekdays();
    identity = loadIdentity();
    since = loadJSON('since', '');
    if (!isDateKey(since) || since > today) since = today;

    buildWeekdayChips();
    els.identityInput.value = identity;

    els.form.addEventListener('submit', function (event) {
        event.preventDefault();
        const added = addHabit(els.input.value, els.cue.value, els.min.value);
        // Se limpia el formulario al añadir, o si solo había espacios en blanco
        if (added || els.input.value.trim() === '') {
            els.input.value = '';
            els.cue.value = '';
            els.min.value = '';
            els.more.open = false;
        }
    });

    els.identityInput.addEventListener('input', function () {
        identity = cleanText(els.identityInput.value);
        saveJSON(IDENTITY_KEY, identity);
        renderIdentity();
    });

    els.list.addEventListener('change', function (event) {
        const check = event.target.closest('input.habits__check');
        const item = event.target.closest('li[data-id]');
        if (check && item) {
            toggleHabit(item.dataset.id, check.checked);
        }
    });

    els.list.addEventListener('click', function (event) {
        const btn = event.target.closest('button[data-action]');
        const item = event.target.closest('li[data-id]');
        if (!btn || !item) return;

        const viaKeyboard = event.detail === 0;

        if (btn.dataset.action === 'min') {
            markMinimal(item.dataset.id);
            // El botón se oculta al cumplirse: con teclado el foco pasa a la casilla
            if (viaKeyboard) item.querySelector('input.habits__check').focus();
            return;
        }

        removeHabit(item.dataset.id);

        // Con teclado, el foco pasa al siguiente botón de eliminar o al campo de texto
        if (viaKeyboard) {
            const next = els.list.querySelector('button[data-action="remove"]');
            if (next) {
                next.focus();
            } else if (!els.input.disabled) {
                els.input.focus();
            }
        }
    });

    els.restToday.addEventListener('change', function () {
        days[today].manualRest = els.restToday.checked;
        commit(false);
    });

    els.restDays.addEventListener('change', function () {
        const selected = [];
        Array.prototype.forEach.call(els.restDays.querySelectorAll('input'), function (input) {
            if (input.checked) selected.push(Number(input.value));
        });
        restWeekdays = selected;
        commit(false);
    });

    // Reinicio automático al cambiar la fecha local (también si la app queda abierta)
    setInterval(checkRollover, ROLLOVER_CHECK_MS);
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) checkRollover();
    });

    commit(true);
}
