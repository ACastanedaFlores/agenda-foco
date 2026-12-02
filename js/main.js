/* ============================================================
   Punto de entrada — conecta los módulos de la app
   ============================================================ */

import { initNav } from './nav.js';
import { initToast } from './toast.js';
import { initHistory } from './history.js';
import { initSettings } from './settings.js';
import { initTimer } from './timer.js';
import { initTasks } from './tasks.js';
import { initHabits } from './habits.js';
import { initLog } from './log.js';
import { initFocus } from './focus.js';
import { initIdeas } from './ideas.js';
import { initWakeLock } from './wakelock.js';
import { initClosing } from './closing.js';
import { initWeekly } from './weekly.js';
import { registerServiceWorker } from './pwa.js';

initNav();
initToast();
initHistory();
initSettings();
initTimer();
initTasks();
initHabits();
initFocus();
initIdeas();
initWakeLock();
initLog();
initClosing();
initWeekly();
registerServiceWorker();
