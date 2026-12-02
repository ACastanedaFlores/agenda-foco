/* ============================================================
   Respaldo — exportar e importar todos los datos (archivo JSON)

   Formato: { format: 'agenda-foco-backup', version: 1,
              exportedAt: ISO, data: { clave: valor } }
   Importar reemplaza los datos de este dispositivo, pide
   confirmación y recarga la app al terminar.
   ============================================================ */

import { BACKUP_KEYS, exportAll, replaceAll } from './storage.js';
import { dateKey } from './streak.js';

const FORMAT = 'agenda-foco-backup';
const VERSION = 1;
const MAX_BYTES = 2 * 1024 * 1024;

const isArray = function (v) { return Array.isArray(v); };
const isObject = function (v) { return v !== null && typeof v === 'object' && !Array.isArray(v); };
const isString = function (v) { return typeof v === 'string'; };

const CHECKS = {
    'tasks': isArray,
    'habits': isArray,
    'days': isObject,
    'rest-weekdays': isArray,
    'since': isString,
    'done-tasks': isObject,
    'blocks': isObject,
    'settings': isObject
};

let els = null;
let pending = null;   // datos validados, a la espera de confirmación

/* ---------- Mensajes ---------- */

function showStatus(text) {
    els.status.textContent = text;
    els.status.hidden = text === '';
}

function showConfirm(visible) {
    els.confirm.hidden = !visible;
    els.cancel.hidden = !visible;
}

function clearPending() {
    pending = null;
    showConfirm(false);
}

/* ---------- Validación ---------- */

// Devuelve { data, exportedAt } o { error }
function parseBackup(text) {
    let parsed;
    try {
        parsed = JSON.parse(text);
    } catch (err) {
        return { error: 'El archivo no es un respaldo válido.' };
    }

    if (!isObject(parsed) || parsed.format !== FORMAT || !isObject(parsed.data)) {
        return { error: 'El archivo no es un respaldo de Agenda · Foco.' };
    }
    if (parsed.version !== VERSION) {
        return { error: 'Este respaldo es de una versión que esta app no reconoce.' };
    }

    const data = {};
    BACKUP_KEYS.forEach(function (key) {
        if (Object.prototype.hasOwnProperty.call(parsed.data, key) &&
            CHECKS[key](parsed.data[key])) {
            data[key] = parsed.data[key];
        }
    });

    if (Object.keys(data).length === 0) {
        return { error: 'El respaldo no contiene datos de la app.' };
    }
    return { data: data, exportedAt: parsed.exportedAt };
}

function describeDate(iso) {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? 'sin fecha' : dateKey(date);
}

/* ---------- Acciones ---------- */

function exportBackup() {
    clearPending();
    const payload = {
        format: FORMAT,
        version: VERSION,
        exportedAt: new Date().toISOString(),
        data: exportAll()
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = 'agenda-foco-respaldo-' + dateKey(new Date()) + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);

    showStatus('Respaldo descargado.');
}

async function chooseFile() {
    const file = els.file.files && els.file.files[0];
    els.file.value = ''; // permite elegir de nuevo el mismo archivo
    clearPending();
    if (!file) return;

    if (file.size > MAX_BYTES) {
        showStatus('El archivo es demasiado grande para ser un respaldo.');
        return;
    }

    let text;
    try {
        text = await file.text();
    } catch (err) {
        showStatus('No se pudo leer el archivo.');
        return;
    }

    const result = parseBackup(text);
    if (result.error) {
        showStatus(result.error);
        return;
    }

    pending = result.data;
    showStatus('Respaldo del ' + describeDate(result.exportedAt) +
        '. Reemplazará los datos actuales de este dispositivo.');
    showConfirm(true);
    els.confirm.focus();
}

function applyImport() {
    if (!pending) return;
    const ok = replaceAll(pending);
    clearPending();

    if (!ok) {
        showStatus('No se pudo guardar: el almacenamiento del navegador está bloqueado. Tus datos no cambiaron.');
        return;
    }
    showStatus('Respaldo restaurado. Recargando…');
    setTimeout(function () { window.location.reload(); }, 600);
}

/* ---------- Inicio ---------- */

export function initBackup() {
    els = {
        export: document.getElementById('backup-export'),
        import: document.getElementById('backup-import'),
        file: document.getElementById('backup-file'),
        status: document.getElementById('backup-status'),
        confirm: document.getElementById('backup-confirm'),
        cancel: document.getElementById('backup-cancel')
    };

    els.export.addEventListener('click', exportBackup);
    els.import.addEventListener('click', function () {
        els.file.click();
    });
    els.file.addEventListener('change', chooseFile);
    els.confirm.addEventListener('click', applyImport);
    els.cancel.addEventListener('click', function () {
        clearPending();
        showStatus('');
        els.import.focus();
    });
}
