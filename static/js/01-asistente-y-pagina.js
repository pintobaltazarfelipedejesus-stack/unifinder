/* ============================================================
   ESTADO GLOBAL DE LA APP
   - datosUsuario: guarda lo que la persona respondió en cada una
     de las 5 tarjetas OBLIGATORIAS (gustos, promedio, localidad,
     presupuesto, plantel). Mientras una clave sea null, esa
     tarjeta se considera "incompleta" y el botón "Buscar" sigue
     deshabilitado (ver actualizarEstadoBusqueda más abajo).
   - "Aspiraciones" vive aparte, en la variable historialAspiraciones,
     porque no es un requisito: es solo un historial de lectura.
   - Todo vive en memoria del navegador (variables de JavaScript,
     nada de localStorage ni servidor), así que si recargas la
     página o la cierras, todo lo capturado se pierde y se
     reinicia desde cero.
   ============================================================ */
// Estas son las 5 tarjetas que sí se necesitan completar para
// habilitar el botón "Buscar". "Aspiraciones" queda fuera a propósito:
// es solo un historial de lectura, no un requisito de búsqueda.
// Cada valor empieza en "null" (vacío); se vuelve un objeto con datos
// reales solo cuando guardarModal() guarda lo que la persona llenó.
const datosUsuario = {
  gustos: null,
  promedio: null,
  localidad: null,
  presupuesto: null,
  plantel: null
};

// Historial de universidades vistas en búsquedas anteriores.
// Se llena solo (dentro de ejecutarBusqueda) y se puede consultar
// desde la tarjeta "Aspiraciones"; la persona no lo llena a mano.
// Es un array simple de objetos {nombre, ubicacion, resumen, ...}.
let historialAspiraciones = [];

// Guarda la clave (ej. "gustos", "promedio"...) de la tarjeta que
// está abierta en el modal en este momento. La usan guardarModal()
// y precargarDatos() para saber sobre qué tarjeta están trabajando.
// Vale null cuando no hay ningún modal de formulario abierto (por
// ejemplo, mientras se ve el historial de solo lectura de Aspiraciones).
let tarjetaActual = null;

/* ============================================================
   CONFIGURACIÓN DE CADA TARJETA / MODAL
   Este objeto es el "cerebro" de las 5 tarjetas obligatorias: en vez
   de escribir código repetido para cada una, se define acá qué debe
   pasar en cada caso y el resto del script (abrirModal, guardarModal,
   etc.) simplemente pregunta "¿qué le toca hacer a la tarjeta actual?"
   usando CONFIG_TARJETAS[tarjetaActual].

   Cada entrada (gustos, promedio, localidad, presupuesto, plantel)
   es un objeto con estas 5 partes:

   - title  (texto):  se muestra como encabezado del modal (<h3 id="modalTitle">)
   - icon   (texto SVG): se inyecta dentro de #modalIcon
   - render (función, sin parámetros): debe devolver el HTML (como
             texto/template literal) de los campos del formulario.
             Se llama cada vez que se abre esa tarjeta y su resultado
             reemplaza todo el contenido de #modalBody.
   - validar (función, sin parámetros): debe devolver true o false.
             Lee los valores actuales de los campos del formulario
             (con document.getElementById) y decide si son válidos.
             Si devuelve false, se muestra el mensaje de error y NO
             se guarda ni se cierra el modal.
   - guardar (función, sin parámetros): solo se llama si validar()
             devolvió true. Debe devolver un objeto plano con los
             datos ya "limpios" (por ejemplo, convertidos a número
             con parseFloat, o con espacios recortados con .trim()).
             Ese objeto es justo lo que se guarda en
             datosUsuario[tarjetaActual].
   - resumen (función que recibe "d", el objeto que guardó guardar()):
             debe devolver un texto corto (una línea) para mostrar
             en la tarjeta de la portada una vez completada.

   PARA AGREGAR UNA PREGUNTA/CAMPO NUEVO a una tarjeta existente:
     1) Agrega el <label> + <input>/<select> dentro del render() de esa tarjeta
     2) Si el campo es obligatorio, súmalo a la condición de validar()
     3) Léelo dentro de guardar() y agrégalo al objeto que se devuelve
     4) Si quieres que aparezca en el resumen, edita resumen()
     5) Si quieres que el valor se recuerde al reabrir el modal,
        agrégalo también en la función precargarDatos() (más abajo)
   ============================================================ */
