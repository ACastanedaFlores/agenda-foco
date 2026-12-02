/* ============================================================
   Registro — completadas de hoy, bloques de enfoque y semana
   También dibuja el marcador discreto del día en la vista Hoy.
   ============================================================ */

import { dateKey, addDays, weekdayOf } from './streak.js';
import { completedOn, focusOn, SUFFICIENT_MINUTES } from './history.js';
import { undoCompleted, isQueueFull } from './tasks.js';
import { timeOf, blocksText, durationText } from './format.js';

const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const ROLLOVER_CHECK_MS = 30000;

let els = null;

/* ---------- Render ---------- */

function renderToday(day) {
    const enough = day.minutes >= SUFFICIENT_MINUTES;

    // Marcador en la vista Hoy (oculto mientras no haya bloques)
    els.marker.hidden = day.blocks === 0;
    els.marker.textContent = 'Hoy: ' + blocksText(day.blocks) + ' · ' + durationText(day.minutes);
    els.enough.hidden = !enough;

    // Resumen en el Registro
    els.logToday.textContent = day.blocks === 0
        ? 'Hoy: ningún bloque todavía'
        : 'Hoy: ' + blocksText(day.blocks) + ' · ' + durationText(day.minutes);
    els.logEnough.hidden = !enough;
}

function buildCompleted(entry, full) {
    const li = document.createElement('li');
    li.className = 'completed__item';
    li.dataset.id = entry.id;

    const check = document.createElement('span');
    check.className = 'completed__check';
    check.setAttribute('aria-hidden', 'true');
    check.textContent = '✓';

    const text = document.createElement('span');
    text.className = 'completed__text';
    text.textContent = entry.text;

    const time = document.createElement('span');
    time.className = 'completed__time';
    time.textContent = timeOf(entry.at);

    const undo = document.createElement('button');
    undo.type = 'button';
    undo.className = 'link-btn';
    undo.dataset.action = 'undo';
    undo.textContent = 'Deshacer';
    undo.disabled = full;
    undo.setAttribute('aria-label', 'Deshacer: ' + entry.text);

    li.appendChild(check);
    li.appendChild(text);
    li.appendChild(time);
    li.appendChild(undo);
    return li;
}

function renderCompleted(today) {
    const entries = completedOn(today);
    const full = isQueueFull();

    els.list.replaceChildren();
    if (entries.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'completed__item completed__item--empty';
        empty.textContent = 'Aún no completas tareas hoy.';
        els.list.appendChild(empty);
    } else {
        entries.forEach(function (entry) {
            els.list.appendChild(buildCompleted(entry, full));
        });
    }
    els.hint.hidden = !(full && entries.length > 0);
}

function renderWeek(today) {
    // La semana empieza en lunes, igual que los días de descanso
    const offset = (weekdayOf(today) + 6) % 7;
    const monday = addDays(today, -offset);
    let total = 0;

    els.week.replaceChildren();
    for (let i = 0; i < 7; i++) {
        const key = addDays(monday, i);
        const day = focusOn(key);
        total += day.blocks;

        const li = document.createElement('li');
        li.className = 'week__day';
        li.dataset.state = day.blocks > 0 ? 'done' : 'empty';
        li.dataset.today = String(key === today);
        li.dataset.future = String(key > today);

        const dot = document.createElement('span');
        dot.className = 'week__dot';
        dot.setAttribute('aria-hidden', 'true');

        const label = document.createElement('span');
        label.textContent = DAY_NAMES[weekdayOf(key)];

        const sr = document.createElement('span');
        sr.className = 'sr-only';
        sr.textContent = ': ' + (day.blocks > 0 ? blocksText(day.blocks) : 'sin bloques');

        li.appendChild(dot);
        li.appendChild(label);
        li.appendChild(sr);
        els.week.appendChild(li);
    }

    els.weekTotal.textContent = total === 0 ? 'Sin bloques todavía' : blocksText(total);
}

function render() {
    const today = dateKey(new Date());
    renderToday(focusOn(today));
    renderCompleted(today);
    renderWeek(today);
}

/* ---------- Inicio ---------- */

export function initLog() {
    els = {
        marker: document.getElementById('day-marker'),
        enough: document.getElementById('day-enough'),
        logToday: document.getElementById('log-today'),
        logEnough: document.getElementById('log-enough'),
        list: document.getElementById('completed-list'),
        hint: document.getElementById('completed-hint'),
        week: document.getElementById('week'),
        weekTotal: document.getElementById('week-total')
    };

    els.list.addEventListener('click', function (event) {
        const btn = event.target.closest('button[data-action="undo"]');
        const item = event.target.closest('li[data-id]');
        if (!btn || !item) return;

        const viaKeyboard = event.detail === 0;
        undoCompleted(item.dataset.id);

        // Con teclado, el foco pasa al siguiente "Deshacer" disponible
        if (viaKeyboard) {
            const next = els.list.querySelector('button[data-action="undo"]:not(:disabled)');
            if (next) next.focus();
        }
    });

    document.addEventListener('history:change', render);
    document.addEventListener('tasks:change', render);
    document.addEventListener('nav:change', render);

    // Cambio de día con la app abierta
    setInterval(render, ROLLOVER_CHECK_MS);
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) render();
    });

    render();
}
