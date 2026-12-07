UNIFINDER - VERSION PARA FLASK
===============================

ESTRUCTURA
----------
app.py                  Servidor Flask.
requirements.txt        Dependencias de Python.
run.bat                 Instalación y ejecución en Windows.
run.sh                  Instalación y ejecución en Linux/macOS.
templates/index.html    Página principal adaptada a Flask/Jinja.
static/css/             Hojas de estilo originales.
static/js/              JavaScript original, conservando el orden.
static/data/            Catálogo original de universidades.
static/universidades/   Carpetas previstas para imágenes.

CÓMO EJECUTAR EN WINDOWS
------------------------
1. Descomprime UniFinder_Flask.zip en una carpeta.
2. Instala Python 3 si todavía no está instalado.
3. Haz doble clic en run.bat.
4. Cuando aparezca que Flask está ejecutándose, abre:
   http://127.0.0.1:5000

ALTERNATIVA DESDE VS CODE / TERMINAL
------------------------------------
Abre la terminal dentro de la carpeta y ejecuta:

    python -m pip install -r requirements.txt
    python app.py

Después visita http://127.0.0.1:5000

IMPORTANTE
----------
- Se conservaron los archivos HTML, CSS, JavaScript y el catálogo de universidades.
- Los archivos JavaScript siguen cargándose en el orden original.
- Las rutas de CSS, JavaScript y datos se adaptaron para que Flask los sirva desde /static.
- Esta adaptación permite ejecutar UniFinder mediante Flask, pero NO agrega todavía
  cuentas reales, MySQL, autenticación ni sincronización entre dispositivos.
- El perfil, favoritos, metas y progreso continúan usando localStorage del navegador.
- El ZIP original no contiene fotografías JPG/PNG/WebP; solo incluye carpetas previstas
  para ellas e instrucciones. Las carpetas se conservaron, pero deberás agregar las
  imágenes correspondientes para que aparezcan en las galerías.
- Las fuentes Sora e Inter siguen cargándose desde Google Fonts y requieren internet.
- Para publicar en internet se necesita un servidor/hosting y configuración de producción.
  No uses debug=True en un servidor público.

COMPROBACIÓN
------------
La ruta http://127.0.0.1:5000/health debe responder:
{"status": "ok", "app": "UniFinder"}


MEJORAS DE SIMULACROS Y CATÁLOGO DE CARRERAS

- El generador elimina preguntas repetidas por identificador y por enunciado normalizado.
- Ya no agrega preguntas aleatorias de áreas que no corresponden a la universidad/área seleccionada.
- Se retiraron preguntas de trivia sobre estado, tipo o rasgos de la universidad; no son reactivos académicos de admisión.
- Si el banco pertinente no alcanza el número solicitado, el simulacro muestra solo las preguntas únicas disponibles y avisa al usuario.
- Las áreas se filtran según las áreas registradas en la institución.
- Se creó static/data/carreras_universidades.json con los 131 registros del catálogo y su estado de verificación.
- Ninguna carrera se marca como vigente sin respaldo oficial. Las instituciones pendientes no muestran carreras para evitar ofrecer opciones inventadas.

ESTADO DE VERIFICACIÓN (corte 19/11/2026)
El registro inicial contiene 131 instituciones. La verificación individual de carreras, plantel y modalidad está pendiente; la UNAM ya tiene localizada su fuente oficial de oferta: https://oferta.unam.mx/carreras.php. No se considera que la oferta de las 131 instituciones esté completa todavía. La interfaz solo habilita carreras que posteriormente se registren con estado verificada; mientras tanto, evita mostrar opciones no confirmadas.
