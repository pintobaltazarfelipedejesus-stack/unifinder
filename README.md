UNIFINDER — Tu futuro, en la mejor dirección
============================================

CÓMO ABRIRLO
---
Desde nuestro sitio:
https://unifinder.vercel.app/

---
  1. Descomprime este .zip (no lo abras desde dentro del zip).
  2. Doble clic en  index.html  y se abre en tu navegador.
     (Si prefieres un servidor local:  python -m http.server 8000   y abre http://localhost:8000)
  Necesita internet solo para las fuentes de Google; sin internet se ve con tipografías del sistema.

ESTRUCTURA DE CARPETAS
  index.html                         La página (estructura y textos).
  css/
    estilos.css                      Todo el diseño: colores, tarjetas, menú inferior del teléfono, etc.
    estilos-2.css                    Estilos adicionales.
  data/
    universidades.js                 El catálogo: 131 universidades con tipo, estado, áreas, descripción y sitio.
  js/                                Los programas, en el orden en que se cargan (NO cambies el orden):
    01-asistente-y-pagina.js         Página de inicio y las 5 tarjetas de preguntas del asistente.
    02-catalogo-favoritos-detalle.js Catálogo, favoritos, ventana de detalle y galería de fotos.
    03-banco-preguntas-1.js          Banco de preguntas de simulacros (parte 1).
    04-banco-preguntas-2.js          Banco de preguntas (parte 2: más temas y verdadero/falso).
    05-banco-preguntas-niveles.js    Niveles de dificultad (fácil, medio, difícil) y más preguntas.
    06-ajustes-colores-ficha.js      Configuración, paletas y estilos de color, buscador rápido y ficha de cada universidad.
    07-busqueda-metas-simulacros.js  Búsqueda detallada, % de compatibilidad, metas y simulacros.
    08-menu-desplegable.js           Menú desplegable propio (usa los colores de la app).
    09-banco-preguntas-ampliado.js   100 reactivos por área y 50 por universidad.
    10-perfil-funciones.js           Perfil: recomendaciones, cercanas, filtrar, comparar, favoritas, vocacional y requisitos.
  static/universidades/<carpeta>/    Una carpeta por universidad para sus fotos (ver LEEME-fotos.txt dentro).

QUÉ EDITAR
  - Agregar o cambiar universidades:     data/universidades.js
  - Cambiar colores o diseño:            css/estilos.css  (o desde la app: Ajustes > Colores)
  - Agregar preguntas de examen:         js/03 a js/05 y js/09
  - Cambiar las preguntas del asistente: js/01-asistente-y-pagina.js (busca CONFIG_TARJETAS)

DÓNDE SE GUARDA TU INFORMACIÓN
  Favoritas, metas, simulacros, perfil, requisitos y ajustes se guardan en tu navegador (localStorage).
  Para pasarlos a otro dispositivo usa Ajustes > Mis datos > Descargar mi progreso.

NOTA
  Los datos de las universidades son de referencia. Confirma fechas, requisitos y costos en el sitio oficial.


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


AMPLIACIÓN DEL BANCO DE PREGUNTAS (20-11-2026)
- Se agregan 300 reactivos nuevos en cada uno de los 19 temas indicados.
- Por tema: 100 fáciles, 100 medios y 100 difíciles.
- Total añadido: 5,700 reactivos.
- Cada reactivo incluye cuatro opciones, respuesta correcta y explicación.
- El módulo 11-banco-5700-preguntas.js se carga después de los módulos anteriores.
- Se aplica una comprobación de ID y enunciado normalizado para no insertar duplicados respecto al banco cargado.
- Los reactivos de “Conoce tu universidad” cubren conceptos generales del proceso universitario; no atribuyen requisitos o convocatorias particulares a una institución.