const CONFIG_TARJETAS = (() => {
  /* ============================================================
     PREGUNTAS DEL ASISTENTE (declarativas)
     Cada tarjeta es una lista de campos: texto, numero, select,
     radio o chips (varias opciones a la vez). El formulario, la
     validación, el guardado y la carga de datos se generan solos.
     Lo que se responde aquí lo usa extras.js para calcular el
     porcentaje de compatibilidad y las razones de cada resultado.
     ============================================================ */
  const ESTADOS = ['Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 'Chihuahua', 'Ciudad de México',
    'Coahuila', 'Colima', 'Durango', 'Estado de México', 'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos',
    'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 'Sinaloa', 'Sonora', 'Tabasco',
    'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'];
  const MATERIAS = ['Matemáticas', 'Física', 'Química', 'Biología', 'Español y literatura', 'Historia y civismo', 'Inglés',
    'Informática', 'Arte', 'Economía y contabilidad'];

  const T = {
    seccion: titulo => ({ tipo: 'seccion', titulo }),
    texto: (key, etiqueta, extra) => ({ tipo: 'texto', key, etiqueta, ...extra }),
    numero: (key, etiqueta, extra) => ({ tipo: 'numero', key, etiqueta, ...extra }),
    select: (key, etiqueta, opciones, extra) => ({ tipo: 'select', key, etiqueta, opciones, ...extra }),
    radio: (key, etiqueta, opciones, extra) => ({ tipo: 'radio', key, etiqueta, opciones, ...extra }),
    chips: (key, etiqueta, opciones, extra) => ({ tipo: 'chips', key, etiqueta, opciones, ...extra })
  };

  const tarjetas = {
    gustos: {
      title: 'Tus gustos',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>',
      campos: [
        T.seccion('Lo básico'),
        T.texto('carreras', '¿Qué carreras te interesan?', { req: true, placeholder: 'Ej. Medicina, Ingeniería en Sistemas, Diseño…', ayuda: 'Puedes escribir varias separadas por comas.' }),
        T.select('area', '¿En qué área te ves?', ['Ciencias e Ingeniería', 'Salud', 'Ciencias Sociales', 'Artes y Humanidades', 'Negocios y Economía'], { req: true }),
        T.seccion('Cuéntanos más (opcional, afina tu recomendación)'),
        T.chips('actividades', '¿Qué actividades disfrutas más?', ['Experimentar y resolver problemas', 'Programar o construir cosas', 'Ayudar y cuidar a las personas',
          'Crear, diseñar o hacer arte', 'Leer, escribir o debatir', 'Organizar, negociar o emprender', 'Investigar y descubrir', 'Practicar deporte',
          'Trabajar con la comunidad', 'Viajar y conocer otras culturas'], { ayuda: 'Elige todas las que quieras.' }),
        T.select('meta', '¿Qué te gustaría hacer al terminar la carrera?', ['Trabajar en una empresa', 'Emprender mi propio negocio', 'Investigar y hacer posgrado',
          'Ser docente', 'Trabajar en el servicio público', 'Ejercer de forma independiente', 'Aún no lo sé']),
        T.select('aprendizaje', '¿Cómo aprendes mejor?', ['Practicando y con proyectos', 'Con teoría y lectura', 'Con ejemplos y ejercicios guiados', 'Una mezcla de todo']),
        T.select('estilo', '¿Qué ambiente buscas en la universidad?', ['Ambiente deportivo', 'Enfoque en investigación', 'Vida social activa',
          'Campus tranquilo y enfocado en estudiar', 'Sin preferencia']),
        T.select('modalidad', '¿Cómo prefieres estudiar?', ['Presencial', 'En línea', 'Mixta', 'Me da igual'], { def: 'Me da igual' })
      ],
      resumen: d => `${d.carreras} · ${d.area}${(d.actividades || []).length ? ` · ${d.actividades.length} actividades` : ''}`
    },
    promedio: {
      title: 'Tu promedio',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="14" y2="17"/></svg>',
      campos: [
        T.seccion('Lo básico'),
        T.numero('promedio', '¿Cuál es tu promedio? (0 a 10)', { req: true, min: 0, max: 10, step: 0.1, placeholder: 'Ej. 8.5' }),
        T.select('examen', '¿Qué examen de admisión presentarás?', ['EXANI-II (Ceneval)', 'Examen propio de la universidad', 'Aún no lo sé'], { def: 'Aún no lo sé' }),
        T.seccion('Para prepararte mejor (opcional)'),
        T.select('preparacion', '¿Cómo vas con tu preparación para el examen?', ['Apenas empiezo a prepararme', 'Voy a la mitad', 'Casi estoy listo(a)'],
          { ayuda: 'Con esto sugerimos la dificultad de tus simulacros.' }),
        T.chips('fortalezas', '¿En qué materias te va mejor?', MATERIAS),
        T.chips('refuerzo', '¿Qué materias quieres reforzar?', MATERIAS, { ayuda: 'Tus simulacros darán más preguntas de estas materias.' })
      ],
      resumen: d => `Promedio: ${d.promedio}${d.preparacion ? ' · ' + d.preparacion.toLowerCase() : ''}`
    },
    localidad: {
      title: 'Tu localidad',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>',
      campos: [
        T.seccion('Lo básico'),
        T.texto('ciudad', '¿En qué ciudad vives?', { req: true, placeholder: 'Ej. Guadalajara' }),
        T.radio('cercania', '¿Qué tan lejos podrías mudarte?', ['Solo en mi ciudad', 'En mi estado', 'En cualquier parte del país'], { req: true }),
        T.seccion('Para afinar (opcional)'),
        T.select('estado', '¿En qué estado vives?', ESTADOS),
        T.select('tamano_ciudad', '¿Qué tipo de ciudad prefieres para estudiar?', ['Ciudad grande', 'Ciudad mediana', 'Ciudad pequeña', 'Me da igual'], { def: 'Me da igual' }),
        T.select('vivienda', '¿Dónde vivirías?', ['Viviría con mi familia', 'Rentaría o compartiría un departamento', 'Residencia estudiantil', 'Aún no lo sé'])
      ],
      resumen: d => `${d.ciudad}${d.estado ? ', ' + d.estado : ''} · ${d.cercania}`
    },
    presupuesto: {
      title: 'Presupuesto',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="8" r="5"/><circle cx="16" cy="16" r="5"/></svg>',
      campos: [
        T.seccion('Lo básico'),
        T.numero('presupuesto', '¿Cuánto puedes invertir al mes? (MXN)', { req: true, min: 0, step: 100, placeholder: 'Ej. 3000' }),
        T.seccion('Para afinar (opcional)'),
        T.select('tipo_inst', '¿Qué tipo de universidad prefieres?', ['Pública', 'Privada', 'Cualquiera'], { def: 'Cualquiera' }),
        T.select('beca_necesidad', '¿Qué tanto necesitas una beca?', ['No necesito beca', 'Me ayudaría tener beca', 'Es indispensable para mí'], { def: 'No necesito beca' }),
        T.select('trabajo', '¿Trabajarías mientras estudias?', ['Solo estudiaría', 'Trabajaría medio tiempo', 'Trabajaría tiempo completo'], { def: 'Solo estudiaría' })
      ],
      extra: d => ({ becas: !!d.beca_necesidad && d.beca_necesidad !== 'No necesito beca' }),
      resumen: d => `$${Number(d.presupuesto).toLocaleString('es-MX')} al mes${d.beca_necesidad && d.beca_necesidad !== 'No necesito beca' ? ' · con beca' : ''}`
    },
    plantel: {
      title: 'Plantel',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
      campos: [
        T.seccion('Lo básico'),
        T.select('laboratorios', '¿Te importa que tenga laboratorios y talleres?', ['Sí', 'No'], { req: true }),
        T.select('tamano', '¿Qué tamaño de campus prefieres?', ['Grande (muchos estudiantes)', 'Mediano', 'Pequeño (trato cercano)', 'Me da igual'], { req: true }),
        T.seccion('Para afinar (opcional)'),
        T.chips('instalaciones', '¿Qué instalaciones valoras más?', ['Laboratorios y talleres', 'Biblioteca y espacios de estudio', 'Instalaciones deportivas',
          'Áreas de arte y cultura', 'Centro de idiomas', 'Residencia estudiantil', 'Bolsa de trabajo', 'Cafetería y áreas verdes']),
        T.select('intercambio', '¿Te interesa estudiar un semestre en otro país?', ['Muy importante', 'Me gustaría', 'No me interesa'], { def: 'No me interesa' }),
        T.select('turno', '¿Qué horario prefieres?', ['Matutino', 'Vespertino', 'Mixto o flexible', 'Me da igual'], { def: 'Me da igual' }),
        T.texto('materias', '¿Materias o idiomas que quieres que ofrezca?', { placeholder: 'Ej. Inglés, programación, estadística', ayuda: 'Opcional.' })
      ],
      resumen: d => `${(d.tamano || '').split(' (')[0]} · Laboratorios: ${d.laboratorios}${(d.instalaciones || []).length ? ` · ${d.instalaciones.length} instalaciones` : ''}`
    }
  };

  /* ---------- generación del formulario ---------- */
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function renderCampos(campos) {
    return campos.map(c => {
      if (c.tipo === 'seccion') return `<p class="modal-section">${esc(c.titulo)}</p>`;
      const ayuda = c.ayuda ? `<small class="modal-help">${esc(c.ayuda)}</small>` : '';
      const asterisco = c.req ? ' <span class="req-mark" aria-hidden="true">*</span>' : '';
      if (c.tipo === 'texto') {
        return `<label for="in-${c.key}">${esc(c.etiqueta)}${asterisco}</label>${ayuda}<input type="text" id="in-${c.key}" maxlength="80" placeholder="${esc(c.placeholder || '')}" autocomplete="off">`;
      }
      if (c.tipo === 'numero') {
        return `<label for="in-${c.key}">${esc(c.etiqueta)}${asterisco}</label>${ayuda}<input type="number" id="in-${c.key}" inputmode="decimal" min="${c.min ?? ''}" ${c.max !== undefined ? `max="${c.max}"` : ''} step="${c.step ?? 1}" placeholder="${esc(c.placeholder || '')}">`;
      }
      if (c.tipo === 'select') {
        return `<label for="in-${c.key}">${esc(c.etiqueta)}${asterisco}</label>${ayuda}<select id="in-${c.key}"><option value="">Selecciona una opción</option>${c.opciones.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join('')}</select>`;
      }
      if (c.tipo === 'radio') {
        return `<label>${esc(c.etiqueta)}${asterisco}</label>${ayuda}<div class="radio-row">${c.opciones.map(o =>
          `<label class="radio-item"><input type="radio" name="in-${c.key}" value="${esc(o)}"> ${esc(o)}</label>`).join('')}</div>`;
      }
      if (c.tipo === 'chips') {
        return `<label>${esc(c.etiqueta)}${asterisco}</label>${ayuda}<div class="checkbox-grid" data-chips="${c.key}">${c.opciones.map(o =>
          `<label class="checkbox-item"><input type="checkbox" value="${esc(o)}"> ${esc(o)}</label>`).join('')}</div>`;
      }
      return '';
    }).join('');
  }

  function leerCampo(c) {
    if (c.tipo === 'texto') return document.getElementById(`in-${c.key}`).value.trim();
    if (c.tipo === 'numero') { const v = document.getElementById(`in-${c.key}`).value; return v === '' ? null : parseFloat(v); }
    if (c.tipo === 'select') return document.getElementById(`in-${c.key}`).value;
    if (c.tipo === 'radio') { const r = document.querySelector(`input[name="in-${c.key}"]:checked`); return r ? r.value : ''; }
    if (c.tipo === 'chips') return [...document.querySelectorAll(`[data-chips="${c.key}"] input:checked`)].map(i => i.value);
    return undefined;
  }

  function escribirCampo(c, valor) {
    if (valor === undefined || valor === null) return;
    if (c.tipo === 'texto' || c.tipo === 'numero') document.getElementById(`in-${c.key}`).value = valor;
    else if (c.tipo === 'select') {
      const s = document.getElementById(`in-${c.key}`);
      s.value = valor;
    } else if (c.tipo === 'radio') {
      const r = document.querySelector(`input[name="in-${c.key}"][value="${CSS.escape(String(valor))}"]`);
      if (r) r.checked = true;
    } else if (c.tipo === 'chips') {
      document.querySelectorAll(`[data-chips="${c.key}"] input`).forEach(i => { i.checked = valor.includes(i.value); });
    }
  }

  // Cada tarjeta recibe: render, validar, guardar, precargar y resumen
  Object.values(tarjetas).forEach(t => {
    const campos = t.campos.filter(c => c.tipo !== 'seccion');
    t.render = () => renderCampos(t.campos);
    t.validar = () => {
      t.error = '';
      for (const c of campos) {
        const v = leerCampo(c);
        const vacio = v === null || v === '' || (Array.isArray(v) && !v.length);
        if (c.req && vacio) { t.error = 'Completa los campos marcados con * para continuar.'; return false; }
        if (c.tipo === 'numero' && v !== null) {
          if (Number.isNaN(v)) { t.error = 'Escribe un número válido.'; return false; }
          if (c.min !== undefined && v < c.min) { t.error = `El valor mínimo es ${c.min}.`; return false; }
          if (c.max !== undefined && v > c.max) { t.error = `El valor máximo es ${c.max}.`; return false; }
        }
      }
      return true;
    };
    t.guardar = () => {
      const datos = {};
      campos.forEach(c => {
        let v = leerCampo(c);
        if ((v === '' || v === null) && c.def !== undefined) v = c.def;
        datos[c.key] = v;
      });
      return t.extra ? { ...datos, ...t.extra(datos) } : datos;
    };
    t.precargar = datos => campos.forEach(c => escribirCampo(c, datos[c.key]));
  });

  return tarjetas;
})();
/* ============================================================
   HISTORIAL DE ASPIRACIONES (solo lectura)
   "Aspiraciones" ya NO es un requisito para el botón "Buscar" y
   no se llena a mano: cada vez que se ejecuta una búsqueda, las
   universidades sugeridas se van agregando aquí automáticamente,
   para que la persona pueda repasar después lo que ya vio.
   Por eso no aparece en CONFIG_TARJETAS ni en datosUsuario:
   se maneja aparte, con su propio modal de solo lectura.
   ============================================================ */

