/* ============================================================
   AMPLIACIÓN DEL BANCO DE SIMULACROS · UniFinder
   100 reactivos nuevos por área + 50 reactivos por universidad.
   Los reactivos institucionales son orientativos y no oficiales.
   ============================================================ */
(function () {
  'use strict';
  const B = window.UF_BANCO;
  const UF = window.UF;
  if (!B || !UF || !Array.isArray(B.banco)) return;

  const CONFIG = {"CI": {"temas": ["Matemáticas", "Física", "Química", "Programación y lógica", "Biología", "Razonamiento matemático", "Estadística"], "conceptos": [["Derivada", "la razón de cambio instantánea de una función"], ["Vector", "una cantidad con magnitud, dirección y sentido"], ["Energía cinética", "la energía asociada al movimiento de un cuerpo"], ["Enlace covalente", "la unión química en la que se comparten electrones"], ["Algoritmo", "una secuencia finita y ordenada de pasos para resolver un problema"], ["Variable", "un espacio identificado cuyo valor puede cambiar durante un proceso"], ["Mitosis", "la división celular que produce dos células hijas genéticamente similares"], ["Probabilidad", "la medida de qué tan posible es que ocurra un evento"], ["Resistencia eléctrica", "la oposición que presenta un material al paso de la corriente"], ["Ecosistema", "el conjunto de seres vivos y el medio físico con el que interactúan"]]}, "SA": {"temas": ["Salud y cuerpo humano", "Biología", "Química", "Psicología y educación"], "conceptos": [["Homeostasis", "el mantenimiento de condiciones internas relativamente estables"], ["Neurona", "la célula especializada en recibir y transmitir impulsos nerviosos"], ["Alvéolo", "la estructura pulmonar donde ocurre el intercambio de gases"], ["Insulina", "la hormona que ayuda a regular la concentración de glucosa en sangre"], ["Anticuerpo", "una proteína del sistema inmunitario que reconoce antígenos"], ["ADN", "la molécula que almacena la información genética"], ["Anemia", "la condición caracterizada por una cantidad insuficiente de hemoglobina o glóbulos rojos"], ["Vacuna", "una preparación que estimula la respuesta inmunitaria y genera memoria"], ["Osmosis", "el movimiento neto de agua a través de una membrana semipermeable"], ["Sinapsis", "la zona de comunicación funcional entre neuronas o entre una neurona y otra célula"]]}, "CS": {"temas": ["Sociedad e historia", "Derecho y ciudadanía", "Economía", "Psicología y educación", "Comprensión lectora"], "conceptos": [["Estado de derecho", "el principio según el cual autoridades y ciudadanos están sujetos a la ley"], ["División de poderes", "la distribución de funciones públicas entre órganos ejecutivo, legislativo y judicial"], ["Democracia representativa", "el sistema en el que la ciudadanía elige representantes para tomar decisiones públicas"], ["Costo de oportunidad", "el valor de la mejor alternativa a la que se renuncia al elegir"], ["Oferta", "la cantidad de bienes o servicios que productores desean vender a distintos precios"], ["Demanda", "la cantidad de bienes o servicios que consumidores desean adquirir a distintos precios"], ["Socialización", "el proceso mediante el cual una persona aprende normas, valores y prácticas sociales"], ["Fuente primaria", "un documento o testimonio producido durante el periodo o acontecimiento estudiado"], ["Inflación", "el aumento generalizado y sostenido de los precios"], ["Derechos humanos", "derechos inherentes a todas las personas por su dignidad humana"]]}, "AH": {"temas": ["Literatura y lenguaje", "Redacción y gramática", "Arte y cultura", "Filosofía", "Comprensión lectora"], "conceptos": [["Metáfora", "la identificación figurada entre dos elementos sin usar un nexo comparativo explícito"], ["Hipérbole", "la exageración intencional de una idea o característica"], ["Tesis", "la postura central que un texto argumentativo busca defender"], ["Conector adversativo", "la expresión que introduce contraste u oposición entre ideas"], ["Narrador omnisciente", "la voz narrativa que conoce pensamientos y hechos de los personajes"], ["Perspectiva", "el sistema de representación que crea profundidad en una imagen"], ["Renacimiento", "el movimiento cultural europeo que recuperó modelos clásicos y promovió el humanismo"], ["Ética", "la rama filosófica que reflexiona sobre la conducta y lo moral"], ["Epistemología", "la rama filosófica que estudia el conocimiento y sus fundamentos"], ["Fuente bibliográfica", "el registro de los datos que permiten identificar y localizar una obra consultada"]]}, "NE": {"temas": ["Economía", "Administración", "Contabilidad y finanzas", "Razonamiento matemático"], "conceptos": [["Activo", "los bienes y derechos que controla una entidad"], ["Pasivo", "las obligaciones y deudas que mantiene una entidad"], ["Capital contable", "la diferencia entre el activo y el pasivo"], ["Flujo de efectivo", "el registro de entradas y salidas de dinero durante un periodo"], ["Punto de equilibrio", "el nivel de ventas en el que los ingresos totales igualan los costos totales"], ["Depreciación", "la distribución del costo de un activo fijo a lo largo de su vida útil"], ["Mercado", "el espacio o mecanismo donde interactúan oferentes y demandantes"], ["Segmentación", "la división de un mercado en grupos con características o necesidades similares"], ["Planeación", "la función administrativa que define objetivos y acciones para alcanzarlos"], ["Interés compuesto", "el interés calculado sobre el capital inicial y los intereses acumulados"]]}};
  const AREA_NOMBRE = {
    CI: 'Ciencias e Ingeniería', SA: 'Salud', CS: 'Ciencias Sociales',
    AH: 'Artes y Humanidades', NE: 'Negocios y Economía'
  };
  const FORMAS = [
    d => `¿Qué concepto corresponde a esta descripción: ${d}?`,
    d => `Identifica el término que se define así: ${d}.`,
    d => `En un examen de admisión, ¿qué concepto se relaciona directamente con lo siguiente: ${d}?`,
    d => `Selecciona la opción que nombra correctamente este concepto: ${d}.`,
    d => `¿Cuál de los siguientes términos expresa la idea descrita: ${d}?`,
    d => `Relaciona la definición con el concepto correcto: ${d}.`,
    d => `¿Qué noción académica se está describiendo? ${d}.`,
    d => `Elige el término que completa correctamente esta definición: ${d}.`,
    d => `¿A qué concepto corresponde la explicación siguiente? ${d}.`,
    d => `Señala el concepto que coincide con la descripción: ${d}.`
  ];
  const niveles = ['f','f','f','m','m','m','m','d','d','d'];
  const bancoPorArea = {};
  let serial = 0;

  function mezclar(a) {
    const x = a.slice();
    for (let i=x.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [x[i],x[j]]=[x[j],x[i]]; }
    return x;
  }
  function preguntaConcepto(area, concepto, indice, todos) {
    const distractores = mezclar(todos.filter(x => x[0] !== concepto[0])).slice(0,3).map(x=>x[0]);
    const opciones = mezclar([{t:concepto[0],ok:true}, ...distractores.map(t=>({t,ok:false}))]);
    const tema = CONFIG[area].temas[indice % CONFIG[area].temas.length];
    return {
      id: `uf-extra-${area}-${indice}-${serial++}`,
      areas: [area], tema,
      n: niveles[indice % niveles.length],
      q: FORMAS[indice % FORMAS.length](concepto[1]),
      o: opciones.map(x=>x.t), c: opciones.findIndex(x=>x.ok),
      e: `${concepto[0]}: ${concepto[1]}.`
    };
  }

  Object.entries(CONFIG).forEach(([area, cfg]) => {
    bancoPorArea[area] = [];
    for (let i=0;i<100;i++) {
      const concepto = cfg.conceptos[i % cfg.conceptos.length];
      const q = preguntaConcepto(area, concepto, i, cfg.conceptos);
      bancoPorArea[area].push(q);
      B.banco.push(q);
    }
  });

  // Cada universidad recibe un conjunto independiente de 50 reactivos.
  // Se seleccionan materias conforme a las áreas declaradas en su ficha.
  const universidades = (typeof window.universities !== 'undefined' && Array.isArray(window.universities))
    ? window.universities
    : (typeof universities !== 'undefined' && Array.isArray(universities) ? universities : []);
  const codigos = Object.fromEntries(Object.entries(AREA_NOMBRE).map(([k,v])=>[v,k]));
  const porUniversidad = new Map();
  const temaUni = 'Conoce tu universidad';

  function crearPoolUniversidad(u) {
    const codigosUni = (u.areas || []).map(a=>codigos[a]).filter(Boolean);
    const areasElegidas = codigosUni.length ? codigosUni : Object.keys(CONFIG);
    const base = mezclar(areasElegidas.flatMap(a=>bancoPorArea[a] || []));
    const nombre = (u.nombre || 'la universidad').replace(/\s*\([^)]*\)\s*/g,' ').trim();
    const pool = [];
    for (let i=0;i<50;i++) {
      const origen = base[i % base.length];
      const q = {
        ...origen,
        id: `uf-uni-${u.clave || 'campus'}-${i+1}`,
        areas: codigosUni.length ? codigosUni : origen.areas,
        tema: temaUni,
        q: `Preparación orientativa para ${nombre}: ${origen.q}`,
        e: `${origen.e} Este reactivo practica contenidos relacionados con las áreas académicas registradas para ${nombre}.`
      };
      pool.push(q);
    }
    return pool;
  }

  universidades.forEach(u => porUniversidad.set(u.clave, crearPoolUniversidad(u)));

  // Reduce repeticiones entre sesiones: se prueban varios sorteos y se conserva
  // el que contiene más preguntas que el usuario todavía no ha visto.
  const KEY_VISTAS = 'unifinder_banco_vistas_v2';
  function leerVistas() {
    try { return JSON.parse(localStorage.getItem(KEY_VISTAS) || '{}'); }
    catch (_) { return {}; }
  }
  function guardarVistas(v) {
    try { localStorage.setItem(KEY_VISTAS, JSON.stringify(v)); } catch (_) {}
  }
  const originalArmar = UF.armarExamen;
  if (typeof originalArmar === 'function') {
    UF.armarExamen = function (u, prefs, total, nivel) {
      let vistas = leerVistas();
      let vistasGlobales = new Set(vistas.general || []);
      let mejor = null, mejorPuntaje = -1;
      for (let intento=0; intento<10; intento++) {
        const candidato = originalArmar(u, prefs, total, nivel);
        const ids = candidato.filter(q=>q.tema !== temaUni).map(q=>String(q.id));
        const nuevos = ids.filter(id=>!vistasGlobales.has(id)).length;
        if (nuevos > mejorPuntaje) { mejor=candidato; mejorPuntaje=nuevos; }
        if (nuevos === ids.length) break;
      }
      if (!mejor) mejor = originalArmar(u, prefs, total, nivel);

      const cantidadUni = mejor.filter(q=>q.tema === temaUni).length;
      let resultado = mejor.filter(q=>q.tema !== temaUni);
      if (u && porUniversidad.has(u.clave) && cantidadUni) {
        let vistosUni = new Set(vistas[u.clave] || []);
        let pool = porUniversidad.get(u.clave);
        let disponibles = pool.filter(q=>!vistosUni.has(q.id));
        if (disponibles.length < cantidadUni) {
          vistosUni = new Set();
          disponibles = pool.slice();
        }
        const elegidas = mezclar(disponibles).slice(0, cantidadUni);
        elegidas.forEach(q=>vistosUni.add(q.id));
        vistas[u.clave] = [...vistosUni];
        resultado = elegidas.concat(resultado);
      } else {
        resultado = mejor;
      }

      resultado.forEach(q=>vistasGlobales.add(String(q.id)));
      // Evita que el registro crezca indefinidamente; al agotar el banco se renueva.
      if (vistasGlobales.size > B.banco.length * 0.85) vistasGlobales = new Set();
      vistas.general = [...vistasGlobales];
      guardarVistas(vistas);
      return resultado;
    };
  }

  // Diagnóstico accesible desde consola para verificar la cobertura del banco.
  window.UF_BANCO_ESTADISTICAS = {
    preguntasNuevasPorArea: Object.fromEntries(Object.entries(bancoPorArea).map(([a,p])=>[AREA_NOMBRE[a],p.length])),
    universidadesConBanco: porUniversidad.size,
    preguntasPorUniversidad: 50,
    totalPreguntasNuevas: Object.values(bancoPorArea).reduce((n,p)=>n+p.length,0),
    totalPreguntasUniversidad: porUniversidad.size*50
  };
})();
