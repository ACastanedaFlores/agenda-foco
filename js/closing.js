/* ============================================================
   Cierre del día — 3 pasos cortos en una tarjeta del Registro
     1. Hecho y pendiente (solo lectura)
     2. Mañana: edita la fila actual (orden 1º/2º/3º, quitar, añadir)
     3. Ideas: cada una "A la fila" o "Descartar"
   Al terminar queda "Cierre completo". Guarda en la clave 'closures':
   { 'AAAA-MM-DD': { at } }. Emite 'closing:change'.
   Los cambios a la fila y a la bandeja son reales: si cancelas a mitad,
   lo que ya hiciste se queda.
   ============================================================ */

import { loadJSON, saveJSON } from './storage.js';
import { dateKey, isDateKey, addDays } from './streak.js';
import { completedOn, focusOn } from './history.js';
import {
    getTasks,
    moveTaskById,
    deleteTaskById,
    addTaskText,
    isQueueFull,
    MAX_TASKS
} from './tasks.js';
import { getIdeas, takeIdea, discardIdea } from './ideas.js';
import { habitDay } from './daystats.js';
import { timeOf, blocksText, durationText } from './format.js';

const STORAGE_KEY = 'closures';
const KEEP_DAYS = 120;
const ROLLOVER_CHECK_MS = 30000;
const MAX_TASK_LENGTH = 80;
const ORDINALS = ['1º', '2º', '3º'];
const STEP_TITLES = ['Hecho y pendiente', 'Mañana', 'Ideas'];

let closures = {};
let step = 0;          // 0 = fuera del cierre; 1 a 3 = paso actual
let els = null;

/* ---------- Almacenamiento ---------- */

function loadClosures() {
    const raw = loadJSON(STORAGE_KEY, {});
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;

    const oldest = addDays(dateKey(new Date()), -KEEP_DAYS);
    Object.keys(raw).forEach(function (key) {
        const r = raw[key];
        if (!isDateKey(key) || key < oldest || !r || typeof r !== 'object') return;
        if (!Number.isFinite(r.at)) return;
        out[key] = { at: r.at };
    });
    return out;
}

// ¿Se cerró ese día? (lo usa también la revisión semanal)
export function isClosed(key) {
    return Object.prototype.hasOwnProperty.call(closures, key);
}

function emitChange() {
    document.dispatchEvent(new CustomEvent('closing:change'));
}

/* ---------- Utilidades de render ---------- */

function textItem(className, text) {
    const li = document.createElement('li');
    li.className = className;
    li.textContent = text;
    return li;
}

function iconButton(action, glyph, label, disabled) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'icon-btn';
    btn.dataset.action = action;
    btn.textContent = glyph;
    btn.setAttribute('aria-label', label);
    btn.disabled = Boolean(disabled);
    return btn;
}

function textButton(action, label, ariaLabel, disabled) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'link-btn';
    btn.dataset.action = action;
    btn.textContent = label;
    btn.setAttribute('aria-label', ariaLabel);
    btn.disabled = Boolean(disabled);
    return btn;
}

/* ---------- Pasos ---------- */

function renderStep1() {
    const today = dateKey(new Date());
    const day = focusOn(today);
    const habits = habitDay(today);

    els.stats.replaceChildren();
    els.stats.appendChild(textItem('closing__stat', day.blocks === 0
        ? 'Hoy: ningún bloque de enfoque'
        : 'Hoy: ' + blocksText(day.blocks) + ' · ' + durationText(day.minutes)));

    let habitText;
    if (habits.rest) {
        habitText = 'Hábitos: día de descanso, cuenta como cumplido';
    } else if (habits.total === 0) {
        habitText = 'Hábitos: ninguno todavía';
    } else {
        habitText = 'Hábitos: ' + habits.done + ' de ' + habits.total + (habits.ok ? ' · día cumplido' : '');
    }
    els.stats.appendChild(textItem('closing__stat', habitText));

    els.doneList.replaceChildren();
    const completed = completedOn(today);
    if (completed.length === 0) {
        els.doneList.appendChild(textItem('closing__item closing__item--empty', 'Nada completado hoy.'));
    } else {
        completed.forEach(function (entry) {
            const li = document.createElement('li');
            li.className = 'closing__item';

            const text = document.createElement('span');
            text.className = 'closing__text';
            text.textContent = entry.text;

            const time = document.createElement('span');
            time.className = 'completed__time';
            time.textContent = timeOf(entry.at);

            li.appendChild(text);
            li.appendChild(time);
            els.doneList.appendChild(li);
        });
    }

    els.pendingList.replaceChildren();
    const pending = getTasks();
    if (pending.length === 0) {
        els.pendingList.appendChild(textItem('closing__item closing__item--empty', 'Sin pendientes.'));
    } else {
        pending.forEach(function (task) {
            els.pendingList.appendChild(textItem('closing__item', task.text));
        });
    }
}

