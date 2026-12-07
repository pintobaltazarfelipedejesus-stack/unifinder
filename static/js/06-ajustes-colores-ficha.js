/* UniFinder · configuración, paleta de colores, buscador rápido y ficha ampliada.
   Se carga antes de extras.js (que lee UF.getAjustes). */
(function () {
  'use strict';
  const UF = (window.UF = window.UF || {});

  const norm = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const unis = () => (typeof universities !== 'undefined' && Array.isArray(universities)) ? universities : [];
  const shortName = u => { const m = /\(([^)]+)\)/.exec(u.nombre || ''); return m ? m[1] : (u.nombre || ''); };

  /* ============================================================
     AJUSTES (se guardan en el navegador)
     ============================================================ */
  const KEY = 'unifinder_ajustes';
  const PALETAS = [
    { id: 'violeta', nombre: 'Violeta', a: '#8b5cf6', b: '#4f8cff' },
    { id: 'oceano', nombre: 'Océano', a: '#0ea5e9', b: '#22d3ee' },
    { id: 'esmeralda', nombre: 'Esmeralda', a: '#10b981', b: '#38bdf8' },
    { id: 'atardecer', nombre: 'Atardecer', a: '#f97316', b: '#ec4899' },
    { id: 'rosa', nombre: 'Rosa', a: '#ec4899', b: '#8b5cf6' },
    { id: 'dorado', nombre: 'Dorado', a: '#f59e0b', b: '#ef4444' },
    { id: 'lima', nombre: 'Lima', a: '#84cc16', b: '#14b8a6' }
  ];
  const FONDOS = [
    ['noche', 'Noche'], ['medianoche', 'Azul profundo'], ['grafito', 'Grafito'], ['bosque', 'Bosque'], ['vino', 'Vino']
  ];
  const ESQUINAS = { rectas: [10, 8, 6], suaves: [22, 16, 12], redondas: [32, 24, 18] };
  const COLORES_BASE = { principal: '#8b5cf6', secundario: '#4f8cff', acierto: '#34d399', alerta: '#fbbf24', error: '#f87171' };

  const DEFAULTS = {
    tema: 'oscuro', colores: { ...COLORES_BASE }, fondo: 'noche', texto: 'normal', esquinas: 'suaves',
    animaciones: true, fotos: true, resultados: 6, preguntas: 12, tiempo: 0,
    estiloColor: 'neon', dificultad: 'mixto', vista: 'deslizar'
  };

  let ajustes = cargar();

  function cargar() {
    try {
      const guardado = JSON.parse(localStorage.getItem(KEY) || '{}');
      const base = { ...DEFAULTS };
      if (!guardado.tema) { // respeta el tema elegido en versiones anteriores
        try { base.tema = JSON.parse(localStorage.getItem('unifinder-theme') || '"dark"') === 'light' ? 'claro' : 'oscuro'; } catch { /* oscuro */ }
      }
      return { ...base, ...guardado, colores: { ...COLORES_BASE, ...(guardado.colores || {}) } };
    } catch { return { ...DEFAULTS, colores: { ...COLORES_BASE } }; }
  }
  function guardar() { try { localStorage.setItem(KEY, JSON.stringify(ajustes)); } catch { /* sin almacenamiento */ } }

  UF.getAjustes = () => ajustes;
  UF.setAjuste = (clave, valor) => { ajustes = { ...ajustes, [clave]: valor }; guardar(); aplicar(); };

  /* ---------- colores ---------- */
  const hexValido = h => /^#[0-9a-f]{6}$/i.test(h);
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const luminancia = h => {
    const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  /* ---- conversiones de color para los estilos ---- */
  function hexAHsl(hex) {
    let [r, g, b] = rgb(hex).map(v => v / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0; const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }
  function hslAHex(h, s, l) {
    const f = n => {
      const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l);
      const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(c * 255).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  }
  const limitar = (v, min, max) => Math.min(max, Math.max(min, v));
  function mate(hex) { const [h, s, l] = hexAHsl(hex); return hslAHex(h, s * 0.5, limitar(l * 0.93, 0.28, 0.62)); }
  function mezclarBlanco(hex, t) {
    const [r, g, b] = rgb(hex);
    const m = v => Math.round(v + (255 - v) * t);
    return '#' + [m(r), m(g), m(b)].map(v => v.toString(16).padStart(2, '0')).join('');
  }

  const ESTILOS_COLOR = {
    neon: { nombre: 'Neón', ayuda: 'Colores vivos, degradados y brillo' },
    mate: { nombre: 'Mate', ayuda: 'Tonos apagados, sin brillo ni degradados' },
    pastel: { nombre: 'Pastel', ayuda: 'Colores suaves y claros' },
    solido: { nombre: 'Sólido', ayuda: 'Colores planos, intensos y sin degradado' }
  };

  // Colores finales según el estilo elegido
  function coloresEfectivos(c, estilo) {
    const p = hexValido(c.principal) ? c.principal : COLORES_BASE.principal;
    const s = hexValido(c.secundario) ? c.secundario : COLORES_BASE.secundario;
    const ok = hexValido(c.acierto) ? c.acierto : COLORES_BASE.acierto;
    const al = hexValido(c.alerta) ? c.alerta : COLORES_BASE.alerta;
    const er = hexValido(c.error) ? c.error : COLORES_BASE.error;
    switch (estilo) {
      case 'mate':
        return { p: mate(p), s: mate(s), ok: mate(ok), al: mate(al), er: mate(er), glow: 0, plano: true };
      case 'pastel':
        return { p: mezclarBlanco(p, 0.5), s: mezclarBlanco(s, 0.5), ok: mezclarBlanco(ok, 0.4), al: mezclarBlanco(al, 0.4), er: mezclarBlanco(er, 0.4), glow: 0.14, plano: false };
      case 'solido':
        return { p, s, ok, al, er, glow: 0, plano: true };
      default:
        return { p, s, ok, al, er, glow: 0.34, plano: false };
    }
  }

  function aplicarPaleta() {
    const e = coloresEfectivos(ajustes.colores, ajustes.estiloColor);
    const root = document.documentElement.style;
    root.setProperty('--primary', e.p);
    root.setProperty('--secondary', e.s);
    root.setProperty('--primary-rgb', rgb(e.p).join(', '));
    root.setProperty('--secondary-rgb', rgb(e.s).join(', '));
    root.setProperty('--success', e.ok);
    root.setProperty('--success-rgb', rgb(e.ok).join(', '));
    root.setProperty('--warning', e.al);
    root.setProperty('--danger', e.er);
    root.setProperty('--danger-rgb', rgb(e.er).join(', '));
    root.setProperty('--glow', String(e.glow));
    // Sólido y mate usan un solo color; neón y pastel mezclan principal y secundario
    root.setProperty('--accent-gradient', e.plano ? e.p : `linear-gradient(135deg, ${e.p} 0%, ${e.s} 100%)`);
    const lum = e.plano ? luminancia(e.p) : (luminancia(e.p) + luminancia(e.s)) / 2;
    root.setProperty('--on-primary', lum > 0.45 ? '#101423' : '#ffffff');
    document.body.dataset.estilo = ajustes.estiloColor || 'neon';
  }

  function aplicarTema() {
    let tema = ajustes.tema;
    if (tema === 'auto') tema = (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches) ? 'claro' : 'oscuro';
    if (typeof setTheme === 'function') setTheme(tema === 'claro' ? 'light' : 'dark');
    else document.body.classList.toggle('light-mode', tema === 'claro');
  }

  function aplicar() {
    aplicarPaleta();
    aplicarTema();
    const [lg, md, sm] = ESQUINAS[ajustes.esquinas] || ESQUINAS.suaves;
    const root = document.documentElement.style;
    root.setProperty('--radius-lg', lg + 'px');
    root.setProperty('--radius-md', md + 'px');
    root.setProperty('--radius-sm', sm + 'px');
    document.body.dataset.fondo = ajustes.fondo;
    document.body.dataset.texto = ajustes.texto === 'normal' ? '' : ajustes.texto;
    document.body.classList.toggle('sin-animaciones', !ajustes.animaciones);
    document.body.classList.toggle('sin-fotos', !ajustes.fotos);
    document.body.dataset.vista = ajustes.vista === 'lista' ? 'lista' : 'deslizar';
  }

  /* ---------- pantalla de Configuración ---------- */
  const seg = (clave, opciones, actual) => `<div class="seg" role="group">${opciones.map(([v, t]) =>
    `<button type="button" data-set="${clave}" data-value="${esc(v)}" aria-pressed="${String(v) === String(actual)}">${esc(t)}</button>`).join('')}</div>`;

  function interruptor(clave, titulo, ayuda, activo) {
    return `<div class="setting-row"><div><span class="set-label">${esc(titulo)}</span><small>${esc(ayuda)}</small></div>
      <label class="switch"><input type="checkbox" data-switch="${clave}" ${activo ? 'checked' : ''} aria-label="${esc(titulo)}"><span class="slider"></span></label></div>`;
  }

  function renderConfig() {
    const root = $('view-configuracion');
    if (!root) return;
    const a = ajustes;
    const c = a.colores;
    const presetActual = (PALETAS.find(p => p.a.toLowerCase() === c.principal.toLowerCase() && p.b.toLowerCase() === c.secundario.toLowerCase()) || {}).id;
    root.innerHTML = `
      <div class="catalog-heading"><div>
        <p class="eyebrow">PREFERENCIAS</p><h1>Configuración</h1>
        <p>Personaliza los colores, la lectura, la búsqueda y los simulacros. Todo se guarda en este navegador.</p>
      </div></div>
      <div class="set-stack">

        <div class="settings-card">
          <h2>Colores</h2>
          <p class="set-hint">Elige una paleta lista o crea la tuya con los colores principal, secundario y de estado.</p>
          <div class="set-field"><span>Estilo de color</span>
            <div class="estilos" role="group">${Object.entries(ESTILOS_COLOR).map(([id, e]) => {
              const x = coloresEfectivos(c, id);
              const fondo = x.plano ? x.p : `linear-gradient(135deg, ${x.p}, ${x.s})`;
              const texto = (x.plano ? luminancia(x.p) : (luminancia(x.p) + luminancia(x.s)) / 2) > 0.45 ? '#101423' : '#fff';
              return `<button type="button" class="estilo-card" data-estilo="${id}" aria-pressed="${a.estiloColor === id}">
                <span class="estilo-demo"><i style="background:${fondo};color:${texto};box-shadow:${x.glow ? `0 6px 16px ${x.p}${Math.round(x.glow * 255).toString(16).padStart(2, '0')}` : 'none'}">Botón</i><b style="background:${x.ok}"></b><b style="background:${x.al}"></b><b style="background:${x.er}"></b></span>
                <strong>${e.nombre}</strong><small>${e.ayuda}</small></button>`;
            }).join('')}</div></div>
          <div class="swatches">${PALETAS.map(p => `
            <button type="button" class="swatch" data-paleta="${p.id}" aria-pressed="${presetActual === p.id}">
              <i style="background:linear-gradient(135deg, ${p.a}, ${p.b})"></i>${p.nombre}</button>`).join('')}
          </div>
          <div class="color-grid">
            <label class="color-field">Principal<input type="color" data-color="principal" value="${esc(c.principal)}"></label>
            <label class="color-field">Secundario<input type="color" data-color="secundario" value="${esc(c.secundario)}"></label>
            <label class="color-field">Acierto / éxito<input type="color" data-color="acierto" value="${esc(c.acierto)}"></label>
            <label class="color-field">Alerta / punto medio<input type="color" data-color="alerta" value="${esc(c.alerta)}"></label>
            <label class="color-field">Error<input type="color" data-color="error" value="${esc(c.error)}"></label>
          </div>
          <div class="palette-preview" aria-label="Vista previa de la paleta">
            <span class="btn-primary preview-pill">Principal</span>
            <span class="preview-pill" style="background:var(--secondary);color:var(--on-primary)">Secundario</span>
            <span class="preview-pill" style="background:var(--success-bg);color:var(--success)">Acierto</span>
            <span class="preview-pill" style="background:rgba(251,191,36,.14);color:var(--warning)">Alerta</span>
            <span class="preview-pill" style="background:var(--danger-bg);color:var(--danger)">Error</span>
          </div>
          <div class="set-actions"><button type="button" class="btn-secondary" data-accion="reset-colores">Restablecer colores</button></div>
        </div>

        <div class="settings-card">
          <h2>Apariencia</h2>
          <div class="set-field"><span>Tema</span>${seg('tema', [['oscuro', 'Oscuro'], ['claro', 'Claro'], ['auto', 'Automático']], a.tema)}</div>
          <div class="set-field"><span>Fondo del tema oscuro</span>${seg('fondo', FONDOS, a.fondo)}</div>
          <div class="set-field"><span>Tamaño del texto</span>${seg('texto', [['chico', 'Pequeño'], ['normal', 'Normal'], ['grande', 'Grande']], a.texto)}</div>
          <div class="set-field"><span>Esquinas</span>${seg('esquinas', [['rectas', 'Rectas'], ['suaves', 'Suaves'], ['redondas', 'Redondas']], a.esquinas)}</div>
          ${interruptor('animaciones', 'Animaciones', 'Desactívalas si prefieres una interfaz más estática o ahorrar batería.', a.animaciones)}
          ${interruptor('fotos', 'Mostrar fotos en las tarjetas', 'Si las apagas, las listas se ven más ligeras y gastan menos datos.', a.fotos)}
        </div>

        <div class="settings-card">
          <h2>Búsqueda</h2>
          <div class="set-field"><span>Cómo ver las universidades</span>${seg('vista', [['deslizar', 'Deslizar de lado'], ['lista', 'Lista']], a.vista)}
            <small class="set-hint">«Deslizar» muestra una universidad a la vez; desliza hacia los lados para ver la siguiente.</small></div>
          <div class="set-field"><span>Resultados del asistente</span>${seg('resultados', [[4, '4'], [6, '6'], [8, '8'], [10, '10']], a.resultados)}</div>
        </div>

        <div class="settings-card">
          <h2>Simulacros</h2>
          <div class="set-field"><span>Preguntas por simulacro</span>${seg('preguntas', [[6, 'Rápido · 6'], [12, 'Estándar · 12'], [20, 'Completo · 20']], a.preguntas)}</div>
          <div class="set-field"><span>Dificultad predeterminada</span>${seg('dificultad', [['facil', 'Fácil'], ['medio', 'Medio'], ['dificil', 'Difícil'], ['mixto', 'Mixto']], a.dificultad)}
            <small class="set-hint">En «Mixto» las preguntas van de la más fácil a la más difícil.</small></div>
          <div class="set-field"><span>Tiempo por pregunta</span>${seg('tiempo', [[0, 'Sin límite'], [30, '30 s'], [60, '60 s'], [90, '90 s']], a.tiempo)}
            <small class="set-hint">Con tiempo límite, si se acaba cuenta como no respondida y verás la respuesta correcta.</small></div>
        </div>

        <div class="settings-card">
          <h2>Mis datos</h2>
          <p class="set-hint">Tus favoritos, metas, simulacros y ajustes viven solo en este navegador. Descarga una copia para no perderlos o pasarlos a otro dispositivo.</p>
          <div class="set-actions">
            <button type="button" class="btn-secondary" data-accion="exportar">Descargar mi progreso</button>
            <label class="btn-secondary" tabindex="0">Importar progreso<input type="file" accept="application/json" data-accion="importar"></label>
          </div>
          <div class="set-actions">
            <button type="button" class="btn-secondary btn-danger" data-accion="borrar-favoritos">Borrar favoritos</button>
            <button type="button" class="btn-secondary btn-danger" data-accion="borrar-progreso">Borrar metas y simulacros</button>
            <button type="button" class="btn-secondary btn-danger" data-accion="reset-todo">Restablecer ajustes</button>
          </div>
        </div>
      </div>`;
  }

  function cambiar(clave, valor) {
    const numericos = ['resultados', 'preguntas', 'tiempo'];
    ajustes = { ...ajustes, [clave]: numericos.includes(clave) ? Number(valor) : valor };
    if (clave === 'dificultad') {
      try {
        const prefs = JSON.parse(localStorage.getItem('unifinder_sim_prefs') || '{}');
        prefs.nivel = valor;
        localStorage.setItem('unifinder_sim_prefs', JSON.stringify(prefs));
      } catch { /* nada */ }
    }
    if (clave === 'preguntas') { // el simulacro usa este valor como nuevo predeterminado
      try {
        const prefs = JSON.parse(localStorage.getItem('unifinder_sim_prefs') || '{}');
        prefs.total = Number(valor);
        localStorage.setItem('unifinder_sim_prefs', JSON.stringify(prefs));
      } catch { /* nada */ }
    }
    guardar(); aplicar(); renderConfig();
  }

  function exportar() {
    const datos = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('unifinder')) datos[k] = localStorage.getItem(k);
    }
    const blob = new Blob([JSON.stringify({ app: 'UniFinder', version: 1, fecha: new Date().toISOString(), datos }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'unifinder_progreso.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function importar(archivo) {
    if (!archivo) return;
    const lector = new FileReader();
    lector.onload = () => {
      try {
        const json = JSON.parse(lector.result);
        if (!json || json.app !== 'UniFinder' || typeof json.datos !== 'object') throw new Error('formato');
        Object.entries(json.datos).forEach(([k, v]) => { if (k.startsWith('unifinder') && typeof v === 'string') localStorage.setItem(k, v); });
        location.reload();
      } catch { alert('El archivo no parece una copia de UniFinder.'); }
    };
    lector.readAsText(archivo);
  }

  function borrar(claves, mensaje) {
    if (!confirm(mensaje)) return;
    claves.forEach(k => { try { localStorage.removeItem(k); } catch { /* nada */ } });
    if (typeof renderFavorites === 'function') renderFavorites();
    if (typeof renderExplore === 'function') renderExplore();
    if (UF.renderMetas) UF.renderMetas();
    if (UF.reiniciarSimulacro) UF.reiniciarSimulacro();
  }

  function manejarConfig(e) {
    const t = e.target;
    if (e.type === 'click') {
      const b = t.closest('button');
      if (!b) return;
      if (b.dataset.set) return cambiar(b.dataset.set, b.dataset.value);
      if (b.dataset.estilo) { ajustes = { ...ajustes, estiloColor: b.dataset.estilo }; guardar(); aplicar(); renderConfig(); return; }
      if (b.dataset.paleta) {
        const p = PALETAS.find(x => x.id === b.dataset.paleta);
        if (p) { ajustes = { ...ajustes, colores: { ...ajustes.colores, principal: p.a, secundario: p.b } }; guardar(); aplicar(); renderConfig(); }
        return;
      }
      switch (b.dataset.accion) {
        case 'reset-colores': ajustes = { ...ajustes, colores: { ...COLORES_BASE } }; guardar(); aplicar(); renderConfig(); break;
        case 'exportar': exportar(); break;
        case 'borrar-favoritos': borrar(['unifinder-favorites'], '¿Borrar todos tus favoritos?'); break;
        case 'borrar-progreso': borrar(['unifinder_metas', 'unifinder_simulacros', 'unifinder_sim_prefs'], '¿Borrar tus metas y tu historial de simulacros?'); break;
        case 'reset-todo':
          if (confirm('¿Restablecer todos los ajustes a sus valores originales?')) {
            ajustes = { ...DEFAULTS, colores: { ...COLORES_BASE } }; guardar(); aplicar(); renderConfig();
          }
          break;
        default: break;
      }
    } else if (e.type === 'input' && t.dataset && t.dataset.color) {
      ajustes = { ...ajustes, colores: { ...ajustes.colores, [t.dataset.color]: t.value } };
      guardar(); aplicarPaleta();
    } else if (e.type === 'change') {
      if (t.dataset && t.dataset.switch) { cambiar(t.dataset.switch, t.checked); }
      else if (t.dataset && t.dataset.color) { renderConfig(); }
      else if (t.dataset && t.dataset.accion === 'importar') { importar(t.files && t.files[0]); }
    }
  }

  /* ============================================================
     BUSCADOR RÁPIDO DE UNA UNIVERSIDAD
     ============================================================ */
  function buscarUnis(texto) {
    const q = norm(texto);
    if (!q) return [];
    const tokens = q.split(/[^a-z0-9]+/).filter(Boolean);
    return unis().map(u => {
      const nombre = norm(u.nombre), clave = norm(u.clave), lugar = norm(`${u.ubicacion} ${u.estado}`);
      let s = 0;
      if (clave === q || norm(shortName(u)) === q) s += 100;
      if (nombre.includes(q)) s += 50;
      if (clave.startsWith(q)) s += 30;
      tokens.forEach(t => {
        if (nombre.includes(t)) s += 10;
        if (clave.includes(t)) s += 6;
        if (lugar.includes(t)) s += 5;
      });
      return { u, s };
    }).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 8).map(x => x.u);
  }

  function abrirDetalle(u) {
    cerrarBusqueda();
    if (typeof openUniversityDetail === 'function') openUniversityDetail(u);
  }

  function montarBuscador(contenedor) {
    contenedor.innerHTML = `
      <div class="quick-search-field">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input type="search" autocomplete="off" placeholder="Busca una universidad…" aria-label="Buscar una universidad en específico">
      </div>
      <div class="quick-results" role="listbox" hidden></div>`;
    const input = contenedor.querySelector('input');
    const lista = contenedor.querySelector('.quick-results');
    let resultados = [], activo = -1;

    const pintar = () => {
      if (!input.value.trim()) { lista.hidden = true; return; }
      lista.hidden = false;
      lista.innerHTML = resultados.length ? resultados.map((u, i) => `
        <button type="button" class="quick-result ${i === activo ? 'activo' : ''}" role="option" data-i="${i}">
          <img src="${esc(u.imagen)}" alt="" loading="lazy">
          <span><strong>${esc(u.nombre)}</strong><small>${esc(u.ubicacion)}${u.tipo ? ' · ' + esc(u.tipo) : ''}</small></span></button>`).join('')
        : `<p class="quick-empty">No encontramos «${esc(input.value)}». Prueba con las siglas (UANL), el nombre o la ciudad.</p>`;
    };
    input.addEventListener('input', () => { resultados = buscarUnis(input.value); activo = resultados.length ? 0 : -1; pintar(); });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' && resultados.length) { e.preventDefault(); activo = (activo + 1) % resultados.length; pintar(); }
      else if (e.key === 'ArrowUp' && resultados.length) { e.preventDefault(); activo = (activo - 1 + resultados.length) % resultados.length; pintar(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (resultados[Math.max(activo, 0)]) abrirDetalle(resultados[Math.max(activo, 0)]); }
    });
    lista.addEventListener('click', e => {
      const b = e.target.closest('[data-i]');
      if (b && resultados[Number(b.dataset.i)]) abrirDetalle(resultados[Number(b.dataset.i)]);
    });
    document.addEventListener('click', e => { if (!contenedor.contains(e.target)) lista.hidden = true; });
    return input;
  }

  let overlayBusqueda = null, inputBusqueda = null;
  function crearOverlayBusqueda() {
    overlayBusqueda = document.createElement('div');
    overlayBusqueda.className = 'modal-overlay';
    overlayBusqueda.id = 'quickSearchOverlay';
    overlayBusqueda.setAttribute('aria-hidden', 'true');
    overlayBusqueda.innerHTML = `
      <section class="modal-box qs-box" role="dialog" aria-modal="true" aria-label="Buscar una universidad">
        <div class="modal-header"><h3>Buscar una universidad</h3>
          <button class="modal-close" type="button" aria-label="Cerrar" data-cerrar-qs>✕</button></div>
        <div class="quick-search" style="margin:0;max-width:none"></div>
      </section>`;
    document.body.appendChild(overlayBusqueda);
    inputBusqueda = montarBuscador(overlayBusqueda.querySelector('.quick-search'));
    overlayBusqueda.addEventListener('click', e => { if (e.target === overlayBusqueda || e.target.closest('[data-cerrar-qs]')) cerrarBusqueda(); });
    // Dentro de la ventana la lista siempre se ve como parte del contenido
    overlayBusqueda.querySelector('.quick-results').style.position = 'static';
  }
  function abrirBusqueda() {
    if (!overlayBusqueda) crearOverlayBusqueda();
    overlayBusqueda.classList.add('open');
    overlayBusqueda.setAttribute('aria-hidden', 'false');
    setTimeout(() => inputBusqueda && inputBusqueda.focus(), 30);
  }
  function cerrarBusqueda() {
    if (!overlayBusqueda) return;
    overlayBusqueda.classList.remove('open');
    overlayBusqueda.setAttribute('aria-hidden', 'true');
  }
  UF.abrirBusqueda = abrirBusqueda;
  UF.buscarUnis = buscarUnis;

  /* ============================================================
     FICHA AMPLIADA DE CADA UNIVERSIDAD
     ============================================================ */
  const FUNDACION = {
    unam: 1910, itesm: 1943, uanl: 1933, udeg: 1925, ipn: 1936, udlaps: 1940, uaa: 1973, anahuac: 1964, unison: 1942,
    uv: 1944, uabc: 1957, ugto: 1945, uam: 1974, upn: 1978, cinvestav: 1961, colmex: 1940, unadm: 2012, uabcs: 1975,
    unach: 1974, uach: 1954, uacj: 1973, uadec: 1957, ucol: 1940, uagro: 1960, uaeh: 1961, uan: 1969, uaq: 1951,
    uqroo: 1991, uaslp: 1923, ujat: 1958, uat: 1950, uatx: 1976, uady: 1922, uaemex: 1956, uaem: 1953, umsnh: 1917, uacm: 2001,
    iteso: 1957, ibero: 1943, up: 1967, lasalle: 1962, udem: 1969, itam: 1946, cide: 1974, uag: 1935, uvm: 1960,
    unitec: 1966, ujed: 1957, itson: 1955, colef: 1982, colmich: 1979, cimat: 1980, cicese: 1973, inaoe: 1971,
    enah: 1938, cetys: 1961, upaep: 1973
  };
  const EJEMPLOS_AREA = {
    'Ciencias e Ingeniería': 'ingenierías, computación y tecnología, matemáticas, física, química y ciencias de la tierra',
    'Salud': 'medicina, enfermería, odontología, nutrición, psicología clínica y otras ciencias de la salud',
    'Ciencias Sociales': 'derecho, psicología, ciencias políticas, comunicación, educación y trabajo social',
    'Artes y Humanidades': 'diseño, arquitectura, artes, letras, filosofía, historia e idiomas',
    'Negocios y Economía': 'administración, contaduría, economía, mercadotecnia, finanzas y turismo'
  };
  const IDEAL = {
    'deporte': 'Quieres combinar tus estudios con la vida deportiva.',
    'investigación': 'Te interesa la ciencia y quieres participar en proyectos de investigación.',
    'cultura': 'Disfrutas de las actividades culturales y artísticas.',
    'internacional': 'Buscas un enfoque o experiencias internacionales.',
    'emprendimiento': 'Tienes ideas de negocio y quieres aprender a emprender.',
    'innovación': 'Te atraen la innovación y los proyectos nuevos.',
    'tecnología': 'Te interesan la tecnología y la industria tecnológica.',
    'posgrado': 'Piensas continuar con una maestría o un doctorado.',
    'regional': 'Quieres estudiar y trabajar en tu región.',
    'ambiente cercano': 'Prefieres un ambiente cercano y de trato más personal.',
    'humanista': 'Valoras una formación humanista.',
    'comunidad': 'Quieres involucrarte con la comunidad.',
    'amplia oferta': 'Todavía no decides tu carrera y quieres muchas opciones.',
    'formación integral': 'Buscas una formación integral, más allá de lo académico.',
    'a distancia': 'Necesitas flexibilidad de horarios para estudiar desde casa.'
  };
  const TEMAS_AREA = {
    'Ciencias e Ingeniería': 'Matemáticas, Física, Química y Programación',
    'Salud': 'Biología, Química y Salud y cuerpo humano',
    'Ciencias Sociales': 'Sociedad e historia, Derecho y Psicología',
    'Artes y Humanidades': 'Literatura, Arte y cultura y Filosofía',
    'Negocios y Economía': 'Economía, Administración y Contabilidad'
  };

  function fichaHTML(u) {
    const corto = shortName(u);
    const areas = u.areas || [];
    const rasgos = u.rasgos || [];
    const anio = FUNDACION[u.clave];
    const nivel = u.licenciatura === false ? 'Principalmente posgrado' : (u.tipo === 'A distancia' ? 'Licenciatura en línea' : 'Licenciatura y posgrado');
    const chips = (titulo, lista) => lista.length ? `<div class="ficha-row"><span class="ficha-title">${titulo}</span>${lista.map(v => `<span class="ficha-chip">${esc(v)}</span>`).join('')}</div>` : '';

    const tam = u.tamano ? `Ciudad ${u.tamano}` : '';
    const datos = `<div class="ficha-section"><h4>Datos clave</h4>
      ${chips('Tipo', u.tipo ? [u.tipo] : [])}${chips('Estado', u.estado ? [u.estado] : [])}
      ${chips('Región', u.region ? [u.region] : [])}${chips('Ciudad', tam ? [tam] : [])}${chips('Nivel', [nivel])}
      ${anio ? chips('Fundada', [String(anio)]) : ''}${chips('Áreas', areas)}${chips('Destaca', rasgos)}</div>`;

    const partes = [`${esc(corto)} es una institución${u.tipo ? ' de tipo «' + esc(u.tipo.toLowerCase()) + '»' : ''} ubicada en ${esc(u.ubicacion)}${anio ? ` y fue fundada en ${anio}` : ''}.`];
    if (areas.length) partes.push(`Ofrece programas en ${areas.length === 5 ? 'todas las áreas del catálogo' : areas.length + ' áreas'}: ${esc(areas.join(', '))}.`);
    const acerca = `<div class="ficha-section"><h4>Acerca de ${esc(corto)}</h4><p>${partes.join(' ')}</p></div>`;

    const estudiar = areas.length ? `<div class="ficha-section"><h4>Qué puedes estudiar</h4><ul>${areas.map(a =>
      `<li><strong>${esc(a)}:</strong> ${esc(EJEMPLOS_AREA[a] || '')}.</li>`).join('')}</ul>
      <p class="ficha-note">Son ejemplos del tipo de carreras de cada área; confirma la oferta vigente en el sitio oficial.</p></div>` : '';

    const ideal = rasgos.map(r => IDEAL[r]).filter(Boolean);
    if (u.tipo === 'A distancia' && !rasgos.includes('a distancia')) ideal.push(IDEAL['a distancia']);
    const idealHTML = ideal.length ? `<div class="ficha-section"><h4>Ideal para ti si…</h4><ul>${ideal.slice(0, 5).map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : '';

    const cuidado = [];
    if (u.tipo === 'Privada') cuidado.push('Las colegiaturas de las universidades privadas suelen ser más altas; pregunta por becas y opciones de financiamiento.');
    else if (/^Pública/.test(u.tipo || '')) cuidado.push('Las universidades públicas suelen tener mucha demanda y un proceso de admisión con examen: prepárate con tiempo.');
    if (u.licenciatura === false) cuidado.push('Se enfoca en posgrado: normalmente se necesita una licenciatura previa.');
    if (u.tipo === 'A distancia') cuidado.push('Estudiar en línea requiere disciplina, organización y una buena conexión a internet.');
    if (u.region === 'Nacional') cuidado.push('Tiene campus en varios estados: confirma cuál te queda más cerca y qué carreras ofrece cada uno.');
    else if (u.region && u.region !== 'En línea') cuidado.push('Si vives lejos, considera el costo de traslado y de vivienda.');
    const cuidadoHTML = cuidado.length ? `<div class="ficha-section"><h4>Ten en cuenta</h4><ul>${cuidado.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : '';

    const temas = unique(areas.map(a => TEMAS_AREA[a]).filter(Boolean)).slice(0, 2);
    const prep = `<div class="ficha-section"><h4>Cómo prepararte</h4>
      <p>Empieza por razonamiento matemático, comprensión lectora y lógica${temas.length ? '; después refuerza ' + esc(temas.join(' y ')) : ''}. Usa el botón «Hacer simulacro» para practicar con preguntas de esta universidad, elegir la dificultad y ver por qué fallas.</p></div>`;

    const buscar = u.sitio || `https://www.google.com/search?q=${encodeURIComponent(u.nombre + ' sitio oficial admisión')}`;
    const pie = `<div class="ficha-section"><h4>Sitio oficial y convocatoria</h4>
      <p><a href="${buscar}" target="_blank" rel="noopener noreferrer">${u.sitio ? 'Visitar el sitio oficial de ' + esc(corto) : 'Buscar el sitio oficial de ' + esc(corto)}</a></p>
      <p class="ficha-note">La información es de referencia y puede cambiar. Confirma fechas, requisitos y costos en el sitio oficial antes de decidir.</p></div>`;

    // Cada sección es una «diapositiva»: se desliza de lado para ver la siguiente, poco a poco
    const slides = [
      ['Datos', datos + acerca], ['Estudiar', estudiar], ['Ideal si…', idealHTML],
      ['Ten en cuenta', cuidadoHTML], ['Prepararte', prep], ['Sitio', pie]
    ].filter(([, html]) => html);
    return `<div class="ficha-carousel">
      <div class="ficha-tabs" role="tablist">${slides.map(([t], i) =>
        `<button type="button" role="tab" class="ficha-tab ${i === 0 ? 'activa' : ''}" data-ficha-ir="${i}" aria-selected="${i === 0}">${esc(t)}</button>`).join('')}</div>
      <div class="ficha-track">${slides.map(([, html], i) => `<div class="ficha-slide" data-i="${i}">${html}</div>`).join('')}</div>
      <p class="ficha-hint">Desliza de lado para ver más ›</p>
    </div>`;
  }
  const unique = l => [...new Set(l)];
  UF.fichaHTML = fichaHTML;

  function activarFicha(track, indice) {
    const carrusel = track.closest('.ficha-carousel');
    if (!carrusel) return;
    carrusel.querySelectorAll('.ficha-tab').forEach((t, i) => {
      t.classList.toggle('activa', i === indice);
      t.setAttribute('aria-selected', String(i === indice));
    });
  }
  document.addEventListener('click', e => {
    const tab = e.target.closest('[data-ficha-ir]');
    if (!tab) return;
    const track = tab.closest('.ficha-carousel').querySelector('.ficha-track');
    const slide = track.children[Number(tab.dataset.fichaIr)];
    if (slide) track.scrollTo({ left: slide.offsetLeft - track.offsetLeft, behavior: 'smooth' });
  });
  document.addEventListener('scroll', e => {
    const t = e.target;
    if (!t || !t.classList || !t.classList.contains('ficha-track')) return;
    const indice = Math.round(t.scrollLeft / Math.max(1, t.clientWidth));
    activarFicha(t, Math.min(t.children.length - 1, Math.max(0, indice)));
  }, true);

  /* ============================================================
     ARRANQUE
     ============================================================ */
  /* ============================================================
     DESLIZAR DE LADO: Explorar, Favoritos y resultados del asistente
     Una universidad a la vez; al deslizar cambia la siguiente.
     (En Configuración se puede volver a la lista.)
     ============================================================ */
  function montarCarrusel(id) {
    const pista = $(id);
    if (!pista || pista.dataset.carrusel) return;
    pista.dataset.carrusel = '1';
    const cabecera = document.createElement('div');
    cabecera.className = 'carrusel-cabecera';
    cabecera.innerHTML = `
      <span class="carrusel-cuenta" aria-live="polite"></span>
      <div class="carrusel-controles">
        <div class="seg seg-mini" role="group" aria-label="Forma de ver las universidades">
          <button type="button" data-vista-rapida="deslizar">Deslizar</button>
          <button type="button" data-vista-rapida="lista">Lista</button>
        </div>
        <button type="button" class="carrusel-flecha" data-carrusel-mover="-1" aria-label="Anterior">‹</button>
        <button type="button" class="carrusel-flecha" data-carrusel-mover="1" aria-label="Siguiente">›</button>
      </div>
      <div class="carrusel-progreso" aria-hidden="true"><i></i></div>`;
    pista.insertAdjacentElement('beforebegin', cabecera);

    const tarjetas = () => [...pista.children].filter(n => n.nodeType === 1 && !n.hidden);
    const actualizar = () => {
      const lista = tarjetas();
      const cuenta = cabecera.querySelector('.carrusel-cuenta');
      cabecera.hidden = !lista.length;
      if (!lista.length) return;
      let mejor = 0, distancia = Infinity;
      lista.forEach((c, i) => {
        const d = Math.abs(c.offsetLeft - pista.offsetLeft - pista.scrollLeft - 4);   // la primera tarjeta visible
        if (d < distancia) { distancia = d; mejor = i; }
      });
      cuenta.textContent = `${mejor + 1} de ${lista.length}`;
      cabecera.querySelector('.carrusel-progreso i').style.width = `${((mejor + 1) / lista.length) * 100}%`;
      cabecera.querySelectorAll('[data-vista-rapida]').forEach(b =>
        b.setAttribute('aria-pressed', String(b.dataset.vistaRapida === (ajustes.vista === 'lista' ? 'lista' : 'deslizar'))));
    };
    pista.addEventListener('scroll', () => requestAnimationFrame(actualizar), { passive: true });
    new MutationObserver(() => { pista.scrollLeft = 0; requestAnimationFrame(actualizar); }).observe(pista, { childList: true });
    window.addEventListener('resize', actualizar);
    cabecera.addEventListener('click', e => {
      const mover = e.target.closest('[data-carrusel-mover]');
      if (mover) {
        const primera = tarjetas()[0];
        const paso = primera ? primera.offsetWidth + 14 : pista.clientWidth;
        pista.scrollBy({ left: Number(mover.dataset.carruselMover) * paso, behavior: 'smooth' });
        return;
      }
      const vistaBtn = e.target.closest('[data-vista-rapida]');
      if (vistaBtn) { UF.setAjuste('vista', vistaBtn.dataset.vistaRapida); actualizar(); if (document.getElementById('view-configuracion')) renderConfig(); }
    });
    // el teclado también sirve dentro de la pista
    pista.tabIndex = 0;
    pista.addEventListener('keydown', e => {
      if (e.target !== pista) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); cabecera.querySelector('[data-carrusel-mover="1"]').click(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); cabecera.querySelector('[data-carrusel-mover="-1"]').click(); }
    });
    actualizar();
  }

  function inyectarBuscadores() {
    // Botón de lupa en la barra superior
    const derecha = document.querySelector('.topbar-right');
    if (derecha && !$('btnQuickSearch')) {
      const b = document.createElement('button');
      b.className = 'icon-btn'; b.id = 'btnQuickSearch'; b.type = 'button';
      b.setAttribute('aria-label', 'Buscar una universidad en específico');
      b.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';
      b.addEventListener('click', abrirBusqueda);
      derecha.insertBefore(b, derecha.firstChild);
    }
    // Campo en la página de inicio
    const cta = document.querySelector('.cta-start');
    if (cta && !$('heroQuickSearch')) {
      const caja = document.createElement('div');
      caja.className = 'quick-search'; caja.id = 'heroQuickSearch';
      cta.insertAdjacentElement('beforebegin', caja);
      montarBuscador(caja);
    }
    document.addEventListener('keydown', e => {
      const escribiendo = /^(INPUT|SELECT|TEXTAREA)$/.test((e.target.tagName || ''));
      if ((e.key === '/' && !escribiendo) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); abrirBusqueda(); }
      if (e.key === 'Escape') cerrarBusqueda();
    });
  }

  function iniciar() {
    aplicar();
    const config = $('view-configuracion');
    if (config) {
      ['click', 'input', 'change'].forEach(tipo => config.addEventListener(tipo, manejarConfig));
      renderConfig();
    }
    inyectarBuscadores();
    ['exploreGrid', 'favoriteGrid', 'resultsList'].forEach(montarCarrusel);
    if (typeof window.cambiarVista === 'function') {
      const original = window.cambiarVista;
      window.cambiarVista = function (nombre) {
        original(nombre);
        if (nombre === 'configuracion') renderConfig();
      };
    }
    // El tema "automático" sigue al sistema
    if (window.matchMedia) {
      matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { if (ajustes.tema === 'auto') aplicarTema(); });
    }
  }
  iniciar();
})();
