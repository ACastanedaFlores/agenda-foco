/* ============================================================
   Bandeja de ideas — anota una distracción sin salir del bloque
   - Botón "+ Idea" en Hoy (también en modo foco).
   - La lista se ve y se limpia desde el Registro.
   Guarda en la clave 'ideas': [{ id, text, at }], la más nueva primero.
   Emite 'ideas:change'.
   ============================================================ */

import { loadJSON, saveJSON } from './storage.js';
import { showToast } from './toast.js';

const STORAGE_KEY = 'ideas';
export const MAX_IDEAS = 50;
const MAX_LENGTH = 120;

let ideas = [];
let els = null;

/* ---------- Utilidades ---------- */

function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function cleanText(text) {
    return String(text).replace(/\s+/g, ' ').trim().slice(0, MAX_LENGTH);
}

function loadIdeas() {
    const raw = loadJSON(STORAGE_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw
        .filter(function (i) {
            return i && typeof i.text === 'string' && cleanText(i.text) !== '';
        })
        .map(function (i) {
            return {
                id: typeof i.id === 'string' && i.id ? i.id : newId(),
                text: cleanText(i.text),
                at: Number.isFinite(i.at) ? i.at : 0
            };
        })
        .slice(0, MAX_IDEAS);
}

/* ---------- Render ---------- */

function render() {
    els.list.replaceChildren();

    if (ideas.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'ideas__item ideas__item--empty';
        empty.textContent = 'Sin ideas guardadas.';
        els.list.appendChild(empty);
        return;
    }

    ideas.forEach(function (idea) {
        const li = document.createElement('li');
        li.className = 'ideas__item';
        li.dataset.id = idea.id;

        const text = document.createElement('span');
        text.className = 'ideas__text';
        text.textContent = idea.text;

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'link-btn';
        remove.dataset.action = 'remove';
        remove.textContent = 'Quitar';
        remove.setAttribute('aria-label', 'Quitar idea: ' + idea.text);

        li.appendChild(text);
        li.appendChild(remove);
        els.list.appendChild(li);
    });
}

/* ---------- Cambios ---------- */

function commit() {
    saveJSON(STORAGE_KEY, ideas);
    render();
    document.dispatchEvent(new CustomEvent('ideas:change', {
        detail: { count: ideas.length }
    }));
}

function addIdea(rawText) {
    const text = cleanText(rawText);
    if (text === '') return false;
    if (ideas.length >= MAX_IDEAS) {
        showToast('Bandeja llena. Quita alguna idea en el Registro.');
        return false;
    }
    ideas.unshift({ id: newId(), text: text, at: Date.now() });
    commit();
    return true;
}

function removeIdea(id) {
    const index = ideas.findIndex(function (i) { return i.id === id; });
    if (index === -1) return;
    const removed = ideas.splice(index, 1)[0];
    commit();
    showToast('Idea quitada', 'Deshacer', function () {
        if (ideas.length >= MAX_IDEAS) return;
        ideas.splice(Math.min(index, ideas.length), 0, removed);
        commit();
    });
}

/* ---------- Acceso desde el cierre del día ---------- */

export function getIdeas() {
    return ideas.map(function (i) { return { id: i.id, text: i.text, at: i.at }; });
}

// Quita una idea sin aviso (se usa al pasarla a la fila) y la devuelve
export function takeIdea(id) {
    const index = ideas.findIndex(function (i) { return i.id === id; });
    if (index === -1) return null;
    const taken = ideas.splice(index, 1)[0];
    commit();
    return taken;
}

// Descarta una idea con aviso y "Deshacer"
export function discardIdea(id) {
    removeIdea(id);
}

/* ---------- Formulario rápido ---------- */

function openForm() {
    els.form.hidden = false;
    els.button.hidden = true;
    els.button.setAttribute('aria-expanded', 'true');
    els.input.focus();
}

function closeForm() {
    els.form.hidden = true;
    els.button.hidden = false;
    els.button.setAttribute('aria-expanded', 'false');
    els.input.value = '';
}

/* ---------- Inicio ---------- */

export function initIdeas() {
    els = {
        button: document.getElementById('btn-idea'),
        form: document.getElementById('idea-form'),
        input: document.getElementById('idea-input'),
        list: document.getElementById('ideas-list')
    };

    ideas = loadIdeas();

    els.button.addEventListener('click', openForm);

    els.form.addEventListener('submit', function (event) {
        event.preventDefault();
        const added = addIdea(els.input.value);
        closeForm();
        els.button.focus();
        if (added) showToast('Idea guardada');
    });

    // Escape cierra sin guardar y devuelve el foco al botón
    els.input.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            closeForm();
            els.button.focus();
        }
    });

    els.list.addEventListener('click', function (event) {
        const btn = event.target.closest('button[data-action="remove"]');
        const item = event.target.closest('li[data-id]');
        if (!btn || !item) return;

        const viaKeyboard = event.detail === 0;
        removeIdea(item.dataset.id);

        if (viaKeyboard) {
            const next = els.list.querySelector('button[data-action="remove"]');
            if (next) next.focus();
        }
    });

    render();
}