// Cada elemento es el código SVG (como texto) de un icono; se usan
// para simular 3 "fotos" distintas del mismo lugar dentro de cada
// tarjeta del historial. Si quieres cambiar los iconos, reemplaza el
// texto SVG aquí (puedes copiar cualquier <svg>...</svg> de otra
// parte del archivo). El orden en el array es el orden en que se
// muestran en el carrusel.
const ICONOS_FOTO = [
  '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6"><rect x="4" y="9" width="16" height="12" rx="1"/><path d="M12 3l9 6H3l9-6z"/></svg>',
  '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>',
  '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M2 21v-1c0-2.8 2.6-5 6-5h1c1 0 1.9.2 2.7.6"/><path d="M14 21v-1.2c0-1.9 2-3.4 4.5-3.4S23 17.9 23 19.8V21"/></svg>'
];

// Cada vez que se abre el historial, iniciarCarruselesHistorial() crea
// un setInterval() por cada tarjeta visible (uno por universidad). Acá
// guardamos los identificadores que devuelve setInterval() para poder
// apagarlos todos después con clearInterval() (ver detenerCarruselesHistorial).
// Sin esto, los carruseles seguirían "corriendo" en segundo plano aunque
// el modal ya esté cerrado, desperdiciando recursos del navegador.
let historialIntervalos = [];

