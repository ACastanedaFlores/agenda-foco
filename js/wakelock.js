/* ============================================================
   Pantalla encendida — Wake Lock durante el bloque de trabajo profundo
   - Solo mientras corre un bloque de enfoque (no en descansos ni pausas).
   - Se puede apagar en Ajustes (clave 'keep-awake', activada por defecto).
   - Si el navegador no lo permite, el interruptor se desactiva y la
     app funciona igual.
   - El navegador suelta el bloqueo al ocultar la pestaña: se vuelve a
     pedir al regresar.
   ============================================================ */

import { loadJSON, saveJSON } from './storage.js';

const STORAGE_KEY = 'keep-awake';

let els = null;
let supported = false;
let enabled = true;     // preferencia del usuario
let wanted = false;     // ¿hay un bloque de enfoque corriendo?
let sentinel = null;    // bloqueo activo
let requesting = false; // hay una petición en curso

async function acquire() {
    if (!supported || !enabled || !wanted || sentinel || requesting || document.hidden) return;

    requesting = true;
    try {
        const lock = await navigator.wakeLock.request('screen');
        // Mientras se pedía, pudo cambiar la situación
        if (!enabled || !wanted) {
            lock.release().catch(function () { });
            return;
        }
        sentinel = lock;
        lock.addEventListener('release', function () {
            if (sentinel === lock) sentinel = null;
        });
    } catch (err) {
        // Batería baja, permiso denegado, etc.: la app sigue sin el bloqueo
    } finally {
        requesting = false;
    }
}

function release() {
    if (!sentinel) return;
    const lock = sentinel;
    sentinel = null;
    lock.release().catch(function () { });
}

function sync() {
    if (enabled && wanted) {
        acquire();
    } else {
        release();
    }
}

export function initWakeLock() {
    els = {
        toggle: document.getElementById('awake-switch'),
        hint: document.getElementById('awake-hint')
    };

    supported = 'wakeLock' in navigator && Boolean(navigator.wakeLock);
    enabled = loadJSON(STORAGE_KEY, true) !== false;
    els.toggle.checked = enabled;

    if (!supported) {
        els.toggle.disabled = true;
        els.hint.textContent = 'Este navegador no permite mantener la pantalla encendida.';
    }

    els.toggle.addEventListener('change', function () {
        enabled = els.toggle.checked;
        saveJSON(STORAGE_KEY, enabled);
        sync();
    });

    document.addEventListener('ultradian:phasechange', function (event) {
        wanted = event.detail.phase === 'focus' && event.detail.status === 'running';
        sync();
    });

    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) sync();
    });
}
