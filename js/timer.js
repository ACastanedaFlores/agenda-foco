/* ============================================================
   Temporizador ultradiano 90/10/20
   ============================================================ */

import { ensureAudio, playChime } from './audio.js';

/* ---------- Configuración ---------- */

const PHASES = [
    { id: 'focus', label: 'Trabajo profundo', minutes: 90 },
    { id: 'short', label: 'Descanso corto', minutes: 10 },
    { id: 'active', label: 'Descanso activo', minutes: 20 }
];

// Los descansos arrancan solos al terminar el bloque anterior.
// El siguiente bloque de trabajo profundo espera a que tú lo inicies.
const AUTO_START_FOCUS = false;

const TICK_MS = 250;
const IDLE_TITLE = 'Agenda · Foco';

/* ---------- Estado ---------- */

const state = {
    index: 0,            // fase actual dentro de PHASES
    status: 'idle',      // 'idle' | 'running' | 'paused'
    remainingMs: PHASES[0].minutes * 60 * 1000,
    endAt: 0             // timestamp de fin (solo en 'running')
};

let els = null;        // referencias al DOM (se llenan en initTimer)
let intervalId = null;
let lastProgress = 0;

/* ---------- Utilidades ---------- */

function phaseMs(index) {
    return PHASES[index].minutes * 60 * 1000;
}

function pad(n) {
    return n < 10 ? '0' + n : String(n);
}

function formatTime(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    return pad(Math.floor(totalSec / 60)) + ':' + pad(totalSec % 60);
}

function currentRemaining() {
    if (state.status === 'running') {
        return Math.max(0, state.endAt - Date.now());
    }
    return state.remainingMs;
}

/* ---------- Render ---------- */

function render() {
    const phase = PHASES[state.index];
    const total = phaseMs(state.index);
    const remaining = currentRemaining();
    const minutesLeft = Math.ceil(Math.max(0, remaining) / 60000);

    els.block.dataset.phase = phase.id;
    els.block.dataset.status = state.status;
    els.label.textContent = phase.label;
    els.timer.textContent = formatTime(remaining);

    const progress = (1 - remaining / total) * 100;
    if (progress < lastProgress) {
        // Cambio de fase o reinicio: la barra vuelve a cero sin animar hacia atrás
        els.bar.style.transition = 'none';
        els.bar.style.width = progress.toFixed(2) + '%';
        void els.bar.offsetWidth;
        els.bar.style.transition = '';
    } else {
        els.bar.style.width = progress.toFixed(2) + '%';
    }
    lastProgress = progress;

    els.start.textContent = state.status === 'paused' ? 'Reanudar' : 'Iniciar';
    els.start.disabled = state.status === 'running';
    els.pause.disabled = state.status !== 'running';
    els.reset.disabled = state.status === 'idle' && remaining === total;

    els.steps.forEach(function (step) {
        if (step.dataset.phase === phase.id) {
            step.setAttribute('aria-current', 'step');
        } else {
            step.removeAttribute('aria-current');
        }
    });

    if (state.status === 'idle') {
        document.title = IDLE_TITLE;
    } else {
        document.title = minutesLeft + ' min · ' + phase.label +
            (state.status === 'paused' ? ' (en pausa)' : '');
    }
}

/* ---------- Control del temporizador ---------- */

function startLoop() {
    stopLoop();
    intervalId = setInterval(tick, TICK_MS);
}

function stopLoop() {
    if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
    }
}

function emitPhaseChange() {
    document.dispatchEvent(new CustomEvent('ultradian:phasechange', {
        detail: { phase: PHASES[state.index].id, status: state.status }
    }));
}

function start() {
    ensureAudio(); // se crea/reanuda con un gesto del usuario
    state.endAt = Date.now() + state.remainingMs;
    state.status = 'running';
    startLoop();
    render();
    emitPhaseChange();
}

function pause() {
    if (state.status !== 'running') return;
    state.remainingMs = currentRemaining();
    state.status = 'paused';
    stopLoop();
    render();
    emitPhaseChange();
}

function reset() {
    stopLoop();
    state.status = 'idle';
    state.remainingMs = phaseMs(state.index);
    render();
    emitPhaseChange();
}

function advance() {
    // Un bloque de trabajo profundo que termina completo se registra
    const finished = PHASES[state.index];
    if (finished.id === 'focus') {
        document.dispatchEvent(new CustomEvent('ultradian:blockdone', {
            detail: { minutes: finished.minutes }
        }));
    }

    state.index = (state.index + 1) % PHASES.length;
    state.remainingMs = phaseMs(state.index);
    playChime(PHASES[state.index].id);

    const autoStart = PHASES[state.index].id !== 'focus' || AUTO_START_FOCUS;
    if (autoStart) {
        state.endAt = Date.now() + state.remainingMs;
        state.status = 'running';
        startLoop();
    } else {
        state.status = 'idle';
        stopLoop();
    }
    render();
    emitPhaseChange();
}

function tick() {
    if (state.status !== 'running') return;
    if (currentRemaining() <= 0) {
        advance();
    } else {
        render();
    }
}

/* ---------- API pública ---------- */

// Estado actual, para que otros módulos lo consulten
export function getTimerState() {
    return {
        phase: PHASES[state.index].id,
        status: state.status,
        remainingMs: currentRemaining()
    };
}

export function initTimer() {
    els = {
        block: document.getElementById('active-block'),
        label: document.getElementById('phase-label'),
        timer: document.getElementById('timer'),
        bar: document.getElementById('progress-bar'),
        start: document.getElementById('btn-start'),
        pause: document.getElementById('btn-pause'),
        reset: document.getElementById('btn-reset'),
        steps: document.querySelectorAll('.cycle__step')
    };

    els.start.addEventListener('click', start);
    els.pause.addEventListener('click', pause);
    els.reset.addEventListener('click', reset);

    // Al volver a la pestaña, sincroniza de inmediato con el reloj real
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) tick();
    });

    render();
}