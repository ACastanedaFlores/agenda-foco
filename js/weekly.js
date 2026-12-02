/* ============================================================
   Revisión semanal de 2 minutos — tarjeta del Registro
   - Resumen automático de la semana: bloques, tareas completadas,
     días de hábitos cumplidos y cierres del día.
   - Una frase guardada: "Una cosa para ajustar la próxima semana".
   Domingo revisa la semana en curso; lunes revisa la semana que acaba
   de terminar; el resto de días muestra la semana en curso. Domingo y
   lunes la tarjeta sube al inicio del Registro y se abre sola.
   Guarda en la clave 'weekly-reviews': { 'AAAA-MM-DD' (lunes): { text, at } }.
   ============================================================ */

import { loadJSON, saveJSON } from './storage.js';
import { dateKey, isDateKey, addDays, weekdayOf, mondayOf } from './streak.js';
import { completedOn, focusOn } from './history.js';
import { isClosed } from './closing.js';
import { habitDay, firstUseDay } from './daystats.js';
import { blocksText, durationText, formatDay } from './format.js';

const STORAGE_KEY = 'weekly-reviews';
const MAX_LENGTH = 120;
const KEEP_REVIEWS = 60;
const ROLLOVER_CHECK_MS = 30000;

let reviews = {};
let els = null;
let shownWeek = '';   // semana que muestra la tarjeta (para abrirla solo al cambiar)

/* ---------- Almacenamiento ---------- */

function cleanText(text) {
    return String(text).replace(/\s+/g, ' ').trim().slice(0, MAX_LENGTH);
}

function loadReviews() {
    const raw = loadJSON(STORAGE_KEY, {});
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;

    Object.keys(raw).sort().slice(-KEEP_REVIEWS).forEach(function (key) {
        const r = raw[key];
        if (!isDateKey(key) || !r || typeof r !== 'object' || typeof r.text !== 'string') return;
        const text = cleanText(r.text);
        if (text === '' || !Number.isFinite(r.at)) return;
        out[key] = { text: text, at: r.at };
    });
    return out;
}

function save() {
    saveJSON(STORAGE_KEY, reviews);
    document.dispatchEvent(new CustomEvent('weekly:change'));
}

/* ---------- Qué semana se revisa ---------- */

function reviewedMonday(today) {
    const monday = mondayOf(today);
    return weekdayOf(today) === 1 ? addDays(monday, -7) : monday;
}

function isReviewTime(today) {
    const wd = weekdayOf(today);
    return wd === 0 || wd === 1;
}

/* ---------- Render ---------- */

function statItem(label, value) {
    const li = document.createElement('li');
    li.className = 'weekly__stat';

    const name = document.createElement('span');
    name.textContent = label;

    const val = document.createElement('span');
    val.className = 'weekly__value';
    val.textContent = value;

    li.appendChild(name);
    li.appendChild(val);
    return li;
}

function render() {
    const today = dateKey(new Date());
    const monday = reviewedMonday(today);
    const sunday = addDays(monday, 6);
    const since = firstUseDay();

    // Días de la semana ya transcurridos y desde el primer día de uso
    const keys = [];
    for (let i = 0; i < 7; i++) {
        const key = addDays(monday, i);
        if (key <= today && key >= since) keys.push(key);
    }

    let blocks = 0;
    let minutes = 0;
    let tasksDone = 0;
    let habitDays = 0;
    let closedDays = 0;
    keys.forEach(function (key) {
        const focus = focusOn(key);
        blocks += focus.blocks;
        minutes += focus.minutes;
        tasksDone += completedOn(key).length;
        if (habitDay(key).ok) habitDays++;
        if (isClosed(key)) closedDays++;
    });

    els.range.textContent = (isReviewTime(today) ? 'Semana del ' : 'Semana en curso, del ') +
        formatDay(monday) + ' al ' + formatDay(sunday);

    els.stats.replaceChildren();
    els.stats.appendChild(statItem('Bloques de enfoque',
        blocks === 0 ? 'ninguno' : blocksText(blocks) + ' · ' + durationText(minutes)));
    els.stats.appendChild(statItem('Tareas completadas', String(tasksDone)));
    els.stats.appendChild(statItem('Hábitos',
        keys.length === 0 ? '—' : habitDays + ' de ' + keys.length + ' días cumplidos'));
    els.stats.appendChild(statItem('Cierres del día',
        keys.length === 0 ? '—' : closedDays + ' de ' + keys.length));

    // Lo que se quería ajustar la semana anterior
    const previous = reviews[addDays(monday, -7)];
    els.prev.hidden = !previous;
    els.prev.textContent = previous ? 'Querías ajustar: «' + previous.text + '»' : '';

    // Frase de esta revisión (no se pisa lo que se está escribiendo)
    const saved = reviews[monday];
    if (monday !== shownWeek) {
        els.input.value = saved ? saved.text : '';
    }
    els.status.textContent = saved ? 'Revisión completa.' : '';

    // Domingo y lunes: sube al inicio y se abre sola al cambiar de semana
    els.card.classList.toggle('weekly--now', isReviewTime(today));
    if (monday !== shownWeek) {
        els.card.open = isReviewTime(today);
        shownWeek = monday;
    }
}

/* ---------- Inicio ---------- */

export function initWeekly() {
    els = {
        card: document.getElementById('weekly'),
        range: document.getElementById('weekly-range'),
        stats: document.getElementById('weekly-stats'),
        prev: document.getElementById('weekly-prev'),
        form: document.getElementById('weekly-form'),
        input: document.getElementById('weekly-input'),
        status: document.getElementById('weekly-status')
    };

    reviews = loadReviews();

    els.form.addEventListener('submit', function (event) {
        event.preventDefault();
        const monday = reviewedMonday(dateKey(new Date()));
        const text = cleanText(els.input.value);
        if (text === '') {
            delete reviews[monday];
        } else {
            reviews[monday] = { text: text, at: Date.now() };
        }
        els.input.value = text;
        save();
        render();
    });

    ['history:change', 'tasks:change', 'habits:change', 'closing:change', 'nav:change'].forEach(function (name) {
        document.addEventListener(name, render);
    });
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) render();
    });
    setInterval(render, ROLLOVER_CHECK_MS);

    render();
}
