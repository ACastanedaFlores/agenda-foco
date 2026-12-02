/* ============================================================
   Enfoque — modo foco, intención del bloque y sugerencias de descanso

   - Modo foco: mientras corre un bloque de trabajo profundo solo se
     ven el temporizador, la tarea, la intención y los controles.
     Se activa solo al iniciar y se sale al pausar, reiniciar o terminar.
   - Intención: una frase opcional ("terminar el borrador"). Se guarda
     en la clave 'intent' y se limpia cuando el bloque termina completo.
   - Sugerencias: una línea tranquila durante los descansos.
   Escucha 'ultradian:phasechange' y 'ultradian:blockdone'.
   ============================================================ */

import { loadJSON, saveJSON } from './storage.js';
import { focusOn } from './history.js';
import { dateKey } from './streak.js';
import { getTimerState } from './timer.js';

const INTENT_KEY = 'intent';
const MAX_INTENT = 80;

// Se elige una por descanso según los bloques del día, sin aleatoriedad
const BREAK_TIPS = {
    short: [
        'Mira a lo lejos unos segundos.',
        'Toma agua.',
        'Estira cuello y hombros.',
        'Respira lento tres veces.'
    ],
    active: [
        'Camina sin el teléfono en la mano.',
        'Meditación productiva: camina pensando en un solo problema de tu tarea, sin música ni pantalla. Si la mente se va, vuelve a él.',
        'Sal a que te dé la luz natural.',
        'Camina y deja que la mente divague sin juzgarla.'
    ]
};

let els = null;
let intent = '';
let phase = 'focus';
let status = 'idle';

function cleanIntent(text) {
    return String(text).replace(/\s+/g, ' ').trim().slice(0, MAX_INTENT);
}

function loadIntent() {
    const raw = loadJSON(INTENT_KEY, '');
    return typeof raw === 'string' ? cleanIntent(raw) : '';
}

function pickTip(phaseId) {
    const list = BREAK_TIPS[phaseId];
    if (!list) return '';
    const blocks = focusOn(dateKey(new Date())).blocks;
    return list[blocks % list.length];
}

function render() {
    const inFocus = phase === 'focus' && status === 'running';
    const onBreak = phase !== 'focus' && status !== 'idle';

    document.body.dataset.focus = String(inFocus);

    // Durante el bloque la intención se lee; fuera de él se puede escribir
    els.box.hidden = inFocus;
    els.shown.hidden = !(inFocus && intent !== '');
    els.shown.textContent = intent !== '' ? 'Intención: ' + intent : '';
    els.input.placeholder = phase === 'focus'
        ? 'Intención del bloque (opcional)'
        : 'Intención del próximo bloque (opcional)';

    els.tip.hidden = !onBreak;
    els.tip.textContent = onBreak ? pickTip(phase) : '';
}

export function initFocus() {
    els = {
        box: document.getElementById('intent-box'),
        input: document.getElementById('intent-input'),
        shown: document.getElementById('intent-shown'),
        tip: document.getElementById('break-tip')
    };

    intent = loadIntent();
    els.input.value = intent;

    els.input.addEventListener('input', function () {
        intent = cleanIntent(els.input.value);
        saveJSON(INTENT_KEY, intent);
    });

    document.addEventListener('ultradian:phasechange', function (event) {
        phase = event.detail.phase;
        status = event.detail.status;
        render();
    });

    // El bloque terminó completo: la intención ya cumplió su función
    document.addEventListener('ultradian:blockdone', function () {
        intent = '';
        els.input.value = '';
        saveJSON(INTENT_KEY, '');
    });

    const current = getTimerState();
    phase = current.phase;
    status = current.status;
    render();
}
