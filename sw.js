/* ============================================================
   Service worker — la app funciona sin conexión

   Estrategia: red primero, caché de respaldo.
   - Con conexión siempre se sirve la versión más reciente
     (se revalida con el servidor, sin quedarse con copias viejas).
   - Sin conexión, o si la red tarda más de NETWORK_TIMEOUT_MS,
     se usa la copia guardada.
   - Si la red falla o tarda, durante DEGRADED_MS las siguientes
     peticiones se sirven al instante desde la copia (y se
     actualizan en segundo plano). Así una red lenta no hace
     esperar archivo por archivo.

   Todas las rutas son relativas al lugar donde vive este archivo,
   así que funciona igual en cualquier carpeta o repositorio de
   GitHub Pages.

   Cuándo subir CACHE_NAME (agenda-v4 -> agenda-v5): solo si añades
   o quitas archivos de la lista ASSETS. Para cambiar el contenido
   de un archivo existente no hace falta.
   ============================================================ */

const CACHE_NAME = 'agenda-v4';
const NETWORK_TIMEOUT_MS = 4000;
const DEGRADED_MS = 10000;
const BACKGROUND_TIMEOUT_MS = 8000;

const ASSETS = [
    './',
    'index.html',
    'manifest.webmanifest',
    'css/tokens.css',
    'css/base.css',
    'css/components.css',
    'css/views.css',
    'js/main.js',
    'js/audio.js',
    'js/timer.js',
    'js/storage.js',
    'js/tasks.js',
    'js/streak.js',
    'js/habits.js',
    'js/pwa.js',
    'js/nav.js',
    'js/toast.js',
    'js/history.js',
    'js/log.js',
    'js/settings.js',
    'js/focus.js',
    'js/ideas.js',
    'js/wakelock.js',
    'js/format.js',
    'js/daystats.js',
    'js/closing.js',
    'js/weekly.js',
    'icons/icon.svg',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/icon-maskable-512.png',
    'icons/apple-touch-icon.png'
];

// Hasta este momento (ms) se prefiere la copia guardada
let degradedUntil = 0;

function assetUrl(path) {
    return new URL(path, self.registration.scope).href;
}

/* ---------- Instalación: guarda todos los archivos de la app ---------- */

self.addEventListener('install', function (event) {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(function (cache) {
                // cache: 'reload' evita copiar versiones viejas de la caché HTTP del navegador
                return cache.addAll(ASSETS.map(function (path) {
                    return new Request(assetUrl(path), { cache: 'reload' });
                }));
            })
            .then(function () {
                return self.skipWaiting();
            })
    );
});

/* ---------- Activación: borra cachés de versiones anteriores ---------- */

self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys()
            .then(function (names) {
                return Promise.all(names
                    .filter(function (name) {
                        return name.indexOf('agenda-') === 0 && name !== CACHE_NAME;
                    })
                    .map(function (name) {
                        return caches.delete(name);
                    }));
            })
            .then(function () {
                return self.clients.claim();
            })
    );
});

/* ---------- Peticiones ---------- */

function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
        const timer = setTimeout(function () {
            reject(new Error('timeout'));
        }, ms);
        promise.then(
            function (value) { clearTimeout(timer); resolve(value); },
            function (error) { clearTimeout(timer); reject(error); }
        );
    });
}

// Pide el archivo al servidor (revalidando) y guarda una copia.
// Si la respuesta tarda más que el límite, la copia se guarda igual al llegar.
function fromNetwork(request) {
    return fetch(request, { cache: 'no-cache' }).then(function (response) {
        if (response.status >= 500) {
            throw new Error('server ' + response.status);
        }
        if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(function (cache) {
                return cache.put(request, copy);
            });
        }
        return response;
    });
}

async function findCached(cache, request) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;

    // Navegación sin copia exacta: se entrega la pantalla principal
    if (request.mode === 'navigate') {
        return cache.match(assetUrl('index.html'));
    }
    return undefined;
}

async function respond(event) {
    const request = event.request;
    const cache = await caches.open(CACHE_NAME);

    // Red lenta o caída detectada hace poco: copia al instante y se actualiza detrás
    if (Date.now() < degradedUntil) {
        const cached = await findCached(cache, request);
        if (cached) {
            // El límite evita que una red colgada retenga a este service worker
            // y retrase su reemplazo cuando haya una versión nueva
            event.waitUntil(
                withTimeout(fromNetwork(request), BACKGROUND_TIMEOUT_MS).then(
                    function () { degradedUntil = 0; },
                    function () { /* sigue sin red: no pasa nada */ }
                )
            );
            return cached;
        }
    }

    try {
        const response = await withTimeout(fromNetwork(request), NETWORK_TIMEOUT_MS);
        degradedUntil = 0;
        return response;
    } catch (error) {
        degradedUntil = Date.now() + DEGRADED_MS;
        const cached = await findCached(cache, request);
        return cached || Response.error();
    }
}

self.addEventListener('fetch', function (event) {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    event.respondWith(respond(event));
});