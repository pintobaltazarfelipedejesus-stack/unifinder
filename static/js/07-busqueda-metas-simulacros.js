/* UniFinder · búsqueda detallada, metas y simulacros
   Se carga después de script.js y de preguntas.js. No cambia el diseño existente:
   solo agrega filtros en Explorar y las vistas «Metas» y «Simulacros». */
(function () {
  'use strict';

  const UF = (window.UF = window.UF || {});

  /* ============================================================
     UTILIDADES
     ============================================================ */
  const norm = value => String(value ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-MX').trim();

  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));

  const unique = list => [...new Set(list)];
  const shuffle = list => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const cap = text => text ? text.charAt(0).toUpperCase() + text.slice(1) : text;

  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
    }
  };
  const KEY_METAS = 'unifinder_metas';
  const KEY_SIMS = 'unifinder_simulacros';
  const KEY_PREFS = 'unifinder_sim_prefs';

  const catalog = () => (typeof universities !== 'undefined' && Array.isArray(universities)) ? universities : (Array.isArray(window.UNIVERSIDADES) ? window.UNIVERSIDADES : []);

  const AREAS = {
    CI: 'Ciencias e Ingeniería', SA: 'Salud', CS: 'Ciencias Sociales',
    AH: 'Artes y Humanidades', NE: 'Negocios y Economía'
  };
  const AREA_CODE = Object.fromEntries(Object.entries(AREAS).map(([code, name]) => [name, code]));
  const areaCodes = u => (u.areas || []).map(name => AREA_CODE[name]).filter(Boolean);

  const shortName = u => {
    const match = /\(([^)]+)\)/.exec(u.nombre || '');
    return match ? match[1] : (u.nombre || '');
  };

  /* ============================================================
     CARRERAS → ÁREA Y TEMAS (para búsqueda y simulacros)
     ============================================================ */
  const TM = (window.UF_BANCO && window.UF_BANCO.temas) || {};
  const CARRERAS = [
    [/sistem|computaci|software|informatic|program|datos|ciberseg|redes|inteligencia artificial|videojuego|tecnologias? de la informacion/, 'CI', [TM.PR, TM.MA]],
    [/mecatron|robot|electron|electric|mecanic|aeroespac|industrial|civil|ingenier|energ|petrol|minas|geolog|topograf|fisica|matematic|actuar/, 'CI', [TM.MA, TM.FI]],
    [/quimic|biotecnolog|alimento|ambiental|agronom|agricol|forestal|marin|oceanograf|agropecuari|ciencias naturales/, 'CI', [TM.QU, TM.BI]],
    [/farmac|veterin|biomedic|bioquimic/, 'SA', [TM.QU, TM.BI]],
    [/medicin|enfermer|odontolog|dental|nutri|fisioterap|rehabilit|cirug|salud|optometr|paramedic|psicolog/, 'SA', [TM.BI, TM.SC]],
    [/psicolog|pedagog|educaci|docen|ensenanza|trabajo social/, 'CS', [TM.PE, TM.SH]],
    [/derech|jurid|abogad|politic|relaciones internacionales|sociolog|historia|antropolog|comunicaci|periodis|criminolog|seguridad publica/, 'CS', [TM.SH, TM.DC]],
    [/arte|diseno|music|teatro|cine|literatur|letras|filosof|linguist|idioma|traduccion|arquitect|fotograf|danza|gastronom/, 'AH', [TM.AC, TM.LL, TM.FL]],
    [/administraci|negocio|econom|contadur|contabil|finanza|mercadotec|marketing|emprend|turismo|comercio|logistic|recursos humanos/, 'NE', [TM.EC, TM.AD, TM.CF]]
  ];

  function detectarCarreras(texto) {
    const t = norm(texto);
    const areas = [];
    const temas = [];
    if (t) {
      CARRERAS.forEach(([re, area, temasCarrera]) => {
        if (re.test(t)) {
          areas.push(area);
          temasCarrera.filter(Boolean).forEach(tema => temas.push(tema));
        }
      });
    }
    return { areas: unique(areas), temas: unique(temas) };
  }

  /* ============================================================
     BÚSQUEDA DEL ASISTENTE: puntaje 0-100 con razones
     ============================================================ */
  const ESTILO_RASGOS = {
    'Ambiente deportivo': ['deporte'],
    'Enfoque en investigación': ['investigación'],
    'Vida social activa': ['cultura', 'comunidad'],
    'Campus tranquilo y enfocado en estudiar': ['ambiente cercano', 'formación integral']
  };
  const PRIVADA_PRESUPUESTO = 8000; // referencia aproximada de mensualidad (MXN)

  function contextoUbicacion(datos) {
    const loc = datos.localidad || {};
    const ciudad = norm(`${loc.ciudad || ''}, ${loc.estado || ''}`);
    const lugares = ciudad.split(/[,;/]+/).map(t => t.trim()).filter(t => t.length >= 3);
    const estados = new Set();
    const regiones = new Set();
    catalog().forEach(u => {
      const hay = norm(`${u.ubicacion} ${u.estado}`);
      const estado = norm(u.estado);
      if (lugares.some(l => hay.includes(l) || (estado && l.includes(estado)))) {
        if (u.region !== 'En línea') { estados.add(u.estado); regiones.add(u.region); }
      }
    });
    return { lugares, estados, regiones };
  }

  /* Lo que el usuario dijo → qué áreas y características de una universidad le convienen */
  const ACTIVIDADES = {
    'Experimentar y resolver problemas': { areas: ['CI', 'SA'], rasgos: ['investigación'] },
    'Programar o construir cosas': { areas: ['CI'], rasgos: ['tecnología', 'innovación'] },
    'Ayudar y cuidar a las personas': { areas: ['SA', 'CS'], rasgos: ['comunidad'] },
    'Crear, diseñar o hacer arte': { areas: ['AH'], rasgos: ['cultura'] },
    'Leer, escribir o debatir': { areas: ['AH', 'CS'], rasgos: ['humanista'] },
    'Organizar, negociar o emprender': { areas: ['NE'], rasgos: ['emprendimiento'] },
    'Investigar y descubrir': { areas: ['CI', 'SA'], rasgos: ['investigación'] },
    'Practicar deporte': { areas: [], rasgos: ['deporte'] },
    'Trabajar con la comunidad': { areas: ['CS'], rasgos: ['comunidad', 'regional'] },
    'Viajar y conocer otras culturas': { areas: [], rasgos: ['internacional', 'cultura'] }
  };
  const METAS_PROF = {
    'Emprender mi propio negocio': { areas: ['NE'], rasgos: ['emprendimiento', 'innovación'] },
    'Investigar y hacer posgrado': { areas: ['CI', 'SA'], rasgos: ['investigación', 'posgrado'] },
    'Ser docente': { areas: ['CS'], palabras: ['educacion', 'pedagog', 'docen'] },
    'Trabajar en el servicio público': { areas: ['CS'], rasgos: ['comunidad'] },
    'Trabajar en una empresa': { areas: ['NE', 'CI'], rasgos: ['tecnología', 'innovación', 'emprendimiento'] },
    'Ejercer de forma independiente': { areas: ['SA', 'CS', 'NE'] }
  };
  const MATERIAS_AREA = {
    'Matemáticas': ['CI'], 'Física': ['CI'], 'Química': ['CI', 'SA'], 'Biología': ['SA'], 'Español y literatura': ['AH', 'CS'],
    'Historia y civismo': ['CS'], 'Inglés': [], 'Informática': ['CI'], 'Arte': ['AH'], 'Economía y contabilidad': ['NE']
  };
  const INSTALACIONES = {
    'Laboratorios y talleres': { areas: ['CI', 'SA'] }, 'Instalaciones deportivas': { rasgos: ['deporte'] },
    'Centro de idiomas': { rasgos: ['internacional'] }, 'Áreas de arte y cultura': { rasgos: ['cultura'] },
    'Biblioteca y espacios de estudio': { rasgos: ['ambiente cercano', 'formación integral'] }
  };
  const TAMANO_PREF = { 'Ciudad grande': 'grande', 'Ciudad mediana': 'mediana', 'Ciudad pequeña': 'pequeña' };

  function puntuar(u, datos, ctx) {
    const contexto = ctx || contextoUbicacion(datos);
    const items = [];
    let puntos = 0;
    let maximo = 95;
    const anota = (pts, texto, peso) => { puntos += pts; if (texto) items.push({ t: texto, w: peso === undefined ? Math.abs(pts) : peso }); };

    const gustos = datos.gustos || {};
    const loc = datos.localidad || {};
    const pres = datos.presupuesto || {};
    const prom = datos.promedio || {};
    const plantel = datos.plantel || {};
    const misAreas = areaCodes(u);
    const rasgosU = u.rasgos || [];
    const privada = u.tipo === 'Privada';
    const enLinea = u.region === 'En línea' || u.tipo === 'A distancia';
    const redNacional = u.region === 'Nacional';
    const fichaTexto = norm(`${u.nombre} ${u.descripcion} ${(u.palabras || []).join(' ')}`);

    // ---- Ubicación (30) ----
    const cercania = loc.cercania;
    const enCiudad = contexto.lugares.some(l => norm(u.ubicacion).includes(l));
    const enEstado = contexto.estados.has(u.estado);
    const enRegion = contexto.regiones.has(u.region);
    let ubic;
    if (enLinea) { ubic = 0.7; anota(0, 'Se cursa en línea, sin importar dónde vivas', 9); }
    else if (redNacional) { ubic = 0.6; anota(0, 'Tiene campus en varios estados; confirma el más cercano', 8); }
    else if (enCiudad) { ubic = 1; anota(0, 'Está en tu ciudad', 30); }
    else if (enEstado) {
      ubic = cercania === 'Solo en mi ciudad' ? 0.15 : 0.85;
      if (cercania !== 'Solo en mi ciudad') anota(0, `Está en tu estado (${u.estado})`, 25);
    } else if (enRegion) {
      ubic = cercania === 'En cualquier parte del país' ? 0.6 : 0.15;
      if (ubic > 0.5) anota(0, `Está en tu región (${u.region})`, 15);
    } else {
      ubic = cercania === 'En cualquier parte del país' ? 0.4 : 0;
    }
    if (loc.vivienda === 'Viviría con mi familia' && !enLinea && !enCiudad && !enEstado && !redNacional) {
      ubic *= 0.5;
      anota(0, 'Quedaría lejos si vivirías con tu familia', 12);
    }
    puntos += ubic * 30;

    const pedido = TAMANO_PREF[loc.tamano_ciudad];
    if (pedido && u.tamano) {
      maximo += 4;
      if (pedido === u.tamano) anota(4, `Está en una ciudad ${u.tamano}, como prefieres`, 6);
    }

    // ---- Área y carrera (35) ----
    const miArea = AREA_CODE[gustos.area];
    const det = detectarCarreras(gustos.carreras);
    if (miArea && misAreas.includes(miArea)) anota(15, `Ofrece programas en ${gustos.area}`, 28);
    const otrasAreas = det.areas.filter(a => a !== miArea && misAreas.includes(a));
    if (otrasAreas.length) anota(Math.min(10, otrasAreas.length * 5), `Cubre también ${otrasAreas.map(a => AREAS[a]).join(' y ')}, según tus carreras`, 12);
    const palabrasCarrera = unique(norm(gustos.carreras).split(/[^a-z0-9]+/).filter(p => p.length >= 4));
    const coincidencias = palabrasCarrera.filter(p => fichaTexto.includes(p.slice(0, Math.max(4, p.length - 2))));
    if (coincidencias.length) anota(Math.min(10, coincidencias.length * 5), `Su ficha menciona: ${coincidencias.slice(0, 3).join(', ')}`, 22);

    // ---- Estilo de vida (10) ----
    const rasgosBuscados = ESTILO_RASGOS[gustos.estilo] || [];
    const rasgosCoinciden = rasgosBuscados.filter(r => rasgosU.includes(r));
    if (rasgosCoinciden.length) anota(10, `Coincide con tu estilo: ${rasgosCoinciden.join(', ')}`, 14);
    else if (!rasgosBuscados.length) puntos += 5;

    // ---- Actividades que disfruta ----
    const actividades = Array.isArray(gustos.actividades) ? gustos.actividades : [];
    if (actividades.length) {
      maximo += 9;
      const encajan = actividades.filter(a => {
        const m = ACTIVIDADES[a];
        return m && (m.areas.some(x => misAreas.includes(x)) || m.rasgos.some(r => rasgosU.includes(r)));
      });
      if (encajan.length) anota(Math.min(9, encajan.length * 3), `Va con lo que disfrutas: ${encajan.slice(0, 2).map(a => a.toLowerCase()).join(' y ')}`, 18);
    }

    // ---- Meta profesional ----
    const meta = METAS_PROF[gustos.meta];
    if (meta) {
      maximo += 5;
      const ok = (meta.areas || []).some(x => misAreas.includes(x)) || (meta.rasgos || []).some(r => rasgosU.includes(r))
        || (meta.palabras || []).some(p => fichaTexto.includes(p));
      if (ok) anota(5, `Te acerca a tu meta: ${gustos.meta.toLowerCase()}`, 12);
    }

    // ---- Materias fuertes ----
    const fuertes = Array.isArray(prom.fortalezas) ? prom.fortalezas : [];
    if (fuertes.length) {
      maximo += 6;
      const alineadas = fuertes.filter(m => (MATERIAS_AREA[m] || []).some(x => misAreas.includes(x)) || (m === 'Inglés' && rasgosU.includes('internacional')));
      if (alineadas.length) anota(Math.min(6, alineadas.length * 2), `Se alinea con tus materias fuertes (${alineadas.slice(0, 3).join(', ')})`, 10);
    }

    // ---- Modalidad ----
    if (gustos.modalidad === 'En línea') {
      maximo += 10;
      if (enLinea) anota(10, 'Se cursa en línea, como prefieres', 20);
      else anota(-5, 'Es presencial y preferirías estudiar en línea', 9);
    } else if (gustos.modalidad === 'Presencial') {
      maximo += 4;
      if (enLinea) anota(-15, 'Es en línea y prefieres estudiar presencial', 20);
      else puntos += 4;
    }
    if (pres.trabajo === 'Trabajaría tiempo completo') {
      maximo += 6;
      if (enLinea) anota(6, 'Su modalidad en línea facilita trabajar al mismo tiempo', 11);
    }

    // ---- Plantel (10) ----
    if (plantel.laboratorios === 'Sí' && !enLinea && (misAreas.includes('CI') || misAreas.includes('SA'))) {
      anota(4, 'Tiene áreas que suelen requerir laboratorios y talleres', 8);
    }
    const materias = norm(plantel.materias);
    let materiaPts = 0;
    if (/ingles|frances|aleman|italiano|idioma|portugues|japones|chino/.test(materias) && rasgosU.includes('internacional')) {
      materiaPts += 6; anota(0, 'Tiene enfoque internacional, útil para los idiomas que buscas', 9);
    }
    const materiasPalabras = unique(materias.split(/[^a-z0-9]+/).filter(p => p.length >= 5));
    if (!materiaPts && materiasPalabras.some(p => fichaTexto.includes(p))) {
      materiaPts += 4; anota(0, 'Se relaciona con las materias que mencionaste', 7);
    }
    puntos += Math.min(6, materiaPts);

    const instalaciones = Array.isArray(plantel.instalaciones) ? plantel.instalaciones : [];
    if (instalaciones.length) {
      maximo += 8;
      const destacan = instalaciones.filter(i => {
        const m = INSTALACIONES[i];
        return m && ((m.areas || []).some(x => misAreas.includes(x)) || (m.rasgos || []).some(r => rasgosU.includes(r)));
      });
      if (destacan.length) anota(Math.min(8, destacan.length * 3), `Destaca en lo que valoras: ${destacan.slice(0, 2).map(i => i.toLowerCase()).join(' y ')}`, 11);
    }
    if (plantel.intercambio === 'Muy importante') {
      maximo += 6;
      if (rasgosU.includes('internacional')) anota(6, 'Tiene enfoque internacional para intercambios', 13);
    } else if (plantel.intercambio === 'Me gustaría') {
      maximo += 3;
      if (rasgosU.includes('internacional')) anota(3, 'Tiene enfoque internacional', 7);
    }

    // ---- Presupuesto, tipo de universidad y becas ----
    const monto = Number(pres.presupuesto);
    const quiereBecas = !!pres.becas;
    if (privada) {
      if (Number.isFinite(monto) && monto >= PRIVADA_PRESUPUESTO) anota(7, 'Es privada y tu presupuesto mensual parece suficiente', 15);
      else if (quiereBecas) anota(4, 'Es privada: pregunta por becas, tu presupuesto es limitado', 15);
      else anota(0, 'Es privada y podría superar tu presupuesto', 20);
    } else {
      anota(quiereBecas ? 10 : 8, quiereBecas ? 'Es pública y suele tener programas de beca' : 'Es pública, con cuotas generalmente más bajas', 10);
    }
    const preferida = pres.tipo_inst;
    if (preferida === 'Pública') {
      maximo += 8;
      if (privada) anota(-8, 'Es privada y preferirías una pública', 16);
      else anota(8, 'Es pública, como prefieres', 12);
    } else if (preferida === 'Privada') {
      maximo += 8;
      if (privada) anota(8, 'Es privada, como prefieres', 12);
      else anota(-4, 'Es pública y preferirías una privada', 9);
    }
    if (pres.beca_necesidad === 'Es indispensable para mí' && privada) {
      anota(-8, 'Es privada y necesitas beca: confirma sus programas de beca', 17);
    }

    // ---- Nivel ----
    let soloPosgrado = false;
    if (u.licenciatura === false) {
      puntos -= 45;
      soloPosgrado = true;
      items.push({ t: 'Se enfoca en posgrado: no es la mejor opción para entrar desde el bachillerato', w: 100 });
    }

    const pct = Math.max(3, Math.min(99, Math.round((puntos / maximo) * 100)));
    const afin = !!(miArea && misAreas.includes(miArea)) || coincidencias.length > 0 || otrasAreas.length > 0;
    const razones = items.sort((a, b) => b.w - a.w).map(x => x.t);
    return { puntos, pct, razones, cercana: enCiudad, afin, soloPosgrado };
  }

  function rankear(datos) {
    const ctx = contextoUbicacion(datos);
    const cercania = datos.localidad && datos.localidad.cercania;
    const items = catalog().filter(u => !(UF.excluida && UF.excluida(u))).map((u, orden) => ({ u, orden, ...puntuar(u, datos, ctx) }));
    const hayEnCiudad = items.some(x => x.cercana);
    let lista = items;
    if (cercania === 'Solo en mi ciudad' && hayEnCiudad) {
      lista = items.filter(x => x.cercana || x.u.region === 'En línea');
    } else if (cercania === 'En mi estado' && items.some(x => ctx.estados.has(x.u.estado))) {
      lista = items.filter(x => ctx.estados.has(x.u.estado) || x.u.region === 'En línea');
    }
    lista = [...lista].sort((a, b) => b.puntos - a.puntos || a.orden - b.orden);
    return { lista, ctx, hayEnCiudad, hayEnEstado: ctx.estados.size > 0 };
  }

  Object.assign(UF, { norm, esc, detectarCarreras, puntuar, rankear, contextoUbicacion, areaCodes, shortName, AREAS, AREA_CODE });

  /* ============================================================
     EXPLORAR: búsqueda abierta + filtros detallados
     ============================================================ */
  const STOPWORDS = new Set(('de la el en y a los las un una con para que por del al mi me quiero quisiera busco buscar ' +
    'estudiar estudio carrera carreras universidad universidades universitaria institucion escuela lugar donde ' +
    'cerca muy mas como algo tipo es son ser tiene tengan haya hay o u e se su sus lo le').split(' '));

  const RASGO_SINONIMOS = [
    [/deport/, 'deporte'], [/investig|cientific/, 'investigación'], [/cultur/, 'cultura'],
    [/internacion|extranjer|intercambio/, 'internacional'], [/emprend/, 'emprendimiento'],
    [/innovaci/, 'innovación'], [/tecnolog/, 'tecnología'], [/posgrado|maestria|doctorado/, 'posgrado'],
    [/regional/, 'regional'], [/cercano|tranquil/, 'ambiente cercano'], [/humanis/, 'humanista'],
    [/comunidad|comunitari/, 'comunidad'], [/amplia oferta|variedad/, 'amplia oferta']
  ];
  const REGION_PALABRAS = [
    [/\bnorte\b|\bfrontera\b|\bfronteriz/, 'Norte'],
    [/\boccidente\b|\bbajio\b/, 'Occidente y Bajío'],
    [/\bcentro\b/, 'Centro'],
    [/\bsureste\b|\bsur\b/, 'Sur y Sureste']
  ];

  function interpretarConsulta(texto, universidades) {
    const q = norm(texto);
    const info = { texto: q, tipo: null, region: null, estados: [], areas: [], rasgos: [], temas: [], tokens: [], etiquetas: [] };
    if (!q) return info;

    if (/\bpublic[ao]s?\b/.test(q)) { info.tipo = 'publica'; info.etiquetas.push('Tipo: pública'); }
    else if (/\bprivad[ao]s?\b/.test(q)) { info.tipo = 'privada'; info.etiquetas.push('Tipo: privada'); }
    else if (/distancia|\ben linea\b|virtual|online/.test(q)) { info.tipo = 'distancia'; info.etiquetas.push('Tipo: a distancia'); }

    REGION_PALABRAS.forEach(([re, region]) => {
      if (!info.region && re.test(q)) { info.region = region; info.etiquetas.push(`Región: ${region}`); }
    });

    const estados = unique(universidades.map(u => u.estado).filter(Boolean));
    estados.forEach(estado => {
      if (q.includes(norm(estado))) info.estados.push(estado);
    });
    // ciudades del catálogo: "monterrey" → Nuevo León
    universidades.forEach(u => {
      norm(u.ubicacion).split(/[,/]| y |\bsedes\b/).map(t => t.trim()).filter(t => t.length >= 5).forEach(lugar => {
        if (new RegExp(`\\b${lugar.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(q) && u.estado && !info.estados.includes(u.estado)) {
          info.estados.push(u.estado);
        }
      });
    });
    info.estados.forEach(e => info.etiquetas.push(`Estado: ${e}`));

    const det = detectarCarreras(q);
    info.areas = det.areas;
    info.temas = det.temas;
    det.areas.forEach(a => info.etiquetas.push(`Área: ${AREAS[a]}`));

    RASGO_SINONIMOS.forEach(([re, rasgo]) => {
      if (re.test(q)) { info.rasgos.push(rasgo); info.etiquetas.push(`Destaca: ${rasgo}`); }
    });

    info.tokens = unique(q.split(/[^a-z0-9]+/).filter(t => t.length >= 3 && !STOPWORDS.has(t)));
    return info;
  }

  function fichaTextoCompleto(u) {
    return norm([u.nombre, u.clave, u.ubicacion, u.estado, u.region, u.tipo, (u.areas || []).join(' '),
      (u.rasgos || []).join(' '), (u.palabras || []).join(' '), u.descripcion].join(' '));
  }

  // Devuelve el puntaje y si hubo una coincidencia directa (nombre, lugar o palabra clave de la ficha)
  function relevancia(u, info) {
    let score = 0;
    let directa = false;
    const nombre = norm(`${u.nombre} ${u.clave}`);
    const lugar = norm(`${u.ubicacion} ${u.estado}`);
    const ficha = fichaTextoCompleto(u);
    const codes = areaCodes(u);

    info.tokens.forEach(t => {
      if (nombre.includes(t)) { score += 12; directa = true; }
      else if (lugar.includes(t)) { score += 8; directa = true; }
      else if ((u.palabras || []).some(p => norm(p).includes(t))) { score += 14; directa = true; }
      else if (ficha.includes(t)) score += 3;
    });
    info.areas.forEach(a => { if (codes.includes(a)) score += 8; });
    info.rasgos.forEach(r => { if ((u.rasgos || []).includes(r)) { score += 6; directa = true; } });
    if (info.estados.includes(u.estado)) { score += 8; directa = true; }
    return { score, directa };
  }

  const filtros = { tipo: '', region: '', estado: '', area: '', rasgo: '', licenciatura: false, orden: 'relevancia' };

  function pasaFiltrosDuros(u, info) {
    if (filtros.tipo && u.tipo !== filtros.tipo) return false;
    if (filtros.region && u.region !== filtros.region) return false;
    if (filtros.estado && u.estado !== filtros.estado) return false;
    if (filtros.area && !(u.areas || []).includes(filtros.area)) return false;
    if (filtros.rasgo && !(u.rasgos || []).includes(filtros.rasgo)) return false;
    if (filtros.licenciatura && u.licenciatura === false) return false;
    // Palabras escritas en la búsqueda abierta que funcionan como filtro
    if (info.tipo === 'publica' && !/^Pública|^A distancia/.test(u.tipo || '')) return false;
    if (info.tipo === 'privada' && u.tipo !== 'Privada') return false;
    if (info.tipo === 'distancia' && u.tipo !== 'A distancia') return false;
    if (info.region && u.region !== info.region) return false;
    if (info.estados.length && !info.estados.includes(u.estado)) return false;
    return true;
  }

  function filtrarCatalogo(lista) {
    const input = document.getElementById('universitySearch');
    const info = interpretarConsulta(input ? input.value : '', lista);
    const hayTextoSuave = info.tokens.length > 0 || info.areas.length > 0 || info.rasgos.length > 0;

    const visiblesLista = lista.filter(u => !(UF.excluida && UF.excluida(u)));
    UF._ocultas = lista.length - visiblesLista.length;
    let resultados = visiblesLista.map((u, orden) => ({ u, orden, ...relevancia(u, info) }))
      .filter(x => pasaFiltrosDuros(x.u, info));

    if (hayTextoSuave) {
      const conPuntos = resultados.filter(x => x.score > 0);
      // Si ninguna palabra coincide, se muestra todo lo que pasó los filtros y se avisa
      resultados = conPuntos.length ? conPuntos : resultados;
      UF._sinCoincidencias = conPuntos.length === 0;
      UF._directas = conPuntos.filter(x => x.directa).length;
    } else {
      UF._sinCoincidencias = false;
      UF._directas = 0;
    }

    if (filtros.orden === 'az') {
      resultados.sort((a, b) => a.u.nombre.localeCompare(b.u.nombre, 'es'));
    } else if (filtros.orden === 'estado') {
      resultados.sort((a, b) => (a.u.estado || '').localeCompare(b.u.estado || '', 'es') || a.orden - b.orden);
    } else if (hayTextoSuave) {
      resultados.sort((a, b) => b.score - a.score || a.orden - b.orden);
    }

    const activos = [];
    if (filtros.tipo) activos.push(`Tipo: ${filtros.tipo}`);
    if (filtros.region) activos.push(`Región: ${filtros.region}`);
    if (filtros.estado) activos.push(`Estado: ${filtros.estado}`);
    if (filtros.area) activos.push(`Área: ${filtros.area}`);
    if (filtros.rasgo) activos.push(`Destaca: ${filtros.rasgo}`);
    if (filtros.licenciatura) activos.push('Con licenciatura');
    mostrarInterpretacion(info, activos);
    const alternar = document.getElementById('filterToggle');
    if (alternar) alternar.textContent = activos.length ? `Filtros (${activos.length})` : 'Filtros';
    return resultados.map(x => x.u);
  }

  function mostrarInterpretacion(info, activos) {
    const nodo = document.getElementById('searchInterpretation');
    if (!nodo) return;
    const partes = [...info.etiquetas, ...activos];
    if (!partes.length && !UF._sinCoincidencias && !(UF._directas > 0)) { nodo.hidden = true; nodo.textContent = ''; return; }
    nodo.hidden = false;
    const directas = UF._directas || 0;
    nodo.textContent = UF._sinCoincidencias
      ? 'Ninguna universidad menciona esas palabras; te mostramos todas las que pasan tus filtros.'
      : `Buscando con: ${partes.join(' · ') || 'tus palabras'}` +
        (directas ? ` — ${directas} ${directas === 1 ? 'coincidencia directa va primero' : 'coincidencias directas van primero'}` : '');
  }

  function opcionesDe(lista, campo) {
    return unique(lista.map(u => u[campo]).filter(Boolean)).sort((a, b) => a.localeCompare(b, 'es'));
  }

  function construirFiltros() {
    const vista = document.getElementById('view-explorar');
    const grid = document.getElementById('exploreGrid');
    if (!vista || !grid || document.getElementById('filterBar')) return;
    const lista = catalog();
    const rasgos = unique(lista.flatMap(u => u.rasgos || [])).sort((a, b) => a.localeCompare(b, 'es'));
    const opt = (valores) => valores.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');

    const input = document.getElementById('universitySearch');
    if (input) input.placeholder = 'Ej. medicina pública norte';

    const barra = document.createElement('div');
    barra.className = 'filter-bar';
    barra.id = 'filterBar';
    barra.innerHTML = `
      <label>Tipo<select data-filter="tipo"><option value="">Todos</option>${opt(opcionesDe(lista, 'tipo'))}</select></label>
      <label>Región<select data-filter="region"><option value="">Todas</option>${opt(opcionesDe(lista, 'region'))}</select></label>
      <label>Estado<select data-filter="estado"><option value="">Todos</option>${opt(opcionesDe(lista, 'estado'))}</select></label>
      <label>Área<select data-filter="area"><option value="">Todas</option>${opt(Object.values(AREAS))}</select></label>
      <label>Destaca por<select data-filter="rasgo"><option value="">Cualquiera</option>${opt(rasgos.map(cap).map(r => r.toLowerCase()))}</select></label>
      <label>Ordenar<select data-filter="orden">
        <option value="relevancia">Más relevantes</option><option value="az">Nombre (A–Z)</option><option value="estado">Estado</option>
      </select></label>
      <label class="filter-check"><input type="checkbox" data-filter="licenciatura"> Solo con licenciatura</label>
      <button class="btn-secondary filter-clear" type="button" id="filterClear">Limpiar filtros</button>`;
    const conteo = document.getElementById('catalogCount');
    const alternar = document.createElement('button');
    alternar.type = 'button';
    alternar.className = 'btn-secondary filter-toggle';
    alternar.id = 'filterToggle';
    alternar.setAttribute('aria-expanded', 'false');
    alternar.textContent = 'Filtros';
    alternar.addEventListener('click', () => {
      const abierto = barra.classList.toggle('open');
      alternar.setAttribute('aria-expanded', String(abierto));
    });
    (conteo || grid).insertAdjacentElement('beforebegin', alternar);
    alternar.insertAdjacentElement('afterend', barra);

    const nota = document.createElement('p');
    nota.id = 'searchInterpretation';
    nota.className = 'catalog-count search-interpretation';
    nota.hidden = true;
    nota.setAttribute('aria-live', 'polite');
    barra.insertAdjacentElement('afterend', nota);

    barra.addEventListener('change', event => {
      const control = event.target.closest('[data-filter]');
      if (!control) return;
      const clave = control.dataset.filter;
      filtros[clave] = control.type === 'checkbox' ? control.checked : control.value;
      if (typeof renderExplore === 'function') renderExplore();
    });
    document.getElementById('filterClear').addEventListener('click', () => {
      Object.assign(filtros, { tipo: '', region: '', estado: '', area: '', rasgo: '', licenciatura: false, orden: 'relevancia' });
      barra.querySelectorAll('select').forEach(s => { s.selectedIndex = 0; });
      barra.querySelectorAll('input[type=checkbox]').forEach(c => { c.checked = false; });
      if (input) input.value = '';
      if (typeof renderExplore === 'function') renderExplore();
    });
  }

  Object.assign(UF, { filtrarCatalogo, interpretarConsulta });

  // Permite que el Perfil abra Explorar con filtros ya aplicados
  UF.aplicarFiltros = (f, texto) => {
    Object.assign(filtros, { tipo: '', region: '', estado: '', area: '', rasgo: '', licenciatura: false, orden: 'relevancia' }, f || {});
    const barra = document.getElementById('filterBar');
    if (barra) barra.querySelectorAll('[data-filter]').forEach(c => {
      const k = c.dataset.filter;
      if (c.type === 'checkbox') c.checked = !!filtros[k]; else c.value = filtros[k] ?? '';
    });
    const input = document.getElementById('universitySearch');
    if (input) input.value = texto || '';
    if (typeof renderExplore === 'function') renderExplore();
  };

  /* ============================================================
     SIMULACROS: armado del examen (lógica pura)
     ============================================================ */
  const BANCO = (window.UF_BANCO && window.UF_BANCO.banco) || [];
  const CONSEJOS = (window.UF_BANCO && window.UF_BANCO.consejos) || {};
  const TEMA_UNIVERSIDAD = 'Conoce tu universidad';

  // Toma n preguntas repartidas entre temas (primero los temas preferidos).
  const NIVELES = { f: 'Fácil', m: 'Medio', d: 'Difícil' };
  const ORDEN_NIVEL = { f: 0, m: 1, d: 2 };
  const FALLBACK = { f: ['f', 'm', 'd'], m: ['m', 'd', 'f'], d: ['d', 'm', 'f'] };
  const DESCRIPCION_NIVEL = {
    facil: 'Fácil: conceptos básicos para empezar.',
    medio: 'Medio: mayormente preguntas medias, con algunas fáciles y difíciles.',
    dificil: 'Difícil: problemas de varios pasos y conceptos avanzados.',
    mixto: 'Mixto: del más fácil al más difícil (30% fáciles, 40% medias, 30% difíciles).'
  };

  // Cuántas preguntas de cada nivel lleva un examen de n preguntas
  function planNiveles(nivel, n) {
    let f, d, m;
    if (nivel === 'facil') { f = n; m = 0; d = 0; }
    else if (nivel === 'medio') { f = Math.round(n * 0.25); d = Math.round(n * 0.15); m = n - f - d; }
    else if (nivel === 'dificil') { f = 0; m = Math.round(n * 0.15); d = n - m; }
    else { f = Math.round(n * 0.3); d = Math.round(n * 0.3); m = n - f - d; }
    return shuffle([...Array(f).fill('f'), ...Array(m).fill('m'), ...Array(d).fill('d')]);
  }

  // Toma n preguntas repartidas entre temas (primero los preferidos) y respetando el plan de niveles.
  function elegirBalanceado(pool, n, temasPreferidos, plan) {
    const preferidos = temasPreferidos || [];
    const porTema = new Map();
    shuffle(pool).forEach(q => {
      if (!porTema.has(q.tema)) porTema.set(q.tema, []);
      porTema.get(q.tema).push(q);
    });
    const orden = [
      ...shuffle([...porTema.keys()].filter(t => preferidos.includes(t))),
      ...shuffle([...porTema.keys()].filter(t => !preferidos.includes(t)))
    ];
    const elegidas = [];
    let puntero = 0;
    for (let i = 0; i < n; i++) {
      const deseado = plan ? plan[i] : null;
      let hecho = false;
      const alternativas = deseado === 'm' && Math.random() < 0.5 ? ['m', 'f', 'd'] : (deseado ? FALLBACK[deseado] : [null]);
      for (const nivel of alternativas) {
        for (let k = 0; k < orden.length && !hecho; k++) {
          const tema = orden[(puntero + k) % orden.length];
          const grupo = porTema.get(tema);
          const idx = nivel ? grupo.findIndex(q => (q.n || 'f') === nivel) : (grupo.length ? 0 : -1);
          if (idx >= 0) {
            elegidas.push(grupo.splice(idx, 1)[0]);
            puntero = (puntero + k + 1) % orden.length;
            hecho = true;
          }
        }
        if (hecho) break;
      }
      if (!hecho) break;
    }
    return elegidas;
  }

  // No se generan preguntas de trivia sobre ubicación, tipo o rasgos de la universidad.
  // Esos datos no suelen formar parte de un examen de admisión y no deben sustituir
  // reactivos académicos pertinentes.
  function preguntasDeUniversidad() { return []; }

  function clavePregunta(p) {
    return norm(p.q).replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function sinDuplicados(lista) {
    const ids = new Set();
    const enunciados = new Set();
    return lista.filter(p => {
      const id = String(p.id ?? '');
      const texto = clavePregunta(p);
      if (!texto || ids.has(id) || enunciados.has(texto)) return false;
      ids.add(id); enunciados.add(texto);
      return true;
    });
  }

  function mezclarOpciones(pregunta) {
    if (pregunta.o.length < 3) return { ...pregunta }; // Verdadero/Falso conserva su orden
    const opciones = shuffle(pregunta.o.map((t, i) => ({ t, ok: i === pregunta.c })));
    return { ...pregunta, o: opciones.map(x => x.t), c: opciones.findIndex(x => x.ok) };
  }

  // Materias del bachillerato → temas del banco (para reforzar lo que el usuario dijo que le cuesta)
  const MATERIA_TEMAS = {
    'Matemáticas': ['Matemáticas', 'Razonamiento matemático'], 'Física': ['Física'], 'Química': ['Química'],
    'Biología': ['Biología', 'Salud y cuerpo humano'], 'Español y literatura': ['Comprensión lectora', 'Redacción y gramática', 'Literatura y lenguaje'],
    'Historia y civismo': ['Sociedad e historia', 'Derecho y ciudadanía'], 'Inglés': ['Inglés'],
    'Informática': ['Programación y lógica'], 'Arte': ['Arte y cultura'], 'Economía y contabilidad': ['Economía', 'Contabilidad y finanzas']
  };
  const temasDeMaterias = materias => unique((materias || []).flatMap(m => MATERIA_TEMAS[m] || []));

  function ordenarPorNivel(lista) {
    return shuffle(lista).sort((a, b) => ORDEN_NIVEL[a.n || 'f'] - ORDEN_NIVEL[b.n || 'f']);
  }

  function armarExamen(u, prefs, total, nivelSolicitado) {
    const nivel = nivelSolicitado || prefs.nivel || 'mixto';
    const solicitado = Math.max(4, Number(total) || 12);
    const miArea = AREA_CODE[prefs.area];
    const det = detectarCarreras(prefs.carreras);
    const areasSolicitadas = unique([miArea, ...det.areas].filter(Boolean));
    const areasUni = u ? areaCodes(u) : Object.keys(AREAS);
    // Nunca incorporar áreas ajenas a la universidad seleccionada.
    const areasValidas = areasSolicitadas.filter(a => areasUni.includes(a));
    const refuerzo = temasDeMaterias(prefs.refuerzo);
    const temasPrioridad = unique([...refuerzo, ...det.temas]);

    const generalPool = sinDuplicados(BANCO.filter(q => q.areas.includes('G')));
    const especificasPool = sinDuplicados(BANCO.filter(q =>
      !q.areas.includes('G') && q.areas.some(a => areasValidas.includes(a))
    ));

    // 35% general y 65% del área elegida; no se rellena con otras áreas al azar.
    const nGen = areasValidas.length ? Math.round(solicitado * 0.35) : solicitado;
    const nArea = areasValidas.length ? solicitado - nGen : 0;
    const generales = elegirBalanceado(generalPool, nGen, refuerzo, planNiveles(nivel, nGen));
    const especificas = elegirBalanceado(especificasPool, nArea, temasPrioridad, planNiveles(nivel, nArea));
    const examen = sinDuplicados([...generales, ...especificas]);
    return ordenarPorNivel(examen).map(mezclarOpciones);
  }

  function examenPorTema(tema, cuantas, nivel) {
    const pool = sinDuplicados(BANCO.filter(q => q.tema === tema));
    const n = Math.min(cuantas || 6, pool.length);
    const plan = planNiveles(nivel || 'mixto', n);
    return ordenarPorNivel(elegirBalanceado(pool, n, [], plan)).map(mezclarOpciones);
  }

  function evaluar(preguntas, respuestas) {
    const temas = {};
    const niveles = {};
    let aciertos = 0;
    preguntas.forEach((p, i) => {
      const t = temas[p.tema] || (temas[p.tema] = { ok: 0, total: 0 });
      const nv = p.n || 'f';
      const l = niveles[nv] || (niveles[nv] = { ok: 0, total: 0 });
      t.total++; l.total++;
      if (respuestas[i] === p.c) { t.ok++; l.ok++; aciertos++; }
    });
    const total = preguntas.length;
    const nota = total ? Math.round((aciertos / total) * 100) / 10 : 0;
    return { aciertos, total, nota, temas, niveles };
  }

  function mensajeNota(nota) {
    if (nota >= 9) return 'Excelente resultado: dominas lo esencial. Mantén el ritmo con un simulacro por semana.';
    if (nota >= 7.5) return 'Vas muy bien. Repasa los temas que fallaste y vuelve a intentarlo.';
    if (nota >= 6) return 'Estás en un nivel aprobatorio, pero aún puedes subirlo. Enfócate en tus temas débiles.';
    return 'Necesitas reforzar bases. No te desanimes: estudia los temas marcados y repite el simulacro.';
  }

  // Precisión acumulada por tema en los últimos intentos (más débil primero)
  function precisionPorTema(historial, ultimos) {
    const recientes = historial.slice(0, ultimos || 10);
    const acumulado = {};
    recientes.forEach(intento => {
      Object.entries(intento.temas || {}).forEach(([tema, v]) => {
        const a = acumulado[tema] || (acumulado[tema] = { ok: 0, total: 0 });
        a.ok += v.ok; a.total += v.total;
      });
    });
    return Object.entries(acumulado)
      .map(([tema, v]) => ({ tema, ok: v.ok, total: v.total, pct: Math.round((v.ok / v.total) * 100) }))
      .sort((a, b) => a.pct - b.pct || b.total - a.total);
  }

  function planSemanal(horas, precision) {
    const debiles = precision.filter(t => t.pct < 85 && t.tema !== TEMA_UNIVERSIDAD).slice(0, 3);
    if (!debiles.length || !(horas > 0)) return [];
    const pesos = debiles.map(t => (100 - t.pct) / 100 + 0.1);
    const suma = pesos.reduce((a, b) => a + b, 0);
    return debiles.map((t, i) => ({
      tema: t.tema, pct: t.pct,
      horas: Math.max(0.5, Math.round(((horas * 0.9) * pesos[i] / suma) * 2) / 2)
    }));
  }

  Object.assign(UF, { armarExamen, examenPorTema, evaluar, precisionPorTema, planSemanal, preguntasDeUniversidad, planNiveles });

  /* ============================================================
     ESTADO Y PERSISTENCIA
     ============================================================ */
  const getMetas = () => store.get(KEY_METAS, []);
  const setMetas = metas => store.set(KEY_METAS, metas);
  const getSims = () => store.get(KEY_SIMS, []);
  const addSim = intento => store.set(KEY_SIMS, [intento, ...getSims()].slice(0, 40));
  const getPrefs = () => {
    const guardadas = store.get(KEY_PREFS, {});
    const datos = (typeof datosUsuario !== 'undefined' && datosUsuario && datosUsuario.gustos) || null;
    return {
      area: guardadas.area || (datos && datos.area) || '',
      carreras: guardadas.carreras || '',
      total: guardadas.total || (UF.getAjustes ? UF.getAjustes().preguntas : 12),
      horas: guardadas.horas || 6,
      carpeta: guardadas.carpeta || '',
      nivel: guardadas.nivel || nivelSugerido(datos),
      refuerzo: guardadas.refuerzo || ((typeof datosUsuario !== 'undefined' && datosUsuario && datosUsuario.promedio && datosUsuario.promedio.refuerzo) || [])
    };
  };
  // Si el usuario dijo qué tan preparado está, se sugiere una dificultad inicial
  function nivelSugerido() {
    const prep = (typeof datosUsuario !== 'undefined' && datosUsuario && datosUsuario.promedio && datosUsuario.promedio.preparacion) || '';
    if (/Apenas/.test(prep)) return 'facil';
    if (/mitad/.test(prep)) return 'medio';
    if (/Casi/.test(prep)) return 'dificil';
    return (UF.getAjustes && UF.getAjustes().dificultad) || 'mixto';
  }
  const setPrefs = cambios => store.set(KEY_PREFS, { ...store.get(KEY_PREFS, {}), ...cambios });

  const fechaCorta = iso => {
    try { return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }); } catch { return ''; }
  };
  const diasRestantes = fecha => {
    if (!fecha) return null;
    const limite = new Date(`${fecha}T23:59:59`);
    return Number.isNaN(limite.getTime()) ? null : Math.ceil((limite - Date.now()) / 86400000);
  };
  const textoDias = d => {
    if (d === null) return 'Sin fecha límite';
    if (d > 1) return `Faltan ${d} días`;
    if (d === 1) return 'Falta 1 día';
    if (d === 0) return 'Vence hoy';
    return `Venció hace ${Math.abs(d)} ${Math.abs(d) === 1 ? 'día' : 'días'}`;
  };
  const universidadPorClave = clave => catalog().find(u => u.clave === clave);

  const vista = id => document.getElementById(id);
  const irA = nombre => { if (typeof cambiarVista === 'function') cambiarVista(nombre); };

  /* ============================================================
     VISTA «SIMULACROS»
     ============================================================ */
  let S = null; // simulacro en curso
  let reloj = null;
  const ajustesActuales = () => (UF.getAjustes ? UF.getAjustes() : { tiempo: 0 });
  function detenerReloj() { if (reloj) { clearInterval(reloj); reloj = null; } }
  function arrancarReloj() {
    detenerReloj();
    if (!S || S.fin || !ajustesActuales().tiempo || S.respuestas[S.i] !== undefined) return;
    reloj = setInterval(() => {
      if (!S || S.fin || S.respuestas[S.i] !== undefined) return detenerReloj();
      S.restante -= 1;
      const nodo = document.querySelector('#view-simulacros .sim-timer');
      if (nodo) { nodo.textContent = `⏱ ${S.restante} s`; nodo.classList.toggle('urgente', S.restante <= 10); }
      if (S.restante <= 0) { detenerReloj(); S.respuestas[S.i] = -1; renderSimulacros(); }
    }, 1000);
  }

  const LETRAS = ['A', 'B', 'C', 'D'];

  function resumenContenido(u, prefs, total, nivel) {
    const det = detectarCarreras(prefs.carreras);
    const areas = unique([AREA_CODE[prefs.area], ...det.areas].filter(Boolean)).map(a => AREAS[a]);
    const partes = ['razonamiento, lectura y lógica (general)'];
    if (areas.length) partes.push(`preguntas de ${areas.join(' y ')}`);
    if (u) partes.push(`contenidos limitados a las áreas académicas registradas para ${shortName(u)}`);
    const refuerzo = temasDeMaterias(prefs.refuerzo);
    const extra = refuerzo.length ? ` Se reforzarán las materias que dijiste que te cuestan (${refuerzo.slice(0, 3).join(', ')}).` : '';
    return `Tu simulacro de ${total} preguntas combinará: ${partes.join('; ')}. ${DESCRIPCION_NIVEL[nivel || 'mixto']}${extra}`;
  }

  function renderSimInicio(root) {
    const prefs = getPrefs();
    const lista = catalog();
    const opcionesUni = lista.map(u =>
      `<option value="${esc(u.clave)}" ${u.clave === prefs.carpeta ? 'selected' : ''}>${esc(u.nombre)}</option>`).join('');
    const uni = universidadPorClave(prefs.carpeta) || lista[0];
    const areasDisponibles = (uni?.areas || []).filter(a => AREA_CODE[a]);
    const opcionesArea = areasDisponibles.map(a =>
      `<option value="${esc(a)}" ${a === prefs.area ? 'selected' : ''}>${esc(a)}</option>`).join('');
    const carreraData = window.CARRERAS_UNIVERSIDAD?.[uni?.clave] || null;
    const carrerasVerificadas = carreraData?.estado === 'verificada' ? (carreraData.carreras || []) : [];
    const opcionesCarrera = carrerasVerificadas.map(c => `<option value="${esc(c.nombre)}" ${c.nombre === prefs.carreras ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('');
    const historial = getSims().slice(0, 5);

    root.innerHTML = `
      <div class="catalog-heading"><div>
        <p class="eyebrow">SIMULACROS</p>
        <h1>Simulacros de examen</h1>
        <p>Practica con preguntas según la universidad, tu área y tus intereses. Si fallas, verás la respuesta correcta y por qué.</p>
      </div></div>
      <div class="uf-layout">
        <form class="uf-card uf-form" id="simForm">
          <h2>Prepara tu simulacro</h2>
          <label class="uf-field">Universidad
            <select id="simUni">${opcionesUni}</select>
            <small class="uf-hint">El examen combina razonamiento general con preguntas del área elegida. No se inventan preguntas oficiales ni se mezclan áreas ajenas.</small></label>
          <label class="uf-field">Área de interés
            <select id="simArea"><option value="">Selecciona un área</option>${opcionesArea}</select><small class="uf-hint">Solo se muestran las áreas registradas para esta institución.</small></label>
          <label class="uf-field">Carrera o intereses
            <select id="simCarreras"><option value="">${carrerasVerificadas.length ? "Selecciona una carrera" : "Carreras pendientes de verificación oficial"}</option>${opcionesCarrera}</select><small class="uf-hint">Solo aparecerán carreras respaldadas por una fuente oficial y asociadas a esta institución.</small></label>
          <label class="uf-field">Dificultad
            <select id="simNivel">
              <option value="mixto" ${prefs.nivel === 'mixto' ? 'selected' : ''}>Mixto · de fácil a difícil</option>
              <option value="facil" ${prefs.nivel === 'facil' ? 'selected' : ''}>Fácil · para empezar</option>
              <option value="medio" ${prefs.nivel === 'medio' ? 'selected' : ''}>Medio · nivel de examen</option>
              <option value="dificil" ${prefs.nivel === 'dificil' ? 'selected' : ''}>Difícil · retador</option>
            </select></label>
          <label class="uf-field">Número de preguntas
            <select id="simTotal">
              <option value="6" ${prefs.total === 6 ? 'selected' : ''}>Rápido · 6 preguntas</option>
              <option value="12" ${prefs.total === 12 ? 'selected' : ''}>Estándar · 12 preguntas</option>
              <option value="20" ${prefs.total === 20 ? 'selected' : ''}>Completo · 20 preguntas</option>
            </select></label>
          <p class="uf-hint" id="simHint">${esc(resumenContenido(uni, prefs, prefs.total, prefs.nivel))}</p>
          <p class="uf-error" id="simError" hidden>Selecciona un área disponible o una carrera verificada para personalizar tu simulacro.</p>
          <button class="btn-primary uf-submit" type="submit">Comenzar simulacro</button>
        </form>
        <div class="uf-card">
          <h2>Mis últimos simulacros</h2>
          ${historial.length ? `<ul class="uf-list">${historial.map(h => `
            <li><span><strong>${esc(h.etiqueta)}</strong><small>${esc(fechaCorta(h.fecha))} · ${h.aciertos}/${h.total} correctas${h.nivel ? ' · ' + esc(h.nivel) : ''}</small></span>
            <b class="uf-badge ${h.nota >= 7.5 ? 'ok' : h.nota >= 6 ? 'mid' : 'bad'}">${h.nota.toFixed(1)}</b></li>`).join('')}</ul>`
            : '<p class="uf-empty">Aún no has hecho ningún simulacro. Tu progreso aparecerá aquí y en Metas.</p>'}
        </div>
      </div>`;
  }

  function renderSimPregunta(root) {
    const p = S.preguntas[S.i];
    const total = S.preguntas.length;
    const eleccion = S.respuestas[S.i];
    const respondida = eleccion !== undefined;
    const factorTiempo = { f: 1, m: 1.5, d: 2 }[p.n || 'f'] || 1;
    const limite = Math.round(ajustesActuales().tiempo * factorTiempo);
    if (limite && !respondida && S.restanteIndice !== S.i) { S.restante = limite; S.restanteIndice = S.i; }
    const pct = Math.round((S.i / total) * 100);
    let feedback = '';
    if (respondida) {
      const acierto = eleccion === p.c;
      feedback = `
        <div class="sim-feedback ${acierto ? 'ok' : 'bad'}" role="status">
          <strong>${acierto ? '✓ ¡Correcto!' : (eleccion === -1 ? '⏱ Se acabó el tiempo' : '✗ No es correcta')}</strong>
          ${acierto ? '' : `<p>La respuesta correcta es <b>${LETRAS[p.c]}) ${esc(p.o[p.c])}</b></p>`}
          <p><b>Por qué:</b> ${esc(p.e)}</p>
        </div>`;
    }
    root.innerHTML = `
      <div class="catalog-heading"><div>
        <p class="eyebrow">${esc(S.etiqueta.toUpperCase())}</p>
        <h1>Pregunta ${S.i + 1} de ${total}</h1>
      </div></div>
      <div class="uf-card sim-card">
        ${S.aviso ? `<p class="uf-hint" role="status">${esc(S.aviso)}</p>` : ''}
        <div class="sim-meta"><span class="sim-tema">${esc(p.tema)} <span class="lvl lvl-${p.n || 'f'}">${NIVELES[p.n || 'f']}</span></span>
          ${limite && !respondida ? `<span class="sim-timer ${S.restante <= 10 ? 'urgente' : ''}">⏱ ${S.restante} s</span>` : `<span>${pct}% completado</span>`}</div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <h2 class="sim-question">${esc(p.q)}</h2>
        <div class="sim-options" role="group" aria-label="Opciones de respuesta">
          ${p.o.map((texto, idx) => {
            let clase = 'sim-option';
            if (respondida) {
              if (idx === p.c) clase += ' correct';
              else if (idx === eleccion) clase += ' wrong';
            }
            return `<button type="button" class="${clase}" data-sim-option="${idx}" ${respondida ? 'disabled' : ''}>
              <span class="sim-letter">${LETRAS[idx]}</span><span>${esc(texto)}</span></button>`;
          }).join('')}
        </div>
        ${feedback}
        <div class="sim-actions">
          <button type="button" class="btn-secondary" data-sim-exit>Salir</button>
          <button type="button" class="btn-primary" data-sim-next ${respondida ? '' : 'disabled'}>
            ${S.i + 1 === total ? 'Ver resultados' : 'Siguiente'}</button>
        </div>
        <p class="uf-hint">Atajos: teclas 1–4 para responder y Enter para continuar.</p>
      </div>`;
    const siguiente = root.querySelector('[data-sim-next]');
    if (respondida && siguiente) siguiente.focus({ preventScroll: true });
    arrancarReloj();
  }

  function guardarIntento() {
    if (S.guardado) return;
    S.guardado = true;
    const r = evaluar(S.preguntas, S.respuestas);
    addSim({
      fecha: new Date().toISOString(), etiqueta: S.etiqueta, clave: S.u ? S.u.clave : '',
      aciertos: r.aciertos, total: r.total, nota: r.nota, temas: r.temas, niveles: r.niveles,
      nivel: S.nivelEtiqueta || ''
    });
  }

  function mensajeMeta(clave, nota) {
    const metas = getMetas().filter(m => m.nota && !m.hecha && (!m.clave || m.clave === clave));
    if (!metas.length) return '';
    const m = metas.sort((a, b) => a.nota - b.nota)[0];
    if (nota >= m.nota) return `🎯 ¡Alcanzaste tu meta «${m.titulo}» (${m.nota.toFixed(1)})!`;
    return `🎯 Tu meta «${m.titulo}» es ${m.nota.toFixed(1)}: te faltan ${(m.nota - nota).toFixed(1)} puntos.`;
  }

  function renderSimResultado(root) {
    guardarIntento();
    const r = evaluar(S.preguntas, S.respuestas);
    const filasTemas = Object.entries(r.temas)
      .map(([tema, v]) => ({ tema, ...v, pct: Math.round((v.ok / v.total) * 100) }))
      .sort((a, b) => a.pct - b.pct);
    const falladas = S.preguntas.map((p, i) => ({ p, i })).filter(x => S.respuestas[x.i] !== x.p.c);
    const temasFallados = unique(falladas.map(x => x.p.tema));
    const metaTexto = mensajeMeta(S.u ? S.u.clave : '', r.nota);

    root.innerHTML = `
      <div class="catalog-heading"><div>
        <p class="eyebrow">RESULTADOS</p>
        <h1>Tu resultado</h1>
        <p>${esc(S.etiqueta)}</p>
      </div></div>
      <div class="uf-card sim-score">
        <div class="sim-score-number ${r.nota >= 7.5 ? 'ok' : r.nota >= 6 ? 'mid' : 'bad'}">${r.nota.toFixed(1)}</div>
        <div>
          <strong>${r.aciertos} de ${r.total} respuestas correctas</strong>
          <p>${esc(mensajeNota(r.nota))}</p>
          ${metaTexto ? `<p class="sim-meta-msg">${esc(metaTexto)}</p>` : ''}
        </div>
      </div>
      ${Object.keys(r.niveles).length > 1 ? `
      <div class="uf-card">
        <h2>Resultado por dificultad</h2>
        <ul class="uf-bars">${['f', 'm', 'd'].filter(k => r.niveles[k]).map(k => {
          const v = r.niveles[k]; const pct = Math.round((v.ok / v.total) * 100);
          return `<li><span class="uf-bar-label"><span class="lvl lvl-${k}">${NIVELES[k]}</span> <small>${v.ok}/${v.total}</small></span>
          <span class="uf-bar"><span class="uf-bar-fill ${pct >= 80 ? 'ok' : pct >= 50 ? 'mid' : 'bad'}" style="width:${pct}%"></span></span></li>`;
        }).join('')}</ul>
        <p class="uf-hint">Si aciertas casi todo lo fácil y fallas lo difícil, repasa los temas marcados y sube de nivel poco a poco.</p>
      </div>` : ''}
      <div class="uf-card">
        <h2>Resultado por tema</h2>
        <ul class="uf-bars">${filasTemas.map(t => `
          <li><span class="uf-bar-label">${esc(t.tema)} <small>${t.ok}/${t.total}</small></span>
          <span class="uf-bar"><span class="uf-bar-fill ${t.pct >= 80 ? 'ok' : t.pct >= 50 ? 'mid' : 'bad'}" style="width:${t.pct}%"></span></span></li>`).join('')}
        </ul>
      </div>
      ${temasFallados.length ? `
      <div class="uf-card">
        <h2>Qué repasar</h2>
        ${temasFallados.map(tema => `
          <div class="uf-tip"><strong>${esc(tema)}</strong>
            <ul>${(CONSEJOS[tema] || []).map(c => `<li>${esc(c)}</li>`).join('')}</ul>
          </div>`).join('')}
      </div>
      <div class="uf-card">
        <h2>Revisa tus errores</h2>
        ${falladas.map(({ p, i }) => `
          <details class="uf-review">
            <summary>${i + 1}. <span class="lvl lvl-${p.n || 'f'}">${NIVELES[p.n || 'f']}</span> ${esc(p.q.length > 90 ? p.q.slice(0, 90) + '…' : p.q)}</summary>
            <p class="uf-wrong">Tu respuesta: ${(S.respuestas[i] === undefined || S.respuestas[i] === -1) ? 'sin responder (tiempo agotado)' : `${LETRAS[S.respuestas[i]]}) ${esc(p.o[S.respuestas[i]])}`}</p>
            <p class="uf-right">Correcta: ${LETRAS[p.c]}) ${esc(p.o[p.c])}</p>
            <p><b>Por qué:</b> ${esc(p.e)}</p>
          </details>`).join('')}
      </div>` : '<div class="uf-card"><h2>¡Sin errores!</h2><p class="uf-empty">Respondiste todo correctamente. Prueba un simulacro más largo para retarte.</p></div>'}
      <div class="uf-actions">
        ${falladas.length ? '<button type="button" class="btn-secondary" data-sim-retry>Repetir solo las falladas</button>' : ''}
        <button type="button" class="btn-secondary" data-sim-new>Nuevo simulacro</button>
        <button type="button" class="btn-primary" data-sim-goals>Ver mis metas</button>
      </div>`;
  }

  function renderSimulacros() {
    const root = vista('view-simulacros');
    if (!root) return;
    if (!S) { detenerReloj(); renderSimInicio(root); }
    else if (S.fin) { detenerReloj(); renderSimResultado(root); }
    else renderSimPregunta(root);
  }

  function responder(indice) {
    if (!S || S.fin || S.respuestas[S.i] !== undefined) return;
    detenerReloj();
    if (indice < 0 || indice >= S.preguntas[S.i].o.length) return;
    S.respuestas[S.i] = indice;
    renderSimulacros();
  }

  function siguiente() {
    if (!S || S.fin || S.respuestas[S.i] === undefined) return;
    if (S.i + 1 >= S.preguntas.length) S.fin = true; else S.i++;
    renderSimulacros();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const NIVEL_TEXTO = { facil: 'Fácil', medio: 'Medio', dificil: 'Difícil', mixto: 'Mixto' };
  function iniciar(u, preguntas, etiqueta, nivelEtiqueta) {
    S = { u, preguntas, respuestas: [], i: 0, fin: false, guardado: false, etiqueta, nivelEtiqueta: nivelEtiqueta || '' };
    renderSimulacros();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }


  function abrirSimulacro(ref) {
    const u = catalog().find(x => x.clave === ref || x.nombre === ref);
    if (u) setPrefs({ carpeta: u.clave });
    S = null;
    irA('simulacros');
  }

  function practicarTema(tema) {
    const nivel = getPrefs().nivel;
    const preguntas = examenPorTema(tema, 6, nivel);
    if (!preguntas.length) return;
    irA('simulacros');
    iniciar(null, preguntas, `Práctica: ${tema}`, NIVEL_TEXTO[nivel]);
  }

  function manejarClickSimulacros(event) {
    const el = event.target.closest('button');
    if (!el) return;
    if (el.hasAttribute('data-sim-option')) return responder(Number(el.dataset.simOption));
    if (el.hasAttribute('data-sim-next')) return siguiente();
    if (el.hasAttribute('data-sim-exit')) {
      if (S && !S.fin && S.respuestas.length && !confirm('¿Salir del simulacro? Se perderá tu avance.')) return;
      S = null; return renderSimulacros();
    }
    if (el.hasAttribute('data-sim-new')) { S = null; return renderSimulacros(); }
    if (el.hasAttribute('data-sim-goals')) { S = null; return irA('metas'); }
    if (el.hasAttribute('data-sim-retry') && S) {
      const falladas = S.preguntas.filter((p, i) => S.respuestas[i] !== p.c).map(mezclarOpciones);
      return iniciar(S.u, falladas, `${S.etiqueta} · repaso de errores`);
    }
  }

  function manejarSubmitSimulacro(event) {
    if (event.target.id !== 'simForm') return;
    event.preventDefault();
    const area = vista('simArea').value;
    const carreras = vista('simCarreras').value.trim();
    if (!area && !carreras) { vista('simError').textContent = 'Selecciona un área disponible para personalizar tu simulacro.'; vista('simError').hidden = false; return; }
    const clave = vista('simUni').value;
    const total = Number(vista('simTotal').value) || 12;
    const nivel = vista('simNivel') ? vista('simNivel').value : 'mixto';
    setPrefs({ area, carreras, total, carpeta: clave, nivel });
    const u = universidadPorClave(clave);
    const prefs = getPrefs();
    const preguntas = armarExamen(u, { area, carreras, refuerzo: prefs.refuerzo }, total, nivel);
    if (!preguntas.length) { vista('simError').textContent = 'Aún no hay suficientes preguntas verificadas para esa combinación. Elige otra área disponible.'; vista('simError').hidden = false; return; }
    iniciar(u, preguntas, `Simulacro ${u ? shortName(u) : ''}`.trim(), NIVEL_TEXTO[nivel]);
    if (preguntas.length < total) { S.aviso = `Se generaron ${preguntas.length} preguntas únicas y pertinentes. No se repitieron ni se añadieron preguntas de otras áreas para completar ${total}.`; renderSimulacros(); }
  }

  function manejarCambioSimulacro(event) {
    if (!['simUni', 'simArea', 'simCarreras', 'simTotal', 'simNivel'].includes(event.target.id)) return;
    const hint = vista('simHint');
    if (!hint) return;
    const u = universidadPorClave(vista('simUni').value);
    if (event.target.id === 'simUni') {
      const areaSelect = vista('simArea');
      const carreraSelect = vista('simCarreras');
      const areas = (u?.areas || []).filter(a => AREA_CODE[a]);
      areaSelect.innerHTML = '<option value="">Selecciona un área</option>' + areas.map(a => `<option value="${esc(a)}">${esc(a)}</option>`).join('');
      const info = window.CARRERAS_UNIVERSIDAD?.[u?.clave];
      const carreras = info?.estado === 'verificada' ? (info.carreras || []) : [];
      carreraSelect.innerHTML = `<option value="">${carreras.length ? 'Selecciona una carrera' : 'Carreras pendientes de verificación oficial'}</option>` + carreras.map(c => `<option value="${esc(c.nombre)}">${esc(c.nombre)}</option>`).join('');
      setPrefs({ area: '', carreras: '', carpeta: u?.clave || '' });
    }
    hint.textContent = resumenContenido(u, { area: vista('simArea').value, carreras: vista('simCarreras').value, refuerzo: getPrefs().refuerzo }, Number(vista('simTotal').value) || 12, vista('simNivel') ? vista('simNivel').value : 'mixto');
    const error = vista('simError');
    if (error) error.hidden = true;
  }

  function manejarTeclado(event) {
    const root = vista('view-simulacros');
    if (!root || root.style.display === 'none' || !S || S.fin) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test((event.target.tagName || ''))) return;
    if (/^[1-4]$/.test(event.key)) responder(Number(event.key) - 1);
    else if ((event.key === 'Enter' || event.key === 'ArrowRight') && S.respuestas[S.i] !== undefined) {
      if (event.target.closest && event.target.closest('[data-sim-next]') && event.key === 'Enter') return; // el botón ya lo maneja
      siguiente();
    }
  }

  /* ============================================================
     VISTA «METAS»
     ============================================================ */
  const TIPOS_META = ['Subir mi promedio', 'Aprobar el examen de admisión', 'Dominar un tema', 'Otra meta'];
  const CONSEJOS_GENERALES = [
    'Estudia en bloques de 25–45 minutos con descansos cortos: rindes más y te cansas menos.',
    'Practica recordando (tarjetas, explicar en voz alta, simulacros) en lugar de solo releer.',
    'Repasa con espaciado: al día siguiente, a la semana y a las dos semanas.',
    'Revisa cada error: anota por qué fallaste y cómo se resuelve; ahí está la mejora.',
    'Duerme bien antes del examen y haz al menos un simulacro con tiempo límite.'
  ];

  function mejorNota(clave) {
    const intentos = getSims().filter(s => !clave || s.clave === clave);
    return intentos.length ? Math.max(...intentos.map(s => s.nota)) : null;
  }

  function renderMetaItem(m) {
    const u = m.clave ? universidadPorClave(m.clave) : null;
    const mejor = m.nota ? mejorNota(m.clave) : null;
    const auto = m.nota && mejor !== null;
    const alcanzada = auto && mejor >= m.nota;
    const pct = auto ? Math.min(100, Math.round((mejor / m.nota) * 100)) : (m.progreso || 0);
    const completa = m.hecha || alcanzada;
    const dias = diasRestantes(m.fecha);
    let nota = '';
    if (m.nota) {
      nota = auto
        ? (alcanzada ? `¡Meta alcanzada! Tu mejor simulacro es ${mejor.toFixed(1)} de ${m.nota.toFixed(1)}.`
          : `Mejor simulacro: ${mejor.toFixed(1)} de ${m.nota.toFixed(1)}. Te faltan ${(m.nota - mejor).toFixed(1)} puntos.`)
        : `Meta: ${m.nota.toFixed(1)}. Haz un simulacro para medir tu avance.`;
    }
    return `
      <article class="meta-item ${completa ? 'done' : ''}" data-meta-id="${esc(m.id)}">
        <div class="meta-top">
          <label class="meta-check"><input type="checkbox" data-meta-toggle ${m.hecha ? 'checked' : ''}>
            <span class="meta-title">${esc(m.titulo)}</span></label>
          <button type="button" class="meta-delete" data-meta-del aria-label="Eliminar meta ${esc(m.titulo)}">✕</button>
        </div>
        <p class="meta-sub">${esc(m.tipo)}${u ? ` · ${esc(shortName(u))}` : ''} · ${esc(textoDias(dias))}</p>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        ${m.nota ? `<p class="meta-note">${esc(nota)}</p>` : `
          <label class="meta-range">Mi avance: <b>${pct}%</b>
            <input type="range" min="0" max="100" step="5" value="${pct}" data-meta-progress aria-label="Avance de la meta"></label>`}
        ${u ? `<div class="meta-actions"><button type="button" class="btn-secondary" data-meta-practice="${esc(u.clave)}">Practicar para ${esc(shortName(u))}</button></div>` : ''}
      </article>`;
  }

  function renderMetas() {
    const root = vista('view-metas');
    if (!root) return;
    const metas = getMetas();
    const sims = getSims();
    const prefs = getPrefs();
    const precision = precisionPorTema(sims, 10);
    const plan = planSemanal(prefs.horas, precision);
    const datos = (typeof datosUsuario !== 'undefined' && datosUsuario && datosUsuario.promedio) || null;
    const sugerida = datos && Number.isFinite(datos.promedio) ? Math.min(10, Math.round((datos.promedio + 0.5) * 10) / 10) : null;
    const ultimas = sims.slice(0, 8).reverse();

    root.innerHTML = `
      <div class="catalog-heading"><div>
        <p class="eyebrow">METAS</p>
        <h1>Mis metas</h1>
        <p>Define lo que quieres lograr, mide tu avance con simulacros y recibe un plan para mejorar tus calificaciones.</p>
      </div></div>

      <div class="uf-layout">
        <form class="uf-card uf-form" id="metaForm">
          <h2>Nueva meta</h2>
          <label class="uf-field">¿Qué quieres lograr?
            <input id="metaTitulo" type="text" maxlength="90" required placeholder="Ej. Entrar a Medicina en la UANL"></label>
          <label class="uf-field">Tipo de meta
            <select id="metaTipo">${TIPOS_META.map(t => `<option>${esc(t)}</option>`).join('')}</select></label>
          <label class="uf-field">Universidad (opcional)
            <select id="metaUni"><option value="">Sin universidad en particular</option>
              ${catalog().map(u => `<option value="${esc(u.clave)}">${esc(u.nombre)}</option>`).join('')}</select></label>
          <label class="uf-field">Calificación objetivo en simulacros (0–10, opcional)
            <input id="metaNota" type="number" min="1" max="10" step="0.1" placeholder="${sugerida ? `Ej. ${sugerida}` : 'Ej. 8.5'}"></label>
          ${sugerida ? `<p class="uf-hint">Con tu promedio de ${datos.promedio}, una meta realista para empezar es ${sugerida}.</p>` : ''}
          <label class="uf-field">Fecha límite (opcional)
            <input id="metaFecha" type="date"></label>
          <button class="btn-primary uf-submit" type="submit">Guardar meta</button>
        </form>

        <div class="uf-card">
          <h2>Mis metas activas</h2>
          ${metas.length ? `<div class="meta-list">${metas.map(renderMetaItem).join('')}</div>`
            : '<p class="uf-empty">Todavía no tienes metas. Crea la primera: por ejemplo, sacar 8.5 en un simulacro de tu universidad favorita.</p>'}
        </div>
      </div>

      <div class="uf-card">
        <h2>Mi progreso en simulacros</h2>
        ${sims.length ? `
          <div class="uf-chart" role="img" aria-label="Calificaciones de tus últimos simulacros">
            ${ultimas.map(s => `<div class="uf-chart-col" title="${esc(s.etiqueta)}: ${s.nota.toFixed(1)}">
              <span class="uf-chart-bar ${s.nota >= 7.5 ? 'ok' : s.nota >= 6 ? 'mid' : 'bad'}" style="height:${Math.max(6, s.nota * 10)}%"></span>
              <small>${s.nota.toFixed(1)}</small></div>`).join('')}
          </div>
          <h3 class="uf-sub">Tus temas, del más débil al más fuerte</h3>
          <ul class="uf-bars">${precision.map(t => `
            <li><span class="uf-bar-label">${esc(t.tema)} <small>${t.pct}%</small></span>
            <span class="uf-bar"><span class="uf-bar-fill ${t.pct >= 80 ? 'ok' : t.pct >= 50 ? 'mid' : 'bad'}" style="width:${t.pct}%"></span></span>
            ${t.tema !== TEMA_UNIVERSIDAD && t.pct < 85 ? `<button type="button" class="uf-link" data-practice-tema="${esc(t.tema)}">Practicar</button>` : ''}</li>`).join('')}
          </ul>`
          : `<p class="uf-empty">Aún no hay datos. Haz un simulacro y aquí verás tu evolución y tus temas débiles.</p>
             <button type="button" class="btn-primary uf-submit" data-go-sim>Hacer mi primer simulacro</button>`}
      </div>

      <div class="uf-card">
        <h2>Mi plan semanal para mejorar</h2>
        <label class="uf-field uf-inline">Horas de estudio por semana
          <input id="planHoras" type="number" min="1" max="60" step="1" value="${prefs.horas}"></label>
        ${plan.length ? `<ul class="uf-list">${plan.map(p => `
          <li><span><strong>${esc(p.tema)}</strong><small>${esc((CONSEJOS[p.tema] || [''])[0])}</small></span>
          <b class="uf-badge mid">${p.horas} h</b></li>`).join('')}</ul>
          <p class="uf-hint">Se reparte el 90% de tus horas según tus temas más débiles; usa el resto para repasar lo que ya dominas.</p>`
          : (sims.length ? '<p class="uf-empty">¡Vas muy bien! Todos tus temas superan el 85%. Mantén un simulacro por semana para conservar el nivel.</p>'
            : '<p class="uf-empty">Cuando completes un simulacro, aquí aparecerá tu plan según tus temas más débiles.</p>')}
      </div>

      <div class="uf-card">
        <details class="uf-review" open>
          <summary>Consejos para mejorar tus calificaciones</summary>
          <ul class="uf-tips">${CONSEJOS_GENERALES.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
        </details>
      </div>`;
  }

  function manejarClickMetas(event) {
    const el = event.target.closest('button, input[data-meta-toggle]');
    if (!el) return;
    const item = el.closest('[data-meta-id]');
    if (el.hasAttribute('data-meta-del') && item) {
      if (!confirm('¿Eliminar esta meta?')) return;
      setMetas(getMetas().filter(m => m.id !== item.dataset.metaId));
      return renderMetas();
    }
    if (el.hasAttribute('data-meta-practice')) return abrirSimulacro(el.dataset.metaPractice);
    if (el.hasAttribute('data-practice-tema')) return practicarTema(el.dataset.practiceTema);
    if (el.hasAttribute('data-go-sim')) { S = null; return irA('simulacros'); }
  }

  function manejarCambioMetas(event) {
    const el = event.target;
    const item = el.closest && el.closest('[data-meta-id]');
    if (item && el.hasAttribute('data-meta-toggle')) {
      setMetas(getMetas().map(m => m.id === item.dataset.metaId ? { ...m, hecha: el.checked } : m));
      return renderMetas();
    }
    if (item && el.hasAttribute('data-meta-progress')) {
      setMetas(getMetas().map(m => m.id === item.dataset.metaId ? { ...m, progreso: Number(el.value) } : m));
      return renderMetas();
    }
    if (el.id === 'planHoras') {
      const horas = Math.max(1, Math.min(60, Number(el.value) || 6));
      setPrefs({ horas });
      renderMetas();
    }
  }

  function manejarSubmitMetas(event) {
    if (event.target.id !== 'metaForm') return;
    event.preventDefault();
    const titulo = vista('metaTitulo').value.trim();
    if (!titulo) return;
    const nota = parseFloat(vista('metaNota').value);
    const clave = vista('metaUni').value;
    const meta = {
      id: `m${Date.now()}${Math.floor(Math.random() * 1000)}`,
      titulo, tipo: vista('metaTipo').value, clave,
      nota: Number.isFinite(nota) && nota > 0 && nota <= 10 ? Math.round(nota * 10) / 10 : null,
      fecha: vista('metaFecha').value || '', progreso: 0, hecha: false, creada: new Date().toISOString()
    };
    setMetas([meta, ...getMetas()].slice(0, 30));
    renderMetas();
  }

  Object.assign(UF, { abrirSimulacro, practicarTema, renderMetas, renderSimulacros, _estado: () => S,
    reiniciarSimulacro: () => { S = null; renderSimulacros(); } });

  /* ============================================================
     ARRANQUE
     ============================================================ */
  function iniciarUF() {
    construirFiltros();

    const simulacros = vista('view-simulacros');
    if (simulacros) {
      simulacros.addEventListener('click', manejarClickSimulacros);
      simulacros.addEventListener('submit', manejarSubmitSimulacro);
      simulacros.addEventListener('change', manejarCambioSimulacro);
      simulacros.addEventListener('input', manejarCambioSimulacro);
    }
    const metas = vista('view-metas');
    if (metas) {
      metas.addEventListener('click', manejarClickMetas);
      metas.addEventListener('change', manejarCambioMetas);
      metas.addEventListener('submit', manejarSubmitMetas);
    }
    document.addEventListener('keydown', manejarTeclado);

    // Al entrar a Metas o Simulacros se vuelve a dibujar con los datos más recientes
    if (typeof window.cambiarVista === 'function') {
      const original = window.cambiarVista;
      window.cambiarVista = function (nombre) {
        original(nombre);
        if (nombre === 'metas') renderMetas();
        if (nombre === 'simulacros') renderSimulacros();
        if (nombre === 'explorar' && typeof renderExplore === 'function') renderExplore();
      };
    }
    renderMetas();
    renderSimulacros();
    if (typeof renderExplore === 'function') renderExplore();
  }

  iniciarUF();
})();
