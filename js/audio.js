/* ============================================================
   Audio — melodías suaves con Web Audio API
   ============================================================ */

// Melodías por fase (frecuencias en Hz)
const CHIMES = {
    focus: [392.00, 523.25],
    short: [523.25, 392.00],
    active: [440.00, 523.25, 659.25]
};

let audioCtx = null;
let soundOn = true;
let habitSoundOn = false;   // el sonido al marcar un hábito empieza apagado

export function setSoundEnabled(value) {
    soundOn = Boolean(value);
}

export function isSoundEnabled() {
    return soundOn;
}

export function setHabitSoundEnabled(value) {
    habitSoundOn = Boolean(value);
}

// Crea o reanuda el AudioContext. Debe llamarse desde un gesto del usuario.
export function ensureAudio() {
    if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    return audioCtx;
}

function playNote(freq, startAt, duration, peak) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;

    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(peak, startAt + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(startAt);
    osc.stop(startAt + duration + 0.05);
}

// Reproduce la melodía de la fase que comienza
export function playChime(phaseId) {
    if (!soundOn) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const notes = CHIMES[phaseId] || [];
    const now = ctx.currentTime + 0.02;
    notes.forEach(function (freq, i) {
        playNote(freq, now + i * 0.32, 1.1, 0.07);
    });
}

// Una sola nota breve y suave al marcar un hábito (si está activado en Ajustes)
export function playHabitTick() {
    if (!habitSoundOn) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    playNote(659.25, ctx.currentTime + 0.01, 0.35, 0.04);
}
