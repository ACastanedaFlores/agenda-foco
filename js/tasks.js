/* ============================================================
   Tareas — cola de espera (máximo 3, en orden 1º / 2º / 3º)

   Completar o eliminar quita la tarea al instante, pero se puede
   deshacer: aparece un aviso breve con "Deshacer", y las
   completadas quedan en el Registro del día (con hora), también
   con "Deshacer".
   ============================================================ */

import { loadJSON, saveJSON } from './storage.js';
import { recordCompleted, takeCompleted } from './history.js';
import { showToast } from './toast.js';

const STORAGE_KEY = 'tasks';
export const MAX_TASKS = 3;
const MAX_LENGTH = 80;
const ORDINALS = ['1º', '2º', '3º'];
const EMPTY_CURRENT = 'Sin tarea asignada';
const FULL_MESSAGE = 'Fila completa. Libera un lugar para deshacer.';

let tasks = [];
let onBreak = false;   // true durante los descansos (cambia el rótulo)
let els = null;

/* ---------- Utilidades ---------- */

function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function cleanText(text) {
    return String(text).replace(/\s+/g, ' ').trim().slice(0, MAX_LENGTH);
}

// Lee y valida lo guardado: ignora basura y respeta el máximo
function loadTasks() {
    const raw = loadJSON(STORAGE_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw
        .filter(function (t) {
            return t && typeof t.text === 'string' && cleanText(t.text) !== '';
        })
        .map(function (t) {
            return {
                id: typeof t.id === 'string' && t.id ? t.id : newId(),
                text: cleanText(t.text)
            };
        })
        .slice(0, MAX_TASKS);
}

/* ---------- Render ---------- */

function renderCurrent() {
    els.currentLabel.textContent = onBreak ? 'Siguiente tarea' : 'Tarea del bloque';
    els.current.textContent = tasks.length > 0 ? tasks[0].text : EMPTY_CURRENT;
}

function buildButton(action, glyph, label, disabled) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'icon-btn' + (action === 'done' ? ' icon-btn--done' : '');
    btn.dataset.action = action;
    btn.textContent = glyph;
    btn.setAttribute('aria-label', label);
    btn.disabled = Boolean(disabled);
    return btn;
}

function buildItem(task, index) {
    const li = document.createElement('li');
    li.className = 'queue__item' + (index === 0 ? ' queue__item--current' : '');
    li.dataset.id = task.id;

    const pos = document.createElement('span');
    pos.className = 'queue__pos';
    pos.textContent = ORDINALS[index];

    const text = document.createElement('span');
    text.className = 'queue__text';
    text.textContent = task.text;

    const actions = document.createElement('div');
    actions.className = 'queue__actions';
    actions.appendChild(buildButton('up', '↑', 'Subir: ' + task.text, index === 0));
    actions.appendChild(buildButton('down', '↓', 'Bajar: ' + task.text, index === tasks.length - 1));
    actions.appendChild(buildButton('remove', '×', 'Eliminar: ' + task.text, false));

    li.appendChild(buildButton('done', '✓', 'Completar: ' + task.text, false));
    li.appendChild(pos);
    li.appendChild(text);
    li.appendChild(actions);
    return li;
}

function render() {
    els.list.replaceChildren();

    if (tasks.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'queue__item queue__item--empty';
        empty.textContent = 'Sin tareas en fila.';
        els.list.appendChild(empty);
    } else {
        tasks.forEach(function (task, i) {
            els.list.appendChild(buildItem(task, i));
        });
    }

    const full = tasks.length >= MAX_TASKS;
    els.input.disabled = full;
    els.add.disabled = full;
    els.input.placeholder = full ? 'Fila completa' : 'Nueva tarea…';
    els.hint.hidden = !full;

    renderCurrent();
}

/* ---------- Cambios ---------- */

function commit() {
    saveJSON(STORAGE_KEY, tasks);
    render();
    document.dispatchEvent(new CustomEvent('tasks:change', {
        detail: {
            tasks: tasks.map(function (t) { return { id: t.id, text: t.text }; }),
            current: tasks.length > 0 ? tasks[0].text : null
        }
    }));
}

function addTask(rawText) {
    const text = cleanText(rawText);
    if (text === '' || tasks.length >= MAX_TASKS) return false;
    tasks.push({ id: newId(), text: text });
    commit();
    return true;
}

// Saca una tarea de la fila (sin guardar ni dibujar) y recuerda dónde estaba
function detach(id) {
    const index = tasks.findIndex(function (t) { return t.id === id; });
    if (index === -1) return null;
    const task = tasks.splice(index, 1)[0];
    return { task: task, index: index };
}