// Se llama desde ejecutarBusqueda() cada vez que se presiona "Buscar".
// Recibe un array de universidades (objetos con al menos "nombre",
// "ubicacion" y "resumen") y las agrega a historialAspiraciones,
// cuidando de NO duplicar una que ya estuviera guardada de una
// búsqueda anterior (comparando por nombre con .some()).
function agregarAlHistorial(universidades){
  universidades.forEach(u => {
    const yaExiste = historialAspiraciones.some(h => h.nombre === u.nombre);
    if(!yaExiste) historialAspiraciones.push(u);
  });
  actualizarResumenAspiraciones(); // refresca el texto de la tarjeta en la portada
}

// Actualiza el texto de la tarjeta "Aspiraciones" en la portada
// (el <p id="pAspiracionesResumen">) para que muestre cuántas
// universidades hay guardadas, o el mensaje de "vacío" si no hay ninguna.
function actualizarResumenAspiraciones(){
  const parrafo = document.getElementById('pAspiracionesResumen');
  parrafo.textContent = historialAspiraciones.length === 0
    ? 'Aún no tienes búsquedas guardadas'
    : `${historialAspiraciones.length} universidades de tus búsquedas`;
}

// Abre el modal de "Aspiraciones" en modo SOLO LECTURA: a diferencia
// de abrirModal() (que usa CONFIG_TARJETAS), esta función arma el
// contenido del modal "a mano", porque aquí no hay ningún formulario
// que llenar ni botón "Guardar" que presionar.
function abrirHistorialAspiraciones(){
  // Encabezado del modal (título + icono), igual que en las demás tarjetas
  modalTitle.textContent = 'Aspiraciones';
  modalIcon.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>';
  modalError.classList.remove('show');

  if(historialAspiraciones.length === 0){
    // Estado "vacío": todavía no se ha hecho ninguna búsqueda
    modalBody.innerHTML = `
      <p style="color:var(--text-secondary); font-size:14px; text-align:center; padding:24px 8px;">
        Todavía no has hecho ninguna búsqueda. Cuando presiones "Buscar",
        las universidades que te sugiramos aparecerán aquí para que
        puedas revisarlas después.
      </p>
    `;
  } else {
    // Por cada universidad guardada armamos una tarjeta de galería
    // (mismo estilo visual .gallery-item que se usaba antes para la
    // biblioteca con "me gusta", pero aquí sin botón de corazón).
    const tarjetasHTML = historialAspiraciones.map((u, i) => {
      // Repartimos los colores de forma pareja en la "rueda de matices" (0-360°)
      // según la posición de cada universidad, para que cada tarjeta se vea distinta.
      const hue = Math.round(i * (360 / historialAspiraciones.length));
      // Cada capa del carrusel es una foto REAL de la universidad (hasta 3).
      // Si no hubiera ninguna, se usan los iconos de ICONOS_FOTO como antes.
      const fotos = Array.isArray(u.imagenes) && u.imagenes.length ? u.imagenes : [];
      const capas = fotos.length
        ? fotos.map(src => `<img src="${escapeHTML(src)}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover">`)
        : ICONOS_FOTO;
      const fotosHTML = capas.map((contenido, idx) => `<div class="photo-slide ${idx === 0 ? 'active' : ''}">${contenido}</div>`).join('');
      const dotsHTML = capas.map((_, idx) => `<span class="dot ${idx === 0 ? 'on' : ''}"></span>`).join('');
      return `
        <div class="gallery-item">
          <!-- data-photo-frame es lo que usa iniciarCarruselesHistorial()
               para encontrar este marco y animar sus fotos -->
          <div class="gallery-photo" data-photo-frame
               style="background:linear-gradient(135deg,hsl(${hue},72%,45%),hsl(${(hue+35)%360},70%,32%));">
            ${fotosHTML}
            <span class="photo-dots">${dotsHTML}</span>
          </div>
          <div class="gallery-info">
            <h4>${escapeHTML(u.nombre)}</h4>
            <span class="gallery-loc">${escapeHTML(u.ubicacion)}</span>
            <p>${escapeHTML(u.resumen)}</p>
          </div>
        </div>
      `;
    }).join('');
    modalBody.innerHTML = `
      <label>Universidades que te hemos sugerido en búsquedas anteriores</label>
      <div class="gallery-grid">${tarjetasHTML}</div>
    `;
  }

  // Modo solo-lectura: ocultamos el botón "Guardar" por completo
  // (con display:none) y cambiamos el texto de "Cancelar" a "Cerrar",
  // ya que aquí no hay nada que "cancelar", solo cerrar la ventana.
  // abrirModal() se encarga de revertir esto cuando se abre cualquier
  // otra tarjeta normal, así que no hace falta restaurarlo aquí.
  document.getElementById('modalSave').style.display = 'none';
  document.getElementById('modalCancel').textContent = 'Cerrar';

  modalOverlay.classList.add('open');
  iniciarCarruselesHistorial(); // arranca la animación de fotos recién ahora que el HTML ya está en el DOM
}

