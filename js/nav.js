/* ============================================================
   Navegación — barra inferior (Hoy · Registro · Ajustes)
   Las tres vistas viven en la misma página: al cambiar de pestaña
   solo se ocultan, así el temporizador sigue corriendo.
   Emite 'nav:change' { view }.
   ============================================================ */

export function initNav() {
    const bar = document.getElementById('tabbar');
    const buttons = bar.querySelectorAll('button[data-view]');
    const views = document.querySelectorAll('.view');

    function show(name) {
        views.forEach(function (view) {
            view.hidden = view.dataset.view !== name;
        });
        buttons.forEach(function (btn) {
            if (btn.dataset.view === name) {
                btn.setAttribute('aria-current', 'page');
            } else {
                btn.removeAttribute('aria-current');
            }
        });
        window.scrollTo(0, 0);
        document.dispatchEvent(new CustomEvent('nav:change', { detail: { view: name } }));
    }

    buttons.forEach(function (btn) {
        btn.addEventListener('click', function () {
            show(btn.dataset.view);
        });
    });

    show('today');
}
