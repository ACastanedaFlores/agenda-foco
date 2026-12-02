/* ============================================================
   Aviso breve — un mensaje discreto con acción opcional
   (por ejemplo "Tarea completada · Deshacer"). Desaparece solo.
   ============================================================ */

const VISIBLE_MS = 6000;

let els = null;
let timer = null;
let pendingAction = null;

function hideToast() {
    if (timer !== null) {
        clearTimeout(timer);
        timer = null;
    }
    pendingAction = null;
    if (els) els.box.hidden = true;
}

// onAction recibe true si el botón se activó con teclado
export function showToast(message, actionLabel, onAction) {
    if (!els) return;
    if (timer !== null) clearTimeout(timer);

    els.text.textContent = message;
    if (actionLabel && onAction) {
        els.action.textContent = actionLabel;
        els.action.hidden = false;
        pendingAction = onAction;
    } else {
        els.action.hidden = true;
        pendingAction = null;
    }

    els.box.hidden = false;
    timer = setTimeout(hideToast, VISIBLE_MS);
}

export function initToast() {
    els = {
        box: document.getElementById('toast'),
        text: document.getElementById('toast-text'),
        action: document.getElementById('toast-action')
    };

    els.action.addEventListener('click', function (event) {
        const fn = pendingAction;
        const viaKeyboard = event.detail === 0;
        hideToast();
        if (fn) fn(viaKeyboard);
    });
}