// Hace que las "fotos" de cada tarjeta del historial se alternen solas
// cada 2200 milisegundos (2.2 segundos), dando la sensación de un
// mini video/carrusel. Se llama justo después de insertar el HTML de
// la galería en el modal (para que los elementos [data-photo-frame]
// ya existan en la página al momento de buscarlos).
function iniciarCarruselesHistorial(){
  detenerCarruselesHistorial(); // por seguridad, apaga cualquier carrusel que hubiera quedado de una apertura anterior
  // Puede haber varias tarjetas (una por universidad), así que se
  // recorre cada "marco" de foto y se le crea SU PROPIO temporizador
  // independiente (cada uno con su variable "actual" separada).
  document.querySelectorAll('[data-photo-frame]').forEach(marco => {
    const fotos = marco.querySelectorAll('.photo-slide');
    const puntos = marco.querySelectorAll('.dot');
    let actual = 0; // índice de la foto que se está mostrando ahora mismo (0, 1 o 2)
    const idIntervalo = setInterval(() => {
      fotos[actual].classList.remove('active');   // apaga la foto actual
      puntos[actual].classList.remove('on');
      actual = (actual + 1) % fotos.length;        // avanza al siguiente índice; el "% fotos.length" hace que vuelva a 0 después de la última
      fotos[actual].classList.add('active');       // enciende la nueva foto
      puntos[actual].classList.add('on');
    }, 2200); // <-- para cambiar la velocidad del carrusel, edita este número (en milisegundos)
    historialIntervalos.push(idIntervalo); // guardamos el id para poder detenerlo después
  });
}
// Apaga todos los temporizadores de los carruseles activos. Se llama
// tanto al volver a abrir el historial (para no duplicar intervalos)
// como al cerrar cualquier modal (ver cerrarModal más abajo), para
// que no sigan corriendo en segundo plano sin necesidad.
function detenerCarruselesHistorial(){
  historialIntervalos.forEach(id => clearInterval(id));
  historialIntervalos = [];
}

/* ============================================================
   REFERENCIAS A ELEMENTOS DEL DOM
   Guardamos en variables los elementos del modal y de la zona de
   búsqueda que se van a usar una y otra vez, para no tener que
   escribir document.getElementById(...) cada vez. Como el HTML de
   estos elementos NO cambia (a diferencia de #modalBody, que se
   reescribe todo el tiempo), es seguro guardarlos una sola vez aquí
   arriba, apenas carga la página.
   ============================================================ */
