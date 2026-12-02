### ROL ###
Actúa como un experto programador Senior Frontend Engineer y experto en UX minimalista. Con manejo de HTML5, CSS3 (o Tailwind) y JavaScript Vanilla.

### FILOSOFÍA DEL PROYECTO ###
La filosofía de este proyecto es: [Reducir la fricción mental].
El objetivo principal de esta agenda no es que "hagas más cosas", sino que ejecutes sin desgaste psicológico. La mayoría de las aplicaciones comerciales fallan porque saturan al usuario con alertas rojas y listas interminables.

# Reemplazar "urgente" por "Orden de Ejecución (Prioridad)" #
[El problema] Cuando todo tiene la etiqueta de "urgente", la mente entra en modo de amenaza (estrés). Pierdes tiempo decidiendo por dónde empezar porque sientes que todo se está quemando.
[La solución] Eliminar la palabra "urgente" del sistema. Las tareas solo tienen una posición en la fila: 1º, 2º o 3º. La pregunta no es "¿Qué es lo más grave?", sino "¿Qué es lo único que voy a ejecutar en mi siguiente bloque de 90 minutos?". Si una tarea no entra hoy, simplemente no existe para tu cerebro hasta que le toque su bloque.

# Agendamiento en Bloques Ultradianos (Deep Work) #
[El problema] Las listas de tareas tradicionales (to-do lists) no tienen noción del tiempo real. Tienes 15 tareas anotadas, pero solo 4 horas libres. Eso genera frustración automática.
[La solución] La agenda debe ser un contenedor de bloques de tiempo. Cada bloque dura 90 minutos de trabajo concentrado + 10 minutos de descanso + 20 minutos de descanso activo/caminata. Cada bloque solo admite una (o máximo dos) tareas pequeñas que quepan dentro de ese tiempo.

# Racha Adaptativa (Resting streak) #
[El problema] Aplicaciones como Duolingo te castigan o te hacen sentir culpable si no cumples un día, obligándote a "congelar" la racha.
[La solución] En un sistema realista de alto rendimiento, el descanso planificado es parte del hábito. La racha no debe medirse como "días seguidos trabajando sin parar", sino como días seguidos cumpliendo con la planificación. Si tu plan del miércoles decía "Descanso total de programación", cumplir ese descanso mantiene y alimenta tu racha, en lugar de romperla.

------------

### DISEÑO VISUAL Y EXPERIENCIA DE USUARIO (UX) ###
La interfaz debe ser un refugio de calma mental: sobria, elegante y sin distracciones.

# Estética Notion / Dark Academia #
[Paleta de colores] Base sobria en tonos oscuros (grises profundos, negro mate) con acentos de luz muy suaves (blanco hueso o gris claro). Para categorizar o resaltar elementos específicos (como tarjetas, etiquetas o estados), se utilizarán tonos desaturados y oscuros (verde oliva, azul pizarra, berenjena u ocre apagado, entre otros) que mantengan la armonía sin fatigarte la vista ni romper el enfoque visual.

[Cero basura gamificada] Nada de barras de experiencia parpadeando, avatares, pop-ups celebrando con confeti ni sonidos estridentes. El único "premio" visual es ver la tarea tachada de manera limpia y sutil.

# La Pantalla Principal (Single Dashboard / Vista Unificada) #
Para no saltar entre múltiples pestañas o menús, la app se divide en tres secciones clave visibles de un vistazo:
1. [El Bloque Activo (Arriba)]: Un temporizador grande con tu ciclo de 90/10/20. Muestra únicamente la tarea que estás realizando en ese preciso instante.
2. [Cola de Espera (En medio)]: Las 2 o 3 cosas que vas a hacer después en el día, ordenadas de arriba a abajo. Nada más.
3. [Micro-Hábitos del Día (Abajo)]: Una lista tipo checkbox limpia para tus hábitos diarios (ej. Inglés, Duolingo, Estiramientos). Completarlos da un check verde sutil.

------------

### ESTRATEGIA Y DESARROLLO ###
Construiremos el PWA por piezas (modulación):
- [Módulo 1] El temporizador de bloques ultradianos (90 min trabajo / 10 min descanso / 20 min activo) con alarma sutil y manejo del estado.
- [Módulo 2] El administrador de tareas con persistencia en localStorage (para que nada se borre al cerrar la pestaña).
- [Módulo 3] El registro de hábitos diarios y la racha flexible.
- [Módulo 4] El manifiesto PWA (manifest.json y service-worker.js) para que puedas "Instalar" la página en tu laptop o teléfono como si fuera una app nativa, funcionando 100% offline.
- [Módulo 5] Profundizar el enfoque y los hábitos con ideas de *Deep Work* (Cal Newport) y *Atomic Habits* (James Clear), en cuatro sub-fases:

[5a · Navegación y registro]
[El problema] Con todo en una sola pantalla, la vista crece con cada función nueva y el "Hoy" deja de ser un refugio de calma. Además, completar o eliminar una tarea la borraba al instante, sin historial y sin deshacer.
[La solución] Una barra inferior de 3 pestañas (Hoy · Registro · Ajustes) que mantiene "Hoy" como dashboard único y limpio. El Registro muestra las tareas completadas hoy (con hora y "Deshacer"), los bloques de enfoque del día y una semana de 7 puntos. Ajustes reúne el sonido, los días de descanso y el respaldo (exportar e importar). Un marcador discreto ("Hoy: 2 bloques · 3 h") y un "Suficiente por hoy" suave tras unas 4 horas, sin alertas ni presión.

[5b · Enfoque]
[El problema] Aun con una sola tarea a la vista, las demás tarjetas, las distracciones espontáneas y la pantalla que se apaga rompen la concentración.
[La solución] Modo foco automático al iniciar el bloque: solo se ven el temporizador, la tarea y los controles. Una intención opcional del bloque ("terminar el borrador"). Pantalla encendida (Wake Lock) mientras corre el bloque. Sugerencias silenciosas en los descansos, incluida la meditación productiva al caminar. Una bandeja de ideas ("+ Idea") para anotar una distracción en dos toques y volver al trabajo.

[5c · Hábitos]
[El problema] Una racha que se rompe por un solo día fallido castiga y genera culpa, justo lo que esta agenda quiere evitar. Y un hábito grande se pospone con facilidad.
[La solución] "Nunca falles dos veces": un día fallido aislado no rompe la racha; dos seguidos sí. Cada hábito puede tener una señal ("Después de…") y una versión mínima de 2 minutos que cuenta como cumplido. Una frase de identidad ("Soy alguien que…") y un sonido suave opcional al marcar un hábito, apagado por defecto.

[5d · Cierre y revisión]
[El problema] Los pendientes sin cerrar se quedan dando vueltas en la cabeza, y sin mirar atrás no se aprende de la semana.
[La solución] Un cierre del día en 3 pasos cortos: lo hecho y lo pendiente, tus 3 de mañana (1º, 2º y 3º) y vaciar la bandeja de ideas, hasta llegar a "Cierre completo". Una revisión semanal de 2 minutos con un resumen automático y una sola cosa para ajustar la próxima semana.

# Lo que a propósito NO se debera añadir #
Puntos o niveles, más de 3 tareas, etiquetas o proyectos, estadísticas con colores de alerta, notificaciones insistentes ni duraciones editables.

# Evolución de la filosofía #
La pantalla principal sigue siendo un dashboard único, pero el Registro y los Ajustes pasaron a pestañas para que "Hoy" no se llene. Las demás reglas del prompt original se mantienen igual.