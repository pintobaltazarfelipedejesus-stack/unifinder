/* ============================================================
   UniFinder · PERFIL: centro de funciones personalizadas
   1) Recomendaciones personalizadas   5) Orientación vocacional
   2) Filtrar universidades            6) Opciones cercanas
   3) Comparar opciones                7) Evitar búsquedas innecesarias
   4) Guardar favoritas
   Todo se guarda en este navegador, junto al perfil.
   ============================================================ */
(function () {
  'use strict';
  const UF = window.UF;
  if (!UF || typeof universities === 'undefined') return;

  /* ---------- utilidades ---------- */
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const unique = l => [...new Set(l)];
  const K = { datos: 'unifinder-datos', req: 'unifinder-requisitos', desc: 'unifinder-descartadas', comp: 'unifinder-comparar', voc: 'unifinder-vocacional', ubic: 'unifinder-ubicacion', tab: 'unifinder-hub-tab' };
  const leer = (k, def) => { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : def; } catch { return def; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const porNombre = n => universities.find(u => u.nombre === n);
  const porClave = c => universities.find(u => u.clave === c);
  const corto = u => { const m = /\(([^)]+)\)/.exec(u.nombre || ''); return m ? m[1] : u.nombre; };
  const AREAS = { CI: 'Ciencias e Ingeniería', SA: 'Salud', CS: 'Ciencias Sociales', AH: 'Artes y Humanidades', NE: 'Negocios y Economía' };
  const ESTADOS = ['Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango',
    'Estado de México', 'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro',
    'Quintana Roo', 'San Luis Potosí', 'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'];

  /* Estados que comparten frontera (para «opciones cercanas») */
  const VECINOS = (() => {
    const base = {
      'Aguascalientes': ['Zacatecas', 'Jalisco'], 'Baja California': ['Baja California Sur', 'Sonora'], 'Campeche': ['Yucatán', 'Quintana Roo', 'Tabasco'],
      'Chiapas': ['Tabasco', 'Veracruz', 'Oaxaca'], 'Chihuahua': ['Sonora', 'Sinaloa', 'Durango', 'Coahuila'], 'Ciudad de México': ['Estado de México', 'Morelos'],
      'Coahuila': ['Durango', 'Zacatecas', 'Nuevo León'], 'Colima': ['Jalisco', 'Michoacán'], 'Durango': ['Sinaloa', 'Nayarit', 'Zacatecas'],
      'Estado de México': ['Hidalgo', 'Querétaro', 'Michoacán', 'Guerrero', 'Morelos', 'Puebla', 'Tlaxcala'], 'Guanajuato': ['Querétaro', 'San Luis Potosí', 'Zacatecas', 'Jalisco', 'Michoacán'],
      'Guerrero': ['Michoacán', 'Morelos', 'Puebla', 'Oaxaca'], 'Hidalgo': ['San Luis Potosí', 'Querétaro', 'Tlaxcala', 'Puebla', 'Veracruz'],
      'Jalisco': ['Nayarit', 'Zacatecas', 'San Luis Potosí'], 'Michoacán': ['Querétaro'], 'Morelos': ['Puebla'], 'Nayarit': ['Sinaloa', 'Zacatecas'],
      'Nuevo León': ['Zacatecas', 'San Luis Potosí', 'Tamaulipas'], 'Oaxaca': ['Puebla', 'Veracruz'], 'Puebla': ['Veracruz', 'Tlaxcala'], 'Querétaro': ['San Luis Potosí'],
      'Quintana Roo': ['Yucatán'], 'San Luis Potosí': ['Zacatecas', 'Tamaulipas', 'Veracruz'], 'Sinaloa': ['Sonora'], 'Tabasco': ['Veracruz'], 'Tamaulipas': ['Veracruz']
    };
    const mapa = {};
    Object.entries(base).forEach(([a, lista]) => lista.forEach(b => { (mapa[a] = mapa[a] || new Set()).add(b); (mapa[b] = mapa[b] || new Set()).add(a); }));
    return Object.fromEntries(Object.entries(mapa).map(([k, v]) => [k, [...v]]));
  })();

  const EJEMPLOS = {
    CI: ['Ingeniería en Sistemas', 'Ingeniería Civil', 'Mecatrónica', 'Matemáticas', 'Física', 'Química', 'Biotecnología', 'Ciencias de Datos'],
    SA: ['Medicina', 'Enfermería', 'Odontología', 'Nutrición', 'Psicología clínica', 'Fisioterapia', 'Veterinaria'],
    CS: ['Derecho', 'Psicología', 'Ciencias Políticas', 'Comunicación', 'Pedagogía', 'Trabajo Social', 'Relaciones Internacionales'],
    AH: ['Diseño Gráfico', 'Arquitectura', 'Artes Visuales', 'Literatura', 'Filosofía', 'Música', 'Idiomas'],
    NE: ['Administración', 'Contaduría', 'Economía', 'Mercadotecnia', 'Finanzas', 'Turismo', 'Negocios Internacionales']
  };

  /* ============================================================
     1) PERSISTENCIA de las respuestas del asistente
     ============================================================ */
  function restaurarDatos() {
    const g = leer(K.datos, null);
    if (!g || typeof g !== 'object') return;
    Object.keys(datosUsuario).forEach(k => {
      if (g[k]) {
        datosUsuario[k] = g[k];
        try { marcarTarjetaCompletada(k); } catch { /* la tarjeta puede no existir */ }
      }
    });
    if (typeof actualizarEstadoBusqueda === 'function') actualizarEstadoBusqueda();
  }
  if (typeof window.actualizarEstadoBusqueda === 'function') {
    const original = window.actualizarEstadoBusqueda;
    window.actualizarEstadoBusqueda = function () { original(); guardar(K.datos, datosUsuario); pintarSiVisible(); };
  }

  /* ============================================================
     7) REQUISITOS Y DESCARTADAS (evitar búsquedas innecesarias)
     ============================================================ */
  const REQ_BASE = { activo: false, tipo: '', soloLic: false, region: '', estado: '', area: '', modalidad: '' };
  let req = { ...REQ_BASE, ...leer(K.req, {}) };
  let descartadas = leer(K.desc, []);
  let comparar = leer(K.comp, []).filter(c => porClave(c)).slice(0, 3);

  const esPublica = u => /^Pública|^Centro/.test(u.tipo || '') || u.tipo === 'A distancia';
  function cumple(u, r) {
    if (r.tipo === 'Pública' && !esPublica(u)) return false;
    if (r.tipo === 'Privada' && u.tipo !== 'Privada') return false;
    if (r.soloLic && u.licenciatura === false) return false;
    const sinSede = u.region === 'En línea' || u.region === 'Nacional';
    if (r.region && !sinSede && u.region !== r.region) return false;
    if (r.estado && !sinSede && u.estado !== r.estado) return false;
    if (r.area && !(u.areas || []).includes(AREAS[r.area] || r.area)) return false;
    if (r.modalidad === 'Presencial' && u.tipo === 'A distancia') return false;
    if (r.modalidad === 'En línea' && u.tipo !== 'A distancia') return false;
    return true;
  }
  UF.excluida = u => descartadas.includes(u.clave) || (req.activo && !cumple(u, req));
  const visibles = () => universities.filter(u => !UF.excluida(u));
  const guardarReq = () => guardar(K.req, req);
  const guardarDesc = () => guardar(K.desc, descartadas);

  function alternarDescartar(clave) {
    descartadas = descartadas.includes(clave) ? descartadas.filter(c => c !== clave) : [...descartadas, clave];
    comparar = comparar.filter(c => !descartadas.includes(c));
    guardarDesc(); guardar(K.comp, comparar);
    refrescarTodo();
  }

  /* ============================================================
     3) COMPARAR
     ============================================================ */
  function alternarComparar(clave) {
    if (comparar.includes(clave)) comparar = comparar.filter(c => c !== clave);
    else if (comparar.length >= 3) { aviso('Puedes comparar hasta 3 universidades. Quita una para agregar otra.'); return; }
    else comparar = [...comparar, clave];
    guardar(K.comp, comparar);
    refrescarTodo();
  }

  /* ============================================================
     UBICACIÓN del usuario (para «cercanas» y filtros)
     ============================================================ */
  function ubicacion() {
    const g = leer(K.ubic, {});
    const loc = (typeof datosUsuario !== 'undefined' && datosUsuario.localidad) || {};
    const estado = g.estado || loc.estado || '';
    const ciudad = g.ciudad || loc.ciudad || '';
    let est = estado;
    if (!est && ciudad) {
      const ctx = UF.contextoUbicacion({ localidad: { ciudad } });
      est = [...ctx.estados][0] || '';
    }
    return { estado: est, ciudad, region: (universities.find(u => u.estado === est) || {}).region || '' };
  }

  /* ============================================================
     5) ORIENTACIÓN VOCACIONAL
     ============================================================ */
  const PREGUNTAS_VOC = [
    ['En un proyecto de la escuela prefieres…', { CI: 'Investigar, medir y probar ideas', SA: 'Cuidar de otros y resolver necesidades de salud', CS: 'Analizar problemas de la sociedad y proponer reglas', AH: 'Crear algo original: diseño, texto o arte', NE: 'Organizar el plan, el dinero y convencer a otros' }],
    ['¿Qué videos o noticias te dan más curiosidad?', { CI: 'Tecnología, ciencia y cómo funcionan las cosas', SA: 'Cuerpo humano, salud y bienestar', CS: 'Política, derechos y cómo viven las personas', AH: 'Arte, música, cine o literatura', NE: 'Negocios, emprendimientos y economía' }],
    ['Un fin de semana libre, lo más probable es que…', { CI: 'Armes o programes un proyecto', SA: 'Seas voluntario(a) en una campaña de salud', CS: 'Leas o debatas sobre temas sociales', AH: 'Dibujes, escribas o toques música', NE: 'Vendas algo o planees un negocio' }],
    ['Tu mayor fortaleza es…', { CI: 'El razonamiento lógico', SA: 'La empatía y la paciencia', CS: 'Argumentar y entender a la gente', AH: 'La imaginación y la sensibilidad', NE: 'El liderazgo y la negociación' }],
    ['¿Qué materia disfrutas más?', { CI: 'Matemáticas o Física', SA: 'Biología o Química', CS: 'Historia, civismo o psicología', AH: 'Literatura, arte o idiomas', NE: 'Economía o contabilidad' }],
    ['Te sentirías orgulloso(a) de…', { CI: 'Inventar o resolver un problema técnico', SA: 'Mejorar la salud de alguien', CS: 'Lograr que algo sea más justo', AH: 'Crear una obra que emocione', NE: 'Hacer crecer una empresa' }],
    ['¿Dónde trabajarías mejor?', { CI: 'Laboratorio, taller o área técnica', SA: 'Hospital o clínica', CS: 'Escuela, institución pública o tribunal', AH: 'Estudio creativo o editorial', NE: 'Empresa o despacho financiero' }],
    ['Ante un problema difícil…', { CI: 'Lo divides en pasos y haces cálculos', SA: 'Piensas en cómo afecta a las personas', CS: 'Buscas sus causas sociales', AH: 'Buscas una idea distinta y creativa', NE: 'Evalúas costos y beneficios' }],
    ['Un reto que te emociona…', { CI: 'Construir un robot o una app', SA: 'Dar primeros auxilios', CS: 'Mediar en un conflicto', AH: 'Montar una obra o una exposición', NE: 'Lanzar un producto' }],
    ['Lo que más valoras de un empleo futuro…', { CI: 'Resolver retos técnicos', SA: 'Ayudar directamente a las personas', CS: 'Tener impacto en la comunidad', AH: 'Tener libertad creativa', NE: 'Buen ingreso y crecimiento' }]
  ];
  let voc = leer(K.voc, null);            // { puntos: {CI: n…}, fecha }
  let vocEnCurso = null;                   // { respuestas: [], orden: [] }

  function iniciarVocacional() {
    const mezclar = a => { const c = [...a]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; };
    vocEnCurso = { i: 0, respuestas: [], orden: PREGUNTAS_VOC.map(([, o]) => mezclar(Object.keys(o))) };
    pintarPanel();
  }
  function responderVoc(area) {
    vocEnCurso.respuestas.push(area);
    vocEnCurso.i++;
    if (vocEnCurso.i >= PREGUNTAS_VOC.length) {
      const puntos = { CI: 0, SA: 0, CS: 0, AH: 0, NE: 0 };
      vocEnCurso.respuestas.forEach(a => { puntos[a]++; });
      voc = { puntos, fecha: new Date().toISOString() };
      guardar(K.voc, voc);
      vocEnCurso = null;
    }
    pintarPanel();
  }

  /* ============================================================
     RENDERIZADO DE LAS PESTAÑAS
     ============================================================ */
  const TABS = [
    ['cuenta', 'Cuenta'], ['parati', 'Para ti'], ['cercanas', 'Cercanas'], ['filtrar', 'Filtrar'],
    ['comparar', 'Comparar'], ['favoritas', 'Favoritas'], ['vocacional', 'Vocacional'], ['requisitos', 'Requisitos'], ['guia', 'Guía']
  ];
  let tab = leer(K.tab, 'parati');
  let filtroEstado = { ubic: 'estado', area: '', tipo: '', soloLic: true };   // panel «Filtrar»

  const pctDe = u => {
    const d = typeof datosUsuario !== 'undefined' ? datosUsuario : null;
    if (!d || !d.gustos) return null;
    try { return UF.puntuar(u, d).pct; } catch { return null; }
  };
  const perfilCompleto = () => Object.values(datosUsuario).every(v => v);
  const faltantes = () => Object.keys(datosUsuario).filter(k => !datosUsuario[k]);
  const NOMBRE_TARJETA = { gustos: 'Tus gustos', promedio: 'Tu promedio', localidad: 'Tu localidad', presupuesto: 'Presupuesto', plantel: 'Plantel' };

  function fila(u, extra) {
    const pct = pctDe(u);
    const enComp = comparar.includes(u.clave);
    const fav = getFavorites().includes(u.nombre);
    return `<article class="hub-row" data-clave="${esc(u.clave)}">
      <img src="${esc(u.imagen)}" alt="" loading="lazy">
      <div class="hub-row-info">
        <strong>${esc(u.nombre)}</strong>
        <small>${esc(u.ubicacion)}${u.tipo ? ' · ' + esc(u.tipo) : ''}</small>
        ${extra ? `<div class="hub-razones">${extra}</div>` : ''}
      </div>
      ${pct !== null ? `<span class="match hub-pct" title="Compatibilidad con tu perfil">${pct}%</span>` : ''}
      <div class="hub-acciones">
        <button type="button" class="btn-secondary mini-btn" data-hub="ver">Ver</button>
        <button type="button" class="btn-secondary mini-btn ${enComp ? 'activo' : ''}" data-hub="comparar" aria-pressed="${enComp}">${enComp ? 'Quitar de comparar' : 'Comparar'}</button>
        <button type="button" class="btn-secondary mini-btn ${fav ? 'activo' : ''}" data-hub="fav" aria-pressed="${fav}">${fav ? '♥ Favorita' : '♡ Favorita'}</button>
        <button type="button" class="btn-secondary mini-btn" data-hub="descartar">No me interesa</button>
      </div>
    </article>`;
  }
  const vacio = (t, b) => `<div class="empty-state"><h3>${esc(t)}</h3><p>${esc(b)}</p></div>`;

  /* ---- Para ti ---- */
  function panelParaTi() {
    const falta = faltantes();
    const prog = `<div class="hub-progreso"><div class="progress-track"><div class="progress-fill" style="width:${((5 - falta.length) / 5) * 100}%"></div></div>
      <p class="hub-sub">${5 - falta.length} de 5 apartados completos</p></div>`;
    if (falta.length) {
      return `<div class="hub-card"><h3>Completa tu perfil para recibir recomendaciones</h3>
        <p class="hub-sub">Con tus gustos, promedio, ubicación, presupuesto y preferencias del plantel calculamos qué tan compatible es cada universidad contigo y te explicamos por qué.</p>
        ${prog}<div class="hub-chips">${falta.map(k => `<button type="button" class="btn-secondary mini-btn" data-abrir-tarjeta="${k}">${NOMBRE_TARJETA[k]}</button>`).join('')}</div></div>${vocacionalPista()}`;
    }
    const { lista } = UF.rankear(datosUsuario);
    const top = lista.filter(x => !UF.excluida(x.u) && !x.soloPosgrado).slice(0, Math.max(4, (UF.getAjustes && UF.getAjustes().resultados) || 6));
    const area = datosUsuario.gustos.area;
    const det = UF.detectarCarreras(datosUsuario.gustos.carreras);
    const codigos = unique([Object.keys(AREAS).find(k => AREAS[k] === area), ...det.areas].filter(Boolean));
    const relacionadas = unique(codigos.flatMap(c => EJEMPLOS[c])).slice(0, 10);
    return `<div class="hub-card"><h3>Carreras relacionadas con tus intereses</h3>
        <p class="hub-sub">Según «${esc(datosUsuario.gustos.carreras)}» y tu área (${esc(area)}).</p>
        <div class="hub-chips">${relacionadas.map(c => `<span class="ficha-chip">${esc(c)}</span>`).join('')}</div></div>
      <h3 class="hub-titulo">Universidades recomendadas para ti</h3>
      ${top.length ? top.map(x => fila(x.u, x.razones.slice(0, 3).map(r => `<span class="reason">✓ ${esc(r)}</span>`).join(''))).join('') : vacio('Sin resultados', 'Tus requisitos ocultan todas las universidades. Revísalos en la pestaña Requisitos.')}
      <div class="hub-botones"><button type="button" class="btn-secondary" data-abrir-tarjeta="gustos">Editar mis respuestas</button>
      <button type="button" class="btn-primary" data-ir="inicio-buscar">Ver búsqueda completa</button></div>`;
  }
  const vocacionalPista = () => voc ? '' : `<div class="hub-card"><h3>¿No sabes qué estudiar?</h3><p class="hub-sub">El test vocacional (2 minutos) sugiere áreas según tus gustos y habilidades.</p>
    <button type="button" class="btn-secondary" data-hub-tab="vocacional">Hacer el test vocacional</button></div>`;

  /* ---- Cercanas ---- */
  function panelCercanas() {
    const ub = ubicacion();
    const selector = `<div class="hub-card"><h3>Mi ubicación</h3>
      <div class="hub-form"><label class="uf-field">Estado donde vives
        <select id="hubEstado"><option value="">Selecciona tu estado</option>${ESTADOS.map(e => `<option ${e === ub.estado ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></label>
      <label class="uf-field">Ciudad (opcional)<input id="hubCiudad" type="text" maxlength="60" value="${esc(ub.ciudad)}" placeholder="Ej. Guadalajara"></label>
      <button type="button" class="btn-primary" data-hub="guardar-ubic">Buscar opciones cercanas</button></div></div>`;
    if (!ub.estado) return selector + vacio('Elige tu estado', 'Con tu estado ordenamos las universidades de la más cercana a la más lejana.');
    const vis = visibles();
    const ciudadN = norm(ub.ciudad);
    const vecinos = VECINOS[ub.estado] || [];
    const grupos = [
      ['En tu ciudad', vis.filter(u => ciudadN && norm(u.ubicacion).includes(ciudadN) && u.region !== 'Nacional' && u.region !== 'En línea')],
      ['En tu estado (' + ub.estado + ')', vis.filter(u => u.estado === ub.estado && !(ciudadN && norm(u.ubicacion).includes(ciudadN)))],
      ['En estados vecinos', vis.filter(u => vecinos.includes(u.estado))],
      ['Más lejos, en tu región', vis.filter(u => u.region === ub.region && u.estado !== ub.estado && !vecinos.includes(u.estado) && u.region !== 'Nacional')],
      ['En línea o con campus en varios estados', vis.filter(u => u.region === 'En línea' || u.region === 'Nacional')]
    ].filter(([, l]) => l.length);
    const total = grupos.reduce((s, [, l]) => s + l.length, 0);
    return selector + (grupos.length ? `<p class="hub-sub">${total} opciones ordenadas por cercanía a ${esc(ub.estado)}.</p>` +
      grupos.map(([t, l]) => `<h3 class="hub-titulo">${esc(t)} <span class="lvl lvl-f">${l.length}</span></h3>${l.slice(0, 8).map(u => fila(u)).join('')}${l.length > 8 ? `<p class="hub-sub">+${l.length - 8} más; usa Explorar o los filtros para verlas.</p>` : ''}`).join('')
      : vacio('Sin opciones cercanas', 'Tus requisitos ocultan las universidades de esta zona. Revisa la pestaña Requisitos.'));
  }

  /* ---- Filtrar ---- */
  function panelFiltrar() {
    const ub = ubicacion();
    const gustos = (typeof datosUsuario !== 'undefined' && datosUsuario.gustos) || null;
    const area = filtroEstado.area || (gustos ? Object.keys(AREAS).find(k => AREAS[k] === gustos.area) || '' : '');
    const f = filtroEstado;
    let lista = visibles().filter(u => {
      if (f.ubic === 'ciudad' && ub.ciudad && !norm(u.ubicacion).includes(norm(ub.ciudad))) return u.region === 'En línea';
      if (f.ubic === 'estado' && ub.estado && u.estado !== ub.estado) return u.region === 'En línea' || u.region === 'Nacional';
      if (f.ubic === 'vecinos' && ub.estado && ![ub.estado, ...(VECINOS[ub.estado] || [])].includes(u.estado)) return u.region === 'En línea' || u.region === 'Nacional';
      if (f.ubic === 'region' && ub.region && u.region !== ub.region) return u.region === 'En línea' || u.region === 'Nacional';
      if (area && !(u.areas || []).includes(AREAS[area])) return false;
      if (f.tipo === 'Pública' && !esPublica(u)) return false;
      if (f.tipo === 'Privada' && u.tipo !== 'Privada') return false;
      if (f.soloLic && u.licenciatura === false) return false;
      return true;
    });
    const conPct = lista.map(u => ({ u, p: pctDe(u) ?? 0 })).sort((a, b) => b.p - a.p);
    const prom = datosUsuario.promedio ? `<p class="hub-sub">Tu promedio (${esc(datosUsuario.promedio.promedio)}) no filtra universidades —no tenemos puntajes oficiales de admisión—; se usa para sugerir la dificultad de tus simulacros y tus metas.</p>` : '';
    return `<div class="hub-card"><h3>Filtrar según mi perfil</h3>
      <div class="hub-form">
        <label class="uf-field">Ubicación<select id="hubFUbic">${[['ciudad', 'Solo mi ciudad'], ['estado', 'Mi estado'], ['vecinos', 'Mi estado y estados vecinos'], ['region', 'Mi región'], ['pais', 'Todo el país']].map(([v, t]) => `<option value="${v}" ${f.ubic === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="uf-field">Área de interés<select id="hubFArea"><option value="">Todas las áreas</option>${Object.entries(AREAS).map(([k, t]) => `<option value="${k}" ${area === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="uf-field">Tipo de universidad<select id="hubFTipo">${[['', 'Cualquiera'], ['Pública', 'Pública'], ['Privada', 'Privada']].map(([v, t]) => `<option value="${v}" ${f.tipo === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="hub-check"><input type="checkbox" id="hubFLic" ${f.soloLic ? 'checked' : ''}> Solo con licenciatura</label>
      </div>${ub.estado ? '' : '<p class="hub-sub">Elige tu estado en la pestaña Cercanas para que la ubicación funcione.</p>'}${prom}
      <div class="hub-botones"><button type="button" class="btn-primary" data-hub="filtrar-explorar">Ver en Explorar</button></div></div>
      <h3 class="hub-titulo">${conPct.length} ${conPct.length === 1 ? 'universidad' : 'universidades'}</h3>
      ${conPct.slice(0, 12).map(x => fila(x.u)).join('') || vacio('Sin resultados', 'Prueba con una ubicación más amplia o quita algún filtro.')}
      ${conPct.length > 12 ? `<p class="hub-sub">Mostrando 12 de ${conPct.length}. Usa «Ver en Explorar» para verlas todas.</p>` : ''}`;
  }

  /* ---- Comparar ---- */
  function panelComparar() {
    const lista = comparar.map(porClave).filter(Boolean);
    if (!lista.length) return vacio('Aún no comparas nada', 'Marca «Comparar» en una universidad (Explorar, Favoritas o su ficha). Puedes comparar hasta 3 lado a lado.');
    const pcts = lista.map(pctDe);
    const maxPct = pcts.every(p => p !== null) ? Math.max(...pcts) : null;
    const mejor = maxPct !== null && pcts.filter(p => p === maxPct).length === 1 ? pcts.indexOf(maxPct) : -1;   // solo si no hay empate
    const filas = [
      ['Compatibilidad', u => { const p = pctDe(u); return p === null ? '<span class="hub-sub">Completa tu perfil</span>' : `<strong>${p}%</strong>`; }],
      ['Tipo', u => esc(u.tipo || '—')], ['Ubicación', u => esc(u.ubicacion)], ['Región', u => esc(u.region || '—')],
      ['Ciudad', u => esc(u.tamano ? 'Ciudad ' + u.tamano : '—')],
      ['Nivel', u => esc(u.licenciatura === false ? 'Principalmente posgrado' : (u.tipo === 'A distancia' ? 'Licenciatura en línea' : 'Licenciatura y posgrado'))],
      ['Áreas', u => (u.areas || []).map(a => `<span class="ficha-chip">${esc(a)}</span>`).join(' ') || '—'],
      ['Destaca por', u => (u.rasgos || []).map(r => `<span class="ficha-chip">${esc(r)}</span>`).join(' ') || '—'],
      ['Sitio oficial', u => `<a href="${esc(u.sitio || 'https://www.google.com/search?q=' + encodeURIComponent(u.nombre + ' sitio oficial admisión'))}" target="_blank" rel="noopener noreferrer">${u.sitio ? 'Abrir sitio' : 'Buscar sitio'}</a>`]
    ];
    return `<div class="cmp-scroll"><table class="cmp-tabla"><thead><tr><th></th>${lista.map((u, i) => `<th>${i === mejor ? '<span class="match">Mejor para ti</span>' : ''}
        <img src="${esc(u.imagen)}" alt="" loading="lazy"><strong>${esc(corto(u))}</strong>
        <small>${esc(u.nombre)}</small>
        <span class="cmp-botones"><button type="button" class="btn-secondary mini-btn" data-cmp-ver="${esc(u.clave)}">Ver</button>
        <button type="button" class="btn-secondary mini-btn" data-cmp-quitar="${esc(u.clave)}">Quitar</button></span></th>`).join('')}</tr></thead>
      <tbody>${filas.map(([t, f]) => `<tr><th scope="row">${t}</th>${lista.map(u => `<td>${f(u)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="hub-botones"><button type="button" class="btn-secondary" data-hub="vaciar-comparar">Vaciar comparación</button></div>`;
  }

  /* ---- Favoritas ---- */
  function panelFavoritas() {
    const lista = getFavorites().map(porNombre).filter(Boolean);
    return lista.length
      ? `<p class="hub-sub">${lista.length} guardadas. Compáralas o descarta las que ya no te convencen.</p>${lista.map(u => fila(u)).join('')}`
      : vacio('Aún no tienes favoritas', 'Toca el corazón ♡ en cualquier universidad para guardarla aquí.');
  }

  /* ---- Vocacional ---- */
  function vocPuntos() {
    if (!voc) return null;
    return Object.entries(voc.puntos).sort((a, b) => b[1] - a[1]);
  }
  function panelVocacional() {
    if (vocEnCurso) {
      const i = vocEnCurso.i, [pregunta, opciones] = PREGUNTAS_VOC[i];
      return `<div class="hub-card"><p class="hub-sub">Pregunta ${i + 1} de ${PREGUNTAS_VOC.length}</p>
        <div class="progress-track"><div class="progress-fill" style="width:${(i / PREGUNTAS_VOC.length) * 100}%"></div></div>
        <h3 class="sim-question">${esc(pregunta)}</h3>
        <div class="sim-options">${vocEnCurso.orden[i].map((a, n) => `<button type="button" class="sim-option" data-voc="${a}"><span class="sim-letter">${'ABCDE'[n]}</span><span>${esc(opciones[a])}</span></button>`).join('')}</div>
        <div class="hub-botones"><button type="button" class="btn-secondary" data-hub="voc-cancelar">Cancelar</button></div></div>`;
    }
    const rank = vocPuntos();
    if (!rank) return `<div class="hub-card"><h3>Orientación vocacional</h3>
      <p class="hub-sub">10 preguntas rápidas sobre lo que disfrutas y lo que se te da bien. Al final verás qué áreas académicas encajan mejor contigo, qué carreras explorar y qué universidades las ofrecen.</p>
      <p class="hub-sub">Es una guía orientativa, no un diagnóstico: úsala como punto de partida.</p>
      <div class="hub-botones"><button type="button" class="btn-primary" data-hub="voc-iniciar">Empezar el test</button></div></div>`;
    const max = Math.max(1, rank[0][1]);
    const [a1, a2] = rank;
    const unisArea = c => visibles().filter(u => (u.areas || []).includes(AREAS[c]) && u.licenciatura !== false).slice(0, 5);
    return `<div class="hub-card"><h3>Tu perfil vocacional</h3>
      <ul class="uf-bars">${rank.map(([c, n]) => `<li><span class="uf-bar-label">${esc(AREAS[c])} <small>${n}/10</small></span><span class="uf-bar"><span class="uf-bar-fill ${n === rank[0][1] ? 'ok' : 'mid'}" style="width:${(n / 10) * 100}%"></span></span></li>`).join('')}</ul>
      <p class="hub-sub">Tu área más fuerte es <strong>${esc(AREAS[a1[0]])}</strong>${a2[1] > 0 && a2[1] >= a1[1] - 1 ? ` y también te acercan <strong>${esc(AREAS[a2[0]])}</strong>` : ''}.</p></div>
      <div class="hub-card"><h3>Carreras para explorar</h3>
        <div class="hub-chips">${unique([...EJEMPLOS[a1[0]].slice(0, 5), ...(a2[1] >= a1[1] - 1 ? EJEMPLOS[a2[0]].slice(0, 3) : [])]).map(c => `<span class="ficha-chip">${esc(c)}</span>`).join('')}</div></div>
      <h3 class="hub-titulo">Universidades con ${esc(AREAS[a1[0]])}</h3>
      ${unisArea(a1[0]).map(u => fila(u)).join('')}
      <div class="hub-botones"><button type="button" class="btn-secondary" data-hub="voc-iniciar">Repetir el test</button>
      <button type="button" class="btn-primary" data-hub="voc-usar" data-area="${a1[0]}">Usar «${esc(AREAS[a1[0]])}» como mi área</button></div>`;
  }

  /* ---- Requisitos y descartadas ---- */
  function panelRequisitos() {
    const ocultas = universities.length - visibles().length;
    const sel = (id, titulo, opciones, valor) => `<label class="uf-field">${titulo}<select id="${id}">${opciones.map(([v, t]) => `<option value="${esc(v)}" ${valor === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    return `<div class="hub-card"><div class="setting-row"><div><span class="set-label">Ocultar lo que no cumple mis requisitos</span>
        <small>Las universidades que no cumplan dejan de aparecer en Explorar, recomendaciones y filtros.</small></div>
        <label class="switch"><input type="checkbox" id="hubReqActivo" ${req.activo ? 'checked' : ''} aria-label="Ocultar lo que no cumple mis requisitos"><span class="slider"></span></label></div>
      <div class="hub-form">
        ${sel('hubReqTipo', 'Tipo de universidad', [['', 'Cualquiera'], ['Pública', 'Solo públicas'], ['Privada', 'Solo privadas']], req.tipo)}
        ${sel('hubReqRegion', 'Región', [['', 'Todo el país'], ...unique(universities.map(u => u.region).filter(r => r && r !== 'En línea' && r !== 'Nacional')).map(r => [r, r])], req.region)}
        ${sel('hubReqEstado', 'Estado', [['', 'Cualquiera'], ...ESTADOS.map(e => [e, e])], req.estado)}
        ${sel('hubReqArea', 'Área', [['', 'Todas'], ...Object.entries(AREAS)], req.area)}
        ${sel('hubReqMod', 'Modalidad', [['', 'Cualquiera'], ['Presencial', 'Presencial'], ['En línea', 'En línea']], req.modalidad)}
        <label class="hub-check"><input type="checkbox" id="hubReqLic" ${req.soloLic ? 'checked' : ''}> Solo con licenciatura</label>
      </div>
      <p class="hub-sub">${ocultas ? `Ahora se ocultan ${ocultas} de ${universities.length} universidades.` : `Se muestran las ${universities.length} universidades.`}</p>
      <div class="hub-botones"><button type="button" class="btn-secondary" data-hub="req-perfil">Llenar con mi perfil</button><button type="button" class="btn-secondary" data-hub="req-limpiar">Quitar requisitos</button></div></div>
      <h3 class="hub-titulo">Descartadas <span class="lvl lvl-m">${descartadas.length}</span></h3>
      ${descartadas.length ? descartadas.map(porClave).filter(Boolean).map(u => `<article class="hub-row"><img src="${esc(u.imagen)}" alt="" loading="lazy"><div class="hub-row-info"><strong>${esc(u.nombre)}</strong><small>${esc(u.ubicacion)}</small></div>
          <div class="hub-acciones"><button type="button" class="btn-secondary mini-btn" data-hub-restaurar="${esc(u.clave)}">Restaurar</button></div></article>`).join('')
        : '<p class="hub-sub">Aquí aparecen las universidades que marques con «No me interesa». Así no vuelves a verlas ni a revisarlas.</p>'}`;
  }

  /* ---- Guía de funciones ---- */
  const GUIA = [
    ['Buscar y descubrir', [
      ['Recomendación personalizada', 'Cinco tarjetas de preguntas (gustos, promedio, localidad, presupuesto y plantel) generan un % de compatibilidad con razones.', 'inicio'],
      ['Buscar una universidad en específico', 'Lupa o tecla «/» con sugerencias por nombre, siglas o ciudad.', 'inicio'],
      ['Explorar con filtros', 'Búsqueda abierta («medicina pública norte»), filtros y orden; se ve deslizando de lado o en lista.', 'explorar'],
      ['Ficha completa', 'Fotos, datos clave, qué estudiar, para quién es ideal, qué tener en cuenta, cómo prepararte y sitio oficial.', 'explorar']]],
    ['Perfil (esta sección)', [
      ['Para ti', 'Recomendaciones guardadas con tu perfil y carreras relacionadas.', 'perfil:parati'],
      ['Cercanas', 'Ordena por ciudad, estado, estados vecinos y región.', 'perfil:cercanas'],
      ['Filtrar', 'Ubicación, área, tipo y nivel según tu perfil.', 'perfil:filtrar'],
      ['Comparar', 'Hasta 3 universidades lado a lado.', 'perfil:comparar'],
      ['Favoritas', 'Tu lista guardada con acciones rápidas.', 'perfil:favoritas'],
      ['Vocacional', 'Test de 10 preguntas con áreas y carreras sugeridas.', 'perfil:vocacional'],
      ['Requisitos y descartadas', 'Oculta lo que no cumple y lo que descartas.', 'perfil:requisitos']]],
    ['Prepararte', [
      ['Simulacros', 'Por universidad, área e intereses; fácil, medio, difícil o mixto; con cronómetro opcional y explicación de cada error.', 'simulacros'],
      ['Metas', 'Metas con fecha y nota objetivo, progreso, temas débiles y plan semanal.', 'metas']]],
    ['Personalización', [
      ['Colores', '7 paletas, colores propios y estilos neón, mate, pastel y sólido.', 'configuracion'],
      ['Apariencia y datos', 'Tema, texto, esquinas, animaciones, fotos; copia y restauración de tus datos.', 'configuracion']]]
  ];
  function panelGuia() {
    return GUIA.map(([grupo, items]) => `<div class="hub-card"><h3>${esc(grupo)}</h3><ul class="hub-guia">${items.map(([t, d, ir]) =>
      `<li><div><strong>${esc(t)}</strong><small>${esc(d)}</small></div><button type="button" class="btn-secondary mini-btn" data-guia-ir="${esc(ir)}">Abrir</button></li>`).join('')}</ul></div>`).join('');
  }

  /* ---- Cuenta: se reutiliza el bloque original del perfil ---- */
  function panelCuenta() { return '<div class="hub-cuenta-slot"></div>'; }

  const PANELES = { cuenta: panelCuenta, parati: panelParaTi, cercanas: panelCercanas, filtrar: panelFiltrar, comparar: panelComparar,
    favoritas: panelFavoritas, vocacional: panelVocacional, requisitos: panelRequisitos, guia: panelGuia };

  /* ============================================================
     ARMADO DE LA VISTA «PERFIL»
     ============================================================ */
  let montado = false, bloqueCuenta = null;
  function montar() {
    const vista = $('view-perfil');
    if (!vista || montado) return;
    montado = true;
    bloqueCuenta = vista.querySelector('.profile-layout');
    const hub = document.createElement('div');
    hub.id = 'perfilHub';
    hub.innerHTML = `<div class="hub-resumen" id="hubResumen"></div>
      <div class="ficha-tabs hub-tabs" role="tablist" id="hubTabs">${TABS.map(([id, t]) => `<button type="button" role="tab" class="ficha-tab" data-hub-tab="${id}">${t}</button>`).join('')}</div>
      <div class="hub-panel" id="hubPanel" role="tabpanel"></div>`;
    const cabecera = vista.querySelector('.catalog-heading');
    cabecera.insertAdjacentElement('afterend', hub);
    hub.addEventListener('click', manejarClic);
    hub.addEventListener('change', manejarCambio);
    hub.addEventListener('input', manejarCambio);
    pintarPanel();
  }

  function pintarResumen() {
    const el = $('hubResumen'); if (!el) return;
    let perfil = null; try { perfil = JSON.parse(localStorage.getItem('unifinder-profile') || 'null'); } catch { /* sin perfil */ }
    const sims = leer('unifinder_simulacros', []);
    const nombre = perfil && perfil.name ? perfil.name : '';
    el.innerHTML = `<div class="hub-saludo"><span class="hub-avatar" aria-hidden="true">${esc((nombre || 'U').charAt(0).toUpperCase())}</span>
      <div><strong>${nombre ? 'Hola, ' + esc(nombre) : 'Tu perfil de UniFinder'}</strong><small>${nombre ? 'Tus recomendaciones y requisitos se guardan en este navegador.' : 'Guarda tu perfil en la pestaña Cuenta para personalizar todo.'}</small></div></div>
      <div class="hub-stats"><button type="button" data-hub-tab="favoritas"><b>${getFavorites().length}</b><span>Favoritas</span></button>
      <button type="button" data-hub-tab="comparar"><b>${comparar.length}</b><span>Comparar</span></button>
      <button type="button" data-hub-tab="requisitos"><b>${descartadas.length}</b><span>Ocultas</span></button>
      <button type="button" data-ir="simulacros"><b>${sims.length}</b><span>Simulacros</span></button></div>`;
  }

  function pintarPanel() {
    const panel = $('hubPanel'); if (!panel) return;
    if (!PANELES[tab]) tab = 'parati';
    document.querySelectorAll('#hubTabs .ficha-tab').forEach(b => {
      const activa = b.dataset.hubTab === tab;
      b.classList.toggle('activa', activa); b.setAttribute('aria-selected', String(activa));
      if (activa && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'center' });
    });
    // El bloque original de cuenta se conserva (con sus eventos) y se muestra solo en su pestaña
    if (bloqueCuenta && bloqueCuenta.parentNode === panel) panel.removeChild(bloqueCuenta);
    const enfocado = document.activeElement && document.activeElement.id;
    panel.innerHTML = PANELES[tab]();
    if (tab === 'cuenta' && bloqueCuenta) panel.querySelector('.hub-cuenta-slot').appendChild(bloqueCuenta);
    if (enfocado) { const e = $(enfocado); if (e && e.focus) e.focus({ preventScroll: true }); }
    pintarResumen();
    if (UF.refrescarMenus) UF.refrescarMenus();
  }
  const pintarSiVisible = () => { const v = $('view-perfil'); if (v && v.style.display !== 'none') pintarPanel(); };

  /* ---------- eventos ---------- */
  function aviso(texto) {
    let n = $('hubAviso');
    if (!n) { n = document.createElement('div'); n.id = 'hubAviso'; n.className = 'hub-aviso'; n.setAttribute('role', 'status'); document.body.appendChild(n); }
    n.textContent = texto; n.classList.add('visible');
    clearTimeout(aviso._t); aviso._t = setTimeout(() => n.classList.remove('visible'), 2600);
  }

  function manejarClic(e) {
    const t = e.target.closest('button, [data-hub-tab]');
    if (!t) return;
    const fila_ = t.closest('.hub-row');
    const u = fila_ ? porClave(fila_.dataset.clave) : null;
    if (t.dataset.hubTab) { tab = t.dataset.hubTab; guardar(K.tab, tab); return pintarPanel(); }
    if (t.dataset.abrirTarjeta) return abrirModal(t.dataset.abrirTarjeta);
    if (t.dataset.ir === 'simulacros') return cambiarVista('simulacros');
    if (t.dataset.ir === 'inicio-buscar') return cambiarVista('inicio');
    if (t.dataset.voc) return responderVoc(t.dataset.voc);
    if (t.dataset.hubRestaurar) return alternarDescartar(t.dataset.hubRestaurar);
    if (t.dataset.cmpVer) return openUniversityDetail(porClave(t.dataset.cmpVer));
    if (t.dataset.cmpQuitar) return alternarComparar(t.dataset.cmpQuitar);
    if (t.dataset.guiaIr) {
      const [vista, sub] = t.dataset.guiaIr.split(':');
      if (vista === 'perfil' && sub) { tab = sub; guardar(K.tab, tab); pintarPanel(); return; }
      return cambiarVista(vista);
    }
    switch (t.dataset.hub) {
      case 'ver': if (u) openUniversityDetail(u); break;
      case 'comparar': if (u) alternarComparar(u.clave); break;
      case 'fav': if (u) toggleFavorite(u.nombre); break;
      case 'descartar': if (u) { alternarDescartar(u.clave); aviso('Descartada. Puedes restaurarla en Requisitos.'); } break;
      case 'guardar-ubic': {
        guardar(K.ubic, { estado: $('hubEstado').value, ciudad: $('hubCiudad').value.trim() });
        pintarPanel(); break;
      }
      case 'vaciar-comparar': comparar = []; guardar(K.comp, comparar); refrescarTodo(); break;
      case 'voc-iniciar': iniciarVocacional(); break;
      case 'voc-cancelar': vocEnCurso = null; pintarPanel(); break;
      case 'voc-usar': {
        const c = t.dataset.area;
        if (datosUsuario.gustos) { datosUsuario.gustos = { ...datosUsuario.gustos, area: AREAS[c] }; marcarTarjetaCompletada('gustos'); actualizarEstadoBusqueda(); aviso('Actualicé tu área en «Tus gustos».'); }
        else { try { abrirModal('gustos'); const s = $('in-area'); if (s) s.value = AREAS[c]; } catch { /* nada */ } }
        break;
      }
      case 'req-limpiar': req = { ...REQ_BASE }; guardarReq(); refrescarTodo(); break;
      case 'req-perfil': {
        const d = datosUsuario, ub = ubicacion();
        req = { ...req, activo: true, tipo: d.presupuesto && d.presupuesto.tipo_inst && d.presupuesto.tipo_inst !== 'Cualquiera' ? d.presupuesto.tipo_inst : req.tipo,
          area: d.gustos ? (Object.keys(AREAS).find(k => AREAS[k] === d.gustos.area) || req.area) : req.area,
          modalidad: d.gustos && d.gustos.modalidad && d.gustos.modalidad !== 'Me da igual' && d.gustos.modalidad !== 'Mixta' ? d.gustos.modalidad : req.modalidad,
          region: d.localidad && d.localidad.cercania === 'En cualquier parte del país' ? '' : (ub.region || req.region),
          estado: d.localidad && d.localidad.cercania === 'Solo en mi ciudad' || d.localidad && d.localidad.cercania === 'En mi estado' ? ub.estado : '',
          soloLic: true };
        guardarReq(); refrescarTodo(); aviso('Requisitos llenados con tu perfil.'); break;
      }
      case 'filtrar-explorar': {
        const ub = ubicacion(), f = filtroEstado;
        const area = filtroEstado.area || (datosUsuario.gustos ? Object.keys(AREAS).find(k => AREAS[k] === datosUsuario.gustos.area) || '' : '');
        UF.aplicarFiltros({ tipo: f.tipo === 'Pública' ? '' : f.tipo, estado: f.ubic === 'estado' || f.ubic === 'ciudad' ? ub.estado : '', region: f.ubic === 'region' ? ub.region : '',
          area: area ? AREAS[area] : '', licenciatura: f.soloLic });
        cambiarVista('explorar'); break;
      }
      default: break;
    }
  }

  function manejarCambio(e) {
    const id = e.target.id;
    if (id === 'hubReqActivo') { req.activo = e.target.checked; guardarReq(); return refrescarTodo(); }
    const mapa = { hubReqTipo: 'tipo', hubReqRegion: 'region', hubReqEstado: 'estado', hubReqArea: 'area', hubReqMod: 'modalidad' };
    if (mapa[id]) { req[mapa[id]] = e.target.value; if (!req.activo && e.target.value) req.activo = true; guardarReq(); return refrescarTodo(); }
    if (id === 'hubReqLic') { req.soloLic = e.target.checked; if (e.target.checked) req.activo = true; guardarReq(); return refrescarTodo(); }
    if (id === 'hubFUbic') { filtroEstado.ubic = e.target.value; return pintarPanel(); }
    if (id === 'hubFArea') { filtroEstado.area = e.target.value; return pintarPanel(); }
    if (id === 'hubFTipo') { filtroEstado.tipo = e.target.value; return pintarPanel(); }
    if (id === 'hubFLic') { filtroEstado.soloLic = e.target.checked; return pintarPanel(); }
  }

  /* ============================================================
     BOTONES EXTRA EN TARJETAS Y EN LA FICHA
     ============================================================ */
  function miniAcciones(clave) {
    const comp = comparar.includes(clave);
    return `<div class="mini-actions" data-clave="${esc(clave)}">
      <button type="button" class="btn-secondary mini-btn ${comp ? 'activo' : ''}" data-mini="comparar" aria-pressed="${comp}">${comp ? '✓ Comparando' : 'Comparar'}</button>
      <button type="button" class="btn-secondary mini-btn" data-mini="descartar">No me interesa</button></div>`;
  }
  function inyectarTarjetas() {
    ['exploreGrid', 'favoriteGrid'].forEach(id => {
      const g = $(id); if (!g) return;
      g.querySelectorAll('.university-card').forEach(card => {
        const body = card.querySelector('.card-body'); if (!body) return;
        const nombre = (card.querySelector('[data-university]') || {}).dataset && card.querySelector('[data-university]').dataset.university;
        const u = porNombre(nombre); if (!u) return;
        const previa = body.querySelector('.mini-actions');
        const html = miniAcciones(u.clave);
        if (previa) { if (previa.outerHTML !== html) previa.outerHTML = html; } else body.insertAdjacentHTML('beforeend', html);
      });
    });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-mini]'); if (!b) return;
    const clave = b.closest('.mini-actions').dataset.clave;
    if (b.dataset.mini === 'comparar') alternarComparar(clave);
    else { alternarDescartar(clave); aviso('Descartada. Puedes restaurarla en Perfil › Requisitos.'); }
  });

  function botonesDetalle(u) {
    const acciones = document.querySelector('.university-detail-actions'); if (!acciones || !u) return;
    let c = $('detalleComparar'), d = $('detalleDescartar');
    if (!c) {
      c = document.createElement('button'); c.type = 'button'; c.id = 'detalleComparar'; c.className = 'btn-secondary';
      d = document.createElement('button'); d.type = 'button'; d.id = 'detalleDescartar'; d.className = 'btn-secondary';
      acciones.insertBefore(c, $('universityDetailDone')); acciones.insertBefore(d, $('universityDetailDone'));
      c.addEventListener('click', () => { if (selectedUniversity) { alternarComparar(selectedUniversity.clave); botonesDetalle(selectedUniversity); } });
      d.addEventListener('click', () => { if (selectedUniversity) { const cl = selectedUniversity.clave; closeUniversityDetail(); alternarDescartar(cl); aviso('Descartada. Puedes restaurarla en Perfil › Requisitos.'); } });
    }
    const en = comparar.includes(u.clave);
    c.textContent = en ? '✓ En comparación' : 'Comparar'; c.setAttribute('aria-pressed', String(en));
    d.textContent = descartadas.includes(u.clave) ? 'Restaurar' : 'No me interesa';
  }
  if (typeof window.openUniversityDetail === 'function') {
    const original = window.openUniversityDetail;
    window.openUniversityDetail = function (u) { original(u); botonesDetalle(u); };
  }

  /* ---------- aviso de universidades ocultas en Explorar ---------- */
  function avisoOcultas() {
    const conteo = $('catalogCount'); if (!conteo) return;
    let n = $('hubOcultas');
    if (!n) { n = document.createElement('p'); n.id = 'hubOcultas'; n.className = 'catalog-count hub-ocultas'; conteo.insertAdjacentElement('afterend', n); }
    const ocultas = universities.length - visibles().length;
    n.hidden = !ocultas;
    n.innerHTML = ocultas ? `Se ocultan ${ocultas} (descartadas o fuera de tus requisitos). <button type="button" class="uf-link" id="hubMostrar">Ver requisitos</button>` : '';
  }
  document.addEventListener('click', e => {
    if (e.target.id === 'hubMostrar') { cambiarVista('perfil'); tab = 'requisitos'; pintarPanel(); }
  });

  function refrescarTodo() {
    if (typeof renderExplore === 'function') renderExplore();
    if (typeof renderFavorites === 'function') renderFavorites();
    inyectarTarjetas(); avisoOcultas(); pintarPanel();
    if (selectedUniversity) botonesDetalle(selectedUniversity);
    if ($('resultsList') && $('resultsList').children.length) { /* los resultados del asistente se vuelven a calcular al buscar */ }
  }

  /* ============================================================
     ARRANQUE
     ============================================================ */
  const observador = new MutationObserver(() => requestAnimationFrame(() => { inyectarTarjetas(); avisoOcultas(); }));
  ['exploreGrid', 'favoriteGrid'].forEach(id => { const g = $(id); if (g) observador.observe(g, { childList: true }); });

  restaurarDatos();
  montar();
  inyectarTarjetas(); avisoOcultas();
  if (typeof window.cambiarVista === 'function') {
    const original = window.cambiarVista;
    window.cambiarVista = function (nombre) { original(nombre); if (nombre === 'perfil') { montar(); pintarPanel(); } if (nombre === 'explorar') { avisoOcultas(); } };
  }
  // Los favoritos cambian desde otras pantallas
  const _toggle = window.toggleFavorite;
  if (typeof _toggle === 'function') window.toggleFavorite = function (n) { _toggle(n); pintarSiVisible(); };
  UF.perfilHub = { refrescar: refrescarTodo, comparar: () => [...comparar], descartadas: () => [...descartadas], req: () => ({ ...req }), ir: t => { tab = t; pintarPanel(); } };
})();