const modalOverlay = document.getElementById('modalOverlay'); // el fondo oscuro + caja del modal
const modalTitle   = document.getElementById('modalTitle');   // <h3> del encabezado del modal
const modalIcon    = document.getElementById('modalIcon');    // círculo con el icono del encabezado
const modalBody    = document.getElementById('modalBody');    // contenedor donde se inyecta el formulario de cada tarjeta
const modalError   = document.getElementById('modalError');   // mensaje rojo de "faltan campos obligatorios"
const btnBuscar    = document.getElementById('btnBuscar');    // botón grande "Buscar mi universidad ideal"
const progressFill = document.getElementById('progressFill'); // barra de progreso (el relleno morado/azul)
const progressLabel= document.getElementById('progressLabel');// texto "X de 5 apartados completados"

/* ============================================================
   ABRIR MODAL de una tarjeta específica
   Se llama cuando la persona hace clic en cualquiera de las 6
   tarjetas de la portada (ver el addEventListener de .req-card
   al final del archivo), pasándole el valor de su atributo
   data-card (ej. "gustos", "promedio", "aspiraciones"...).
   ============================================================ */
function abrirModal(claveTarjeta){
  // "Aspiraciones" es un caso especial: NO tiene formulario, así que
  // se desvía por completo a su propia función y se sale de aquí
  // con "return" antes de tocar CONFIG_TARJETAS (que no la incluye).
  if(claveTarjeta === 'aspiraciones'){
    tarjetaActual = null;
    abrirHistorialAspiraciones();
    return;
  }

  // A partir de aquí, el flujo normal para las 5 tarjetas con formulario:
  tarjetaActual = claveTarjeta; // recordamos cuál está abierta, lo necesitan guardarModal() y precargarDatos()
  const cfg = CONFIG_TARJETAS[claveTarjeta]; // buscamos su configuración (title/icon/render/validar/guardar/resumen)
  modalTitle.textContent = cfg.title;
  modalIcon.innerHTML = cfg.icon;
  modalBody.innerHTML = cfg.render(); // aquí se inyecta el HTML del formulario de ESTA tarjeta en particular
  modalError.classList.remove('show'); // por si había quedado un mensaje de error visible de un intento anterior

  // Nos aseguramos de que el modal esté en modo normal (por si la
  // última vez que se abrió fue el historial de solo lectura, que
  // oculta el botón "Guardar" y cambia el texto de "Cancelar")
  document.getElementById('modalSave').style.display = '';
  document.getElementById('modalCancel').textContent = 'Cancelar';

  // Si ya había datos guardados antes, los volvemos a mostrar
  // para que la persona pueda editar en vez de empezar de cero.
  precargarDatos(claveTarjeta);

  modalOverlay.classList.add('open'); // esto es lo que realmente hace visible el modal (ver CSS .modal-overlay.open)
}

/* Precarga los valores previamente guardados (si existen) al reabrir
   una tarjeta. "clave" es el mismo texto que data-card (ej. "gustos").
   Si datosUsuario[clave] todavía es null (nunca se llenó esa tarjeta),
   la función no hace nada y el formulario se queda con sus valores
   por defecto (vacíos).
   IMPORTANTE: si agregas un campo nuevo a una tarjeta en CONFIG_TARJETAS,
   también debes agregar aquí la línea que restaura su valor, o ese
   campo se vería vacío cada vez que se reabra la tarjeta (aunque ya
   se hubiera guardado antes). */
function precargarDatos(clave){
  // Si ya había respuestas guardadas, se vuelven a mostrar para poder editarlas.
  const cfg = CONFIG_TARJETAS[clave];
  const datos = datosUsuario[clave];
  if(cfg && datos && cfg.precargar) cfg.precargar(datos);
}

function cerrarModal(){
  detenerCarruselesHistorial(); // evita dejar temporizadores corriendo de fondo si se cerró el historial
  modalOverlay.classList.remove('open'); // esto oculta visualmente el modal (CSS)
  tarjetaActual = null; // ya no hay ninguna tarjeta "activa"
}

/* ============================================================
   GUARDAR los datos del modal abierto
   Se ejecuta al presionar el botón "Guardar" del modal. Sigue
   siempre estos 4 pasos, en este orden:
   ============================================================ */
function guardarModal(){
  const cfg = CONFIG_TARJETAS[tarjetaActual]; // la configuración de la tarjeta que está abierta ahora mismo

  // 1) Validamos: si cfg.validar() devuelve false, mostramos el
  //    mensaje de error rojo y salimos con "return" SIN guardar ni
  //    cerrar el modal, para que la persona pueda corregir los datos.
  if(!cfg.validar()){
    modalError.textContent = cfg.error || 'Completa los campos obligatorios.';
    modalError.classList.add('show');
    return;
  }
  modalError.classList.remove('show');

  // 2) Si la validación pasó, llamamos a cfg.guardar() (que lee los
  //    inputs del formulario) y su resultado se guarda directo en
  //    datosUsuario, en la posición de esta tarjeta.
  datosUsuario[tarjetaActual] = cfg.guardar();

  // 3) Actualizamos visualmente la tarjeta en la portada: le ponemos
  //    el check verde y le cambiamos el texto por el resumen.
  marcarTarjetaCompletada(tarjetaActual);

  // 4) Revisamos si con esta tarjeta ya se completaron las 5
  //    obligatorias, para habilitar (o no) el botón "Buscar".
  actualizarEstadoBusqueda();

  cerrarModal(); // por último, cerramos el modal
}