function renderStep2() {
    const tasks = getTasks();
    const full = tasks.length >= MAX_TASKS;

    els.queue.replaceChildren();
    if (tasks.length === 0) {
        els.queue.appendChild(textItem('closing__item closing__item--empty', 'Sin tareas para mañana todavía.'));
    } else {
        tasks.forEach(function (task, i) {
            const li = document.createElement('li');
            li.className = 'closing__item closing__item--task';
            li.dataset.id = task.id;

            const pos = document.createElement('span');
            pos.className = 'queue__pos';
            pos.textContent = ORDINALS[i];

            const text = document.createElement('span');
            text.className = 'closing__text';
            text.textContent = task.text;

            const actions = document.createElement('div');
            actions.className = 'queue__actions';
            actions.appendChild(iconButton('up', '↑', 'Subir: ' + task.text, i === 0));
            actions.appendChild(iconButton('down', '↓', 'Bajar: ' + task.text, i === tasks.length - 1));
            actions.appendChild(iconButton('remove', '×', 'Quitar: ' + task.text, false));

            li.appendChild(pos);
            li.appendChild(text);
            li.appendChild(actions);
            els.queue.appendChild(li);
        });
    }

    els.input.disabled = full;
    els.add.disabled = full;
    els.input.placeholder = full ? 'Fila completa' : 'Añadir tarea para mañana…';
    els.queueHint.hidden = !full;
}

function renderStep3() {
    const ideas = getIdeas();
    const full = isQueueFull();

    els.ideas.replaceChildren();
    if (ideas.length === 0) {
        els.ideas.appendChild(textItem('closing__item closing__item--empty', 'Bandeja vacía.'));
    } else {
        ideas.forEach(function (idea) {
            const li = document.createElement('li');
            li.className = 'closing__item closing__item--idea';
            li.dataset.id = idea.id;

            const text = document.createElement('span');
            text.className = 'closing__text';
            text.textContent = idea.text;

            const actions = document.createElement('div');
            actions.className = 'closing__actions';
            actions.appendChild(textButton('enqueue', 'A la fila', 'Pasar a la fila: ' + idea.text, full));
            actions.appendChild(textButton('discard', 'Descartar', 'Descartar idea: ' + idea.text, false));

            li.appendChild(text);
            li.appendChild(actions);
            els.ideas.appendChild(li);
        });
    }
    els.ideasHint.hidden = !(full && ideas.length > 0);
}

function renderStep() {
    els.panels.forEach(function (panel, i) {
        panel.hidden = i + 1 !== step;
    });
    els.stepLabel.textContent = 'Paso ' + step + ' de 3 · ' + STEP_TITLES[step - 1];

    els.back.hidden = step === 1;
    els.next.hidden = step === 3;
    els.finish.hidden = step !== 3;

    if (step === 1) renderStep1();
    if (step === 2) renderStep2();
    if (step === 3) renderStep3();
}

function renderPanels() {
    const closed = closures[dateKey(new Date())];
    const inFlow = step > 0;

    els.flow.hidden = !inFlow;
    els.idle.hidden = inFlow || Boolean(closed);
    els.done.hidden = inFlow || !closed;
    if (closed) els.time.textContent = timeOf(closed.at);

    if (inFlow) renderStep();
}

/* ---------- Acciones ---------- */

function goToStep(n, moveFocus) {
    step = n;
    renderPanels();
    if (moveFocus) els.stepLabel.focus();
}

function leaveFlow(focusTarget) {
    step = 0;
    renderPanels();
    if (focusTarget) focusTarget.focus();
}

function finish() {
    const now = new Date();
    closures[dateKey(now)] = { at: now.getTime() };
    saveJSON(STORAGE_KEY, closures);
    step = 0;
    renderPanels();
    emitChange();
    els.doneText.focus();
}

