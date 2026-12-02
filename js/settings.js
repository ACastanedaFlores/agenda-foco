/* ============================================================
   Ajustes — sonidos y respaldo (exportar / importar)
   Los ajustes de descanso y la frase de identidad viven en habits.js
   (mismos ids).
   ============================================================ */

import { setSoundEnabled, setHabitSoundEnabled } from './audio.js';
import { loadJSON, saveJSON, removeJSON } from './storage.js';
import { dateKey } from './streak.js';

const SOUND_KEY = 'sound';
const HABIT_SOUND_KEY = 'habit-sound';

// Todo lo que se guarda en un respaldo, y el tipo que debe tener cada dato
const BACKUP_SHAPES = {
    'tasks': 'array',
    'habits': 'array',
    'days': 'object',
    'rest-weekdays': 'array',
    'since': 'string',
    'done-tasks': 'array',
    'focus-log': 'object',
    'sound': 'boolean',
    'keep-awake': 'boolean',
    'ideas': 'array',
    'identity': 'string',
    'habit-sound': 'boolean',
    'closures': 'object',
    'weekly-reviews': 'object'
};
const BACKUP_KEYS = Object.keys(BACKUP_SHAPES);
const BACKUP_APP = 'agenda-foco';
const BACKUP_VERSION = 1;
const MAX_FILE_BYTES = 1000000;

let els = null;
let pending = null;   // datos del archivo elegido, a la espera de confirmación

/* ---------- Utilidades ---------- */

function typeOf(value) {
    if (Array.isArray(value)) return 'array';
    if (value === null) return 'null';
    return typeof value;
}

function setStatus(message) {
    els.status.textContent = message;
}

function hideConfirm() {
    pending = null;
    els.confirm.hidden = true;
    els.summary.textContent = '';
}

/* ---------- Exportar ---------- */

function buildBackup() {
    const data = {};
    BACKUP_KEYS.forEach(function (key) {
        const value = loadJSON(key, null);
        if (value !== null) data[key] = value;
    });
    return {
        app: BACKUP_APP,
        version: BACKUP_VERSION,
        exportedAt: new Date().toISOString(),
        data: data
    };
}

function exportBackup() {
    hideConfirm();
    const fileName = 'agenda-foco-' + dateKey(new Date()) + '.json';
    const blob = new Blob([JSON.stringify(buildBackup(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);

    setStatus('Respaldo listo: ' + fileName);
}

/* ---------- Importar ---------- */

// Devuelve { data } si el archivo es un respaldo válido, o { error }
function parseBackup(text) {
    let payload;
    try {
        payload = JSON.parse(text);
    } catch (err) {
        return { error: 'El archivo no se pudo leer como respaldo.' };
    }

    if (!payload || typeof payload !== 'object' || payload.app !== BACKUP_APP ||
        !payload.data || typeof payload.data !== 'object' || Array.isArray(payload.data)) {
        return { error: 'Este archivo no es un respaldo de Agenda · Foco.' };
    }
    if (payload.version !== BACKUP_VERSION) {
        return { error: 'Este respaldo es de una versión que no reconozco.' };
    }

    const data = {};
    for (let i = 0; i < BACKUP_KEYS.length; i++) {
        const key = BACKUP_KEYS[i];
        if (!Object.prototype.hasOwnProperty.call(payload.data, key)) continue;
        if (typeOf(payload.data[key]) !== BACKUP_SHAPES[key]) {
            return { error: 'El respaldo tiene datos dañados (' + key + ').' };
        }
        data[key] = payload.data[key];
    }
    if (Object.keys(data).length === 0) {
        return { error: 'El respaldo está vacío.' };
    }
    return { data: data, exportedAt: payload.exportedAt };
}

function describeBackup(result) {
    const data = result.data;
    const parts = [];
    parts.push((data.tasks ? data.tasks.length : 0) + ' en fila');
    parts.push((data.habits ? data.habits.length : 0) + ' hábitos');
    parts.push((data.days ? Object.keys(data.days).length : 0) + ' días de hábitos');

    const when = new Date(result.exportedAt);
    const dateText = Number.isNaN(when.getTime()) ? '' : ' del ' + dateKey(when);
    return 'Respaldo' + dateText + ': ' + parts.join(' · ') +
        '. Reemplazará los datos que tienes ahora.';
}

async function chooseFile(file) {
    hideConfirm();
    if (!file) return;

    if (file.size > MAX_FILE_BYTES) {
        setStatus('El archivo es demasiado grande para ser un respaldo.');
        return;
    }

    let text;
    try {
        text = await file.text();
    } catch (err) {
        setStatus('No se pudo abrir el archivo.');
        return;
    }

    const result = parseBackup(text);
    if (result.error) {
        setStatus(result.error);
        return;
    }

    pending = result;
    els.summary.textContent = describeBackup(result);
    els.confirm.hidden = false;
    setStatus('');
    els.apply.focus();
}

function applyImport() {
    if (!pending) return;
    const data = pending.data;
    let saved = true;

    // Lo que el respaldo no trae se borra, para no mezclar datos de dos orígenes
    BACKUP_KEYS.forEach(function (key) {
        if (Object.prototype.hasOwnProperty.call(data, key)) {
            if (!saveJSON(key, data[key])) saved = false;
        } else {
            removeJSON(key);
        }
    });

    if (!saved) {
        setStatus('No se pudo guardar en este navegador. Tus datos no cambiaron.');
        hideConfirm();
        return;
    }

    // Se recarga para que todos los módulos lean los datos nuevos
    window.location.reload();
}

/* ---------- Inicio ---------- */

export function initSettings() {
    els = {
        sound: document.getElementById('sound-switch'),
        habitSound: document.getElementById('habit-sound-switch'),
        exportBtn: document.getElementById('btn-export'),
        importBtn: document.getElementById('btn-import'),
        file: document.getElementById('import-file'),
        confirm: document.getElementById('import-confirm'),
        summary: document.getElementById('import-summary'),
        apply: document.getElementById('import-apply'),
        cancel: document.getElementById('import-cancel'),
        status: document.getElementById('backup-status')
    };

    // Sonido: ahora se recuerda entre sesiones
    const soundOn = loadJSON(SOUND_KEY, true) !== false;
    els.sound.checked = soundOn;
    setSoundEnabled(soundOn);
    els.sound.addEventListener('change', function () {
        setSoundEnabled(els.sound.checked);
        saveJSON(SOUND_KEY, els.sound.checked);
    });

    // Sonido suave al marcar un hábito: apagado por defecto
    const habitSoundOn = loadJSON(HABIT_SOUND_KEY, false) === true;
    els.habitSound.checked = habitSoundOn;
    setHabitSoundEnabled(habitSoundOn);
    els.habitSound.addEventListener('change', function () {
        setHabitSoundEnabled(els.habitSound.checked);
        saveJSON(HABIT_SOUND_KEY, els.habitSound.checked);
    });

    // Respaldo
    els.exportBtn.addEventListener('click', exportBackup);
    els.importBtn.addEventListener('click', function () {
        setStatus('');
        els.file.click();
    });
    els.file.addEventListener('change', function () {
        const file = els.file.files && els.file.files[0];
        els.file.value = '';   // permite elegir el mismo archivo otra vez
        chooseFile(file);
    });
    els.apply.addEventListener('click', applyImport);
    els.cancel.addEventListener('click', function () {
        hideConfirm();
        setStatus('Importación cancelada. No cambió nada.');
        els.importBtn.focus();
    });
}