// Devuelve una tarea a la fila en su lugar (o al final si ya no cabe ahí)
function insertTask(task, pos) {
    if (tasks.length >= MAX_TASKS) return false;
    tasks.splice(Math.min(pos, tasks.length), 0, { id: task.id, text: task.text });
    commit();
    return true;
}

function focusFirstDone(viaKeyboard) {
    if (!viaKeyboard) return;
    const target = els.list.querySelector('button[data-action="done"]');
    if (target) target.focus();
}

function completeTask(id) {
    const found = detach(id);
    if (!found) return;
    recordCompleted(found.task, found.index);
    commit();
    showToast('Tarea completada', 'Deshacer', function (viaKeyboard) {
        if (undoCompleted(found.task.id)) {
            focusFirstDone(viaKeyboard);
        } else {
            showToast(FULL_MESSAGE);
        }
    });
}

function deleteTask(id) {
    const found = detach(id);
    if (!found) return;
    commit();
    showToast('Tarea eliminada', 'Deshacer', function (viaKeyboard) {
        if (insertTask(found.task, found.index)) {
            focusFirstDone(viaKeyboard);
        } else {
            showToast(FULL_MESSAGE);
        }
    });
}

function moveTask(id, delta) {
    const from = tasks.findIndex(function (t) { return t.id === id; });
    const to = from + delta;
    if (from === -1 || to < 0 || to >= tasks.length) return;
    const moved = tasks.splice(from, 1)[0];
    tasks.splice(to, 0, moved);
    commit();
}

// La lista se reconstruye en cada cambio; con teclado se devuelve el foco
// al botón que se usó (o a uno cercano) para no obligar a tabular de nuevo.
function restoreFocus(id, action) {
    let target = null;

    if (action === 'up' || action === 'down') {
        const other = action === 'up' ? 'down' : 'up';
        const li = Array.prototype.find.call(els.list.children, function (el) {
            return el.dataset.id === id;
        });
        if (li) {
            target = li.querySelector('button[data-action="' + action + '"]:not(:disabled)') ||
                li.querySelector('button[data-action="' + other + '"]:not(:disabled)') ||
                li.querySelector('button[data-action="done"]');
        }
    }

    if (!target) {
        target = els.list.querySelector('button[data-action="done"]') ||
            (els.input.disabled ? null : els.input);
    }
    if (target) target.focus();
}

/* ---------- API pública ---------- */

export function getCurrentTask() {
    return tasks.length > 0 ? tasks[0].text : null;
}

export function getTasks() {
    return tasks.map(function (t) { return { id: t.id, text: t.text }; });
}

// Usadas por el cierre del día para editar la fila de mañana
export function moveTaskById(id, delta) {
    moveTask(id, delta);
}

export function deleteTaskById(id) {
    deleteTask(id);
}

export function addTaskText(text) {
    return addTask(text);
}

export function isQueueFull() {
    return tasks.length >= MAX_TASKS;
}

// Devuelve al lugar que tenía una tarea completada y la quita del Registro.
// Devuelve false si la fila está completa o la tarea ya no está en el registro.
export function undoCompleted(id) {
    if (tasks.length >= MAX_TASKS) return false;
    const entry = takeCompleted(id);
    if (!entry) return false;
    return insertTask({ id: entry.id, text: entry.text }, entry.pos);
}

export function initTasks() {
    els = {
        list: document.getElementById('queue-list'),
        form: document.getElementById('task-form'),
        input: document.getElementById('task-input'),
        add: document.getElementById('task-add'),
        hint: document.getElementById('queue-hint'),
        current: document.getElementById('current-task'),
        currentLabel: document.getElementById('current-task-label')
    };

    tasks = loadTasks();

    els.form.addEventListener('submit', function (event) {
        event.preventDefault();
        const added = addTask(els.input.value);
        // Se limpia el campo al añadir, o si solo había espacios en blanco
        if (added || els.input.value.trim() === '') {
            els.input.value = '';
        }
    });

    // Un solo manejador para todos los botones de la lista
    els.list.addEventListener('click', function (event) {
        const btn = event.target.closest('button[data-action]');
        if (!btn) return;
        const item = btn.closest('li[data-id]');
        if (!item) return;
        const id = item.dataset.id;
        const action = btn.dataset.action;
        const viaKeyboard = event.detail === 0; // Enter o Espacio, no ratón ni toque

        switch (action) {
            case 'done':
                completeTask(id);
                break;
            case 'remove':
                deleteTask(id);
                break;
            case 'up':
                moveTask(id, -1);
                break;
            case 'down':
                moveTask(id, 1);
                break;
        }

        if (viaKeyboard) restoreFocus(id, action);
    });

    // Durante los descansos el rótulo pasa a "Siguiente tarea"
    document.addEventListener('ultradian:phasechange', function (event) {
        onBreak = event.detail.phase !== 'focus';
        renderCurrent();
    });

    render();
}