/* Pinta la tarjeta como completada: le agrega la clase CSS "completed"
   (lo que dispara el check verde y el borde verde vía CSS) y reemplaza
   el texto de su descripción por el resumen de lo que se guardó,
   usando la función resumen() definida en CONFIG_TARJETAS para esa
   tarjeta en particular. */
function marcarTarjetaCompletada(clave){
  const tarjeta = document.querySelector(`.req-card[data-card="${clave}"]`);
  tarjeta.classList.add('completed');
  const parrafo = tarjeta.querySelector('p'); // el <p> con la descripción, dentro de esa misma tarjeta
  parrafo.textContent = CONFIG_TARJETAS[clave].resumen(datosUsuario[clave]);
}

/* ============================================================
   ACTUALIZAR PROGRESO Y HABILITAR/DESHABILITAR "BUSCAR"
   Esta es la función clave que pediste: el botón de búsqueda
   solo se activa cuando TODOS los apartados (las 5 claves de
   datosUsuario: gustos, promedio, localidad, presupuesto y
   plantel) tienen un valor distinto de null. "Aspiraciones" no
   participa aquí, a propósito.
   ============================================================ */
function actualizarEstadoBusqueda(){
  // Object.keys(datosUsuario) da un array con los 5 nombres de las
  // claves del objeto: ["gustos","promedio","localidad","presupuesto","plantel"]
  const claves = Object.keys(datosUsuario);
  // .filter() se queda solo con las claves cuyo valor YA NO es null
  // (es decir, las tarjetas que ya se guardaron), y .length cuenta cuántas quedaron
  const completados = claves.filter(k => datosUsuario[k] !== null).length;
  const total = claves.length; // siempre 5, a menos que agregues/quites una clave de datosUsuario

  // Actualiza el ancho de la barra de progreso como porcentaje (0% a 100%)
  progressFill.style.width = `${(completados/total)*100}%`;
  progressLabel.textContent = `${completados} de ${total} apartados completados`;

  // El botón se habilita SOLO si "completados" es exactamente igual a "total"
  // (documentación HTML: btnBuscar.disabled = true deshabilita el botón, false lo habilita)
  const todoCompleto = completados === total;
  btnBuscar.disabled = !todoCompleto;
}

/* ============================================================
   BÚSQUEDA (mock): genera una lista de universidades sugeridas
   usando los datos capturados. En una versión real, aquí se
   llamaría a un backend / base de datos de universidades.
   ============================================================ */
function ejecutarBusqueda(){
  // Este botón solo se puede pulsar cuando las 5 tarjetas están completas
  // (ver actualizarEstadoBusqueda), así que datosUsuario.* nunca es null aquí.
  const resultsSection = document.getElementById('resultsSection');
  const resultsList = document.getElementById('resultsList');
  const resultsSub = document.getElementById('resultsSub');

  // El puntaje (0-100) y las razones de cada universidad se calculan en
  // static/extras.js (UF.rankear): ubicación, carrera/área, estilo, plantel,
  // presupuesto y becas.
  const { lista, hayEnCiudad, hayEnEstado } = UF.rankear(datosUsuario);
  const opciones = lista.slice(0, (UF.getAjustes ? UF.getAjustes().resultados : 6)).map(x => ({
    ...x.u,
    resumen: x.u.descripcion,
    pct: x.pct,
    razones: x.razones,
    match: `${x.pct}% compatible`
  }));
  window.universidadesResultados = opciones; // lo usa script.js para abrir el detalle con fotos

  const ciudad = escapeHTML(datosUsuario.localidad.ciudad);
  resultsSub.textContent = (hayEnCiudad || hayEnEstado)
    ? `Ordenadas por compatibilidad con ${datosUsuario.localidad.ciudad}, tus carreras, estilo de vida, plantel y presupuesto. Cada tarjeta explica por qué aparece.`
    : `No hay universidades del catálogo en ${datosUsuario.localidad.ciudad}; te mostramos las que mejor encajan con tus intereses y presupuesto.`;

  const favoritos = getFavorites();
  resultsList.innerHTML = opciones.map((universidad, index) => {
    const nombre = escapeHTML(universidad.nombre);
    const esFavorita = favoritos.includes(universidad.nombre);
    const razones = (universidad.razones || []).slice(0, 4)
      .map(r => `<span class="reason">✓ ${escapeHTML(r)}</span>`).join('');
    const tipo = universidad.tipo ? ` · ${escapeHTML(universidad.tipo)}` : '';
    return `
      <article class="result-item">
        <button class="result-open" type="button" data-result-index="${index}" aria-label="Ver detalles de ${nombre}">
          <img class="result-image" src="${escapeHTML(universidad.imagen)}" alt="Campus de ${nombre}" loading="lazy">
          <span class="result-info">
            <span class="result-location">${escapeHTML(universidad.ubicacion)}${tipo}</span>
            <h3>${nombre}</h3>
            <span class="result-description">${escapeHTML(universidad.descripcion)}</span>
            <span class="result-reasons">${razones}</span>
            <span class="result-bottom"><span class="match">${escapeHTML(universidad.match)}</span><span class="result-more">Ver fotos y ficha completa</span></span>
          </span>
        </button>
        <button class="favorite-btn result-favorite ${esFavorita ? 'active' : ''}" type="button"
          data-university="${nombre}" aria-label="${esFavorita ? 'Quitar de favoritos' : 'Agregar a favoritos'}" aria-pressed="${esFavorita}">
          ${esFavorita ? '♥' : '♡'}
        </button>
      </article>
    `;
  }).join('');

  // Guardamos estas sugerencias en el historial de "Aspiraciones"
  agregarAlHistorial(opciones);

  resultsSection.style.display = 'block';
  resultsSection.scrollIntoView({behavior:'smooth', block:'start'});
}