// Con teclado, tras reconstruir la lista el foco vuelve al botón usado o a uno cercano
function restoreFocus(list, id, action) {
    let target = null;
    const li = Array.prototype.find.call(list.children, function (el) { return el.dataset.id === id; });

    if (li && (action === 'up' || action === 'down')) {
        const other = action === 'up' ? 'down' : 'up';
        target = li.querySelector('button[data-action="' + action + '"]:not(:disabled)') ||
            li.querySelector('button[data-action="' + other + '"]:not(:disabled)');
    }
    if (!target) {
        target = list.querySelector('button[data-action]:not(:disabled)');
    }
    if (!target && list === els.queue && !els.input.disabled) target = els.input;
    if (target) target.focus();
}

function handleQueueClick(event) {
    const btn = event.target.closest('button[data-action]');
    const li = event.target.closest('li[data-id]');
    if (!btn || !li) return;

    const id = li.dataset.id;
    const action = btn.dataset.action;
    const viaKeyboard = event.detail === 0;

    if (action === 'up') moveTaskById(id, -1);
    if (action === 'down') moveTaskById(id, 1);
    if (action === 'remove') deleteTaskById(id);

    if (viaKeyboard) restoreFocus(els.queue, id, action);
}

function handleIdeasClick(event) {
    const btn = event.target.closest('button[data-action]');
    const li = event.target.closest('li[data-id]');
    if (!btn || !li) return;

    const id = li.dataset.id;
    const viaKeyboard = event.detail === 0;

    if (btn.dataset.action === 'enqueue') {
        if (isQueueFull()) return;
        const idea = getIdeas().find(function (i) { return i.id === id; });
        if (!idea) return;
        // Primero entra a la fila; solo si cabe se quita de la bandeja
        if (addTaskText(idea.text.slice(0, MAX_TASK_LENGTH))) takeIdea(id);
    } else {
        discardIdea(id);
    }

    if (viaKeyboard) restoreFocus(els.ideas, id, 'discard');
}

/* ---------- Inicio ---------- */

export function initClosing() {
    els = {
        idle: document.getElementById('closing-idle'),
        start: document.getElementById('closing-start'),
        done: document.getElementById('closing-done'),
        doneText: document.getElementById('closing-done-text'),
        time: document.getElementById('closing-time'),
        reopen: document.getElementById('closing-reopen'),
        flow: document.getElementById('closing-flow'),
        stepLabel: document.getElementById('closing-step-label'),
        panels: [
            document.getElementById('closing-step-1'),
            document.getElementById('closing-step-2'),
            document.getElementById('closing-step-3')
        ],
        stats: document.getElementById('closing-stats'),
        doneList: document.getElementById('closing-done-list'),
        pendingList: document.getElementById('closing-pending-list'),
        queue: document.getElementById('closing-queue'),
        queueHint: document.getElementById('closing-queue-hint'),
        form: document.getElementById('closing-form'),
        input: document.getElementById('closing-input'),
        add: document.getElementById('closing-add'),
        ideas: document.getElementById('closing-ideas'),
        ideasHint: document.getElementById('closing-ideas-hint'),
        back: document.getElementById('closing-back'),
        next: document.getElementById('closing-next'),
        finish: document.getElementById('closing-finish'),
        cancel: document.getElementById('closing-cancel')
    };

    closures = loadClosures();

    els.start.addEventListener('click', function () { goToStep(1, true); });
    els.reopen.addEventListener('click', function () { goToStep(1, true); });
    els.back.addEventListener('click', function () { goToStep(step - 1, true); });
    els.next.addEventListener('click', function () { goToStep(step + 1, true); });
    els.finish.addEventListener('click', finish);
    els.cancel.addEventListener('click', function () {
        leaveFlow(closures[dateKey(new Date())] ? els.reopen : els.start);
    });

    els.queue.addEventListener('click', handleQueueClick);
    els.ideas.addEventListener('click', handleIdeasClick);

    els.form.addEventListener('submit', function (event) {
        event.preventDefault();
        const added = addTaskText(els.input.value);
        if (added || els.input.value.trim() === '') els.input.value = '';
    });

    // Si la fila, la bandeja o el historial cambian mientras se cierra el día, se actualiza el paso
    ['tasks:change', 'ideas:change', 'history:change'].forEach(function (name) {
        document.addEventListener(name, function () {
            if (step > 0) renderStep();
        });
    });

    // Cambio de día con la app abierta
    document.addEventListener('nav:change', renderPanels);
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) renderPanels();
    });
    setInterval(renderPanels, ROLLOVER_CHECK_MS);

    renderPanels();
}
