/* ============================================================
   PWA — registro del service worker (silencioso, sin avisos)
   ============================================================ */

export function registerServiceWorker() {
    // Requiere HTTPS o localhost
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return;

    // sw.js vive en la raíz; la ruta se calcula desde este archivo (js/pwa.js)
    const swUrl = new URL('../sw.js', import.meta.url).href;

    function register() {
        navigator.serviceWorker.register(swUrl).catch(function () {
            // Sin service worker la app sigue funcionando, solo que sin modo offline
        });
    }

    if (document.readyState === 'complete') {
        register();
    } else {
        window.addEventListener('load', register, { once: true });
    }
}