/* ============================================================
   NAVEGACIÓN DEL SIDEBAR (cambia entre Inicio / Explorar / etc.)
   "vista" llega como el valor del atributo data-view del botón del
   menú que se presionó (ej. "inicio", "explorar", "favoritos"...),
   y debe coincidir con el final del id de una <section> del HTML
   (ej. data-view="explorar" ↔ <section id="view-explorar">).
   ============================================================ */
function cambiarVista(vista){
  // Quita la clase "active" de TODOS los botones del menú, y se la
  // vuelve a poner solo al que corresponde a la vista elegida
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  document.querySelector(`.nav-item[data-view="${vista}"]`).classList.add('active');

  // Oculta TODAS las secciones dentro de <main> (Inicio, Explorar,
  // Favoritos...) y muestra únicamente la que corresponde a "vista"
  document.querySelectorAll('main > section').forEach(sec => sec.style.display = 'none');
  document.getElementById(`view-${vista}`).style.display = '';

  // Si estamos en móvil (ancho de pantalla angosto), el menú lateral
  // está "flotando" encima del contenido; al elegir una opción, lo
  // cerramos automáticamente para no taparle la vista a la persona.
  if(window.innerWidth <= 900){
    document.getElementById('sidebar').classList.remove('mobile-open');
    document.getElementById('sidebarOverlay').classList.remove('show');
  }
}

/* ============================================================
   COLAPSAR / EXPANDIR SIDEBAR (escritorio) y
   ABRIR / CERRAR SIDEBAR (móvil, off-canvas)
   Estas 3 líneas de addEventListener son las que hacen "desplazable"
   al menú lateral, tal como se pidió: la primera colapsa/expande el
   ancho en escritorio; la segunda y la tercera abren/cierran el panel
   flotante en móvil. Todo el comportamiento visual real (animación,
   ancho angosto, posición fuera de pantalla) vive en el CSS de la
   sección "3) SIDEBAR IZQUIERDO"; aquí solo se agregan o quitan clases.
   ============================================================ */
const sidebar = document.getElementById('sidebar');

// Botón de la flecha "<" (solo visible en escritorio): alterna la
// clase "collapsed", que en CSS reduce el ancho del sidebar a 76px
// y oculta el texto de cada opción, dejando solo los iconos.
document.getElementById('btnCollapse').addEventListener('click', () => {
  sidebar.classList.toggle('collapsed');
});

// Botón hamburguesa de la topbar (solo visible en móvil): alterna la
// clase "mobile-open" del sidebar (lo trae desde fuera de la pantalla)
// y la clase "show" del fondo oscuro (.sidebar-overlay) que aparece detrás.
document.getElementById('btnMenuMobile').addEventListener('click', () => {
  sidebar.classList.toggle('mobile-open');
  document.getElementById('sidebarOverlay').classList.toggle('show');
});
// Si la persona toca el fondo oscuro (fuera del menú), se interpreta
// como "quiero cerrar el menú", igual que si volviera a tocar la hamburguesa.
document.getElementById('sidebarOverlay').addEventListener('click', () => {
  sidebar.classList.remove('mobile-open');
  document.getElementById('sidebarOverlay').classList.remove('show');
});

/* ============================================================
   REGISTRO DE EVENTOS PRINCIPALES
   Esta es la última sección del script: aquí se "conectan" todas
   las funciones de arriba con los clics reales del usuario. Si
   agregas un botón nuevo en el HTML, aquí es donde debes agregar
   su addEventListener para que realmente haga algo.
   ============================================================ */

// Cada tarjeta (las 6 del grid) abre su modal correspondiente al
// hacer clic, pasando su propio data-card como argumento a abrirModal()
document.querySelectorAll('.req-card').forEach(tarjeta => {
  tarjeta.addEventListener('click', () => abrirModal(tarjeta.dataset.card));
});

// Los 3 botones del modal: la "×" y "Cancelar/Cerrar" simplemente
// cierran sin guardar; "Guardar" corre toda la lógica de validación.
// El addEventListener del overlay cierra el modal también si se hace
// clic FUERA de la caja blanca (en el fondo oscuro), comparando que
// el clic haya sido justo sobre el overlay y no sobre algo dentro de él.
document.getElementById('modalClose').addEventListener('click', cerrarModal);
document.getElementById('modalCancel').addEventListener('click', cerrarModal);
document.getElementById('modalSave').addEventListener('click', guardarModal);
modalOverlay.addEventListener('click', (e) => { if(e.target === modalOverlay) cerrarModal(); });

// Botón "Comenzar" del hero: busca la primera tarjeta obligatoria que
// todavía esté en null (osea, la primera pendiente) y abre esa. Si
// ya no queda ninguna pendiente (todo completo), abre "gustos" de
// nuevo por si la persona quiere revisar/editar algo.
document.getElementById('btnComenzar').addEventListener('click', () => {
  const primeraPendiente = Object.keys(datosUsuario).find(k => datosUsuario[k] === null);
  abrirModal(primeraPendiente || 'gustos');
});

// Botón "Buscar": el navegador ya impide los clics mientras el botón
// tenga el atributo "disabled" (ver actualizarEstadoBusqueda), así
// que aquí no hace falta comprobar nada extra antes de llamarlo.
btnBuscar.addEventListener('click', ejecutarBusqueda);


// Navegación del menú lateral
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => cambiarVista(item.dataset.view));
});

// Estado inicial del progreso al cargar la página
actualizarEstadoBusqueda();
