/* UniFinder · menú desplegable propio.
   Sustituye la lista nativa del navegador (que no respeta los colores de la app) por un menú que usa la paleta,
   se abre como hoja inferior en el teléfono y funciona con teclado. El <select> original se conserva oculto y
   sincronizado, así que el resto del código sigue leyendo select.value como siempre. */
(function () {
  'use strict';

  const CHECK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
  const CHEVRON = '<svg class="cs-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const esMovil = () => window.matchMedia && matchMedia('(max-width: 860px)').matches;

  let abierto = null; // { select, boton, contenedor, lista }

  /* El valor cambia por código (select.value = …): se refresca la etiqueta del botón */
  ['value', 'selectedIndex'].forEach(prop => {
    const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, prop);
    if (!d || !d.set) return;
    Object.defineProperty(HTMLSelectElement.prototype, prop, {
      configurable: true, enumerable: d.enumerable, get: d.get,
      set(v) { d.set.call(this, v); if (this._csRefrescar) this._csRefrescar(); }
    });
  });

  function titulo(select) {
    if (select.getAttribute('aria-label')) return select.getAttribute('aria-label');
    const rotulo = select.id && document.querySelector(`label[for="${select.id}"]`);
    const label = rotulo || select.closest('label');
    if (!label) return 'Elige una opción';
    const copia = label.cloneNode(true);
    copia.querySelectorAll('select, .cs-wrap, input, button').forEach(n => n.remove());
    return copia.textContent.replace(/\s+/g, ' ').trim() || 'Elige una opción';
  }

  function mejorar(select) {
    if (select.dataset.cs || select.multiple || select.size > 1) return;
    select.dataset.cs = '1';
    const envoltura = document.createElement('div');
    envoltura.className = 'cs-wrap';
    select.parentNode.insertBefore(envoltura, select);
    envoltura.appendChild(select);
    select.classList.add('cs-native');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');

    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'cs-btn';
    boton.setAttribute('aria-haspopup', 'listbox');
    boton.setAttribute('aria-expanded', 'false');
    envoltura.appendChild(boton);

    const refrescar = () => {
      const opcion = select.options[select.selectedIndex];
      const vacio = !opcion || opcion.value === '';
      const huella = `${opcion ? opcion.text : ''}|${vacio}|${select.disabled}`;
      if (boton._huella === huella) return;   // sin cambios: no se toca el DOM (evita bucles con el observador)
      boton._huella = huella;
      boton.innerHTML = `<span class="cs-label ${vacio ? 'cs-vacio' : ''}">${esc(opcion ? opcion.text : '')}</span>${CHEVRON}`;
      boton.disabled = select.disabled;
    };
    select._csRefrescar = refrescar;
    refrescar();

    boton.addEventListener('click', () => (abierto && abierto.select === select ? cerrar() : abrir(select, boton)));
    boton.addEventListener('keydown', e => {
      if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); abrir(select, boton); }
    });
    select.addEventListener('focus', () => boton.focus());   // clic en la etiqueta del campo
    select.addEventListener('change', refrescar);
  }

  function abrir(select, boton) {
    cerrar();
    const movil = esMovil();
    const contenedor = document.createElement('div');
    contenedor.className = movil ? 'cs-overlay' : 'cs-pop';
    const lista = document.createElement('div');
    lista.className = 'cs-list';
    lista.setAttribute('role', 'listbox');
    lista.setAttribute('aria-label', titulo(select));

    [...select.options].forEach((o, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cs-option' + (i === select.selectedIndex ? ' seleccionada' : '') + (o.value === '' ? ' cs-opcion-vacia' : '');
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', String(i === select.selectedIndex));
      b.dataset.i = String(i);
      b.disabled = o.disabled;
      b.innerHTML = `<span>${esc(o.text)}</span>${i === select.selectedIndex ? CHECK : ''}`;
      lista.appendChild(b);
    });

    if (movil) {
      contenedor.innerHTML = `<div class="cs-sheet"><div class="cs-sheet-head"><strong>${esc(titulo(select))}</strong>
        <button type="button" class="modal-close" data-cs-cerrar aria-label="Cerrar">✕</button></div></div>`;
      contenedor.querySelector('.cs-sheet').appendChild(lista);
    } else {
      contenedor.appendChild(lista);
    }
    document.body.appendChild(contenedor);
    boton.setAttribute('aria-expanded', 'true');
    abierto = { select, boton, contenedor, lista };

    if (!movil) {
      const r = boton.getBoundingClientRect();
      const abajo = window.innerHeight - r.bottom - 12;
      const arriba = r.top - 12;
      const subir = abajo < 190 && arriba > abajo;
      contenedor.style.minWidth = Math.max(r.width, 180) + 'px';
      contenedor.style.left = Math.min(r.left, window.innerWidth - Math.max(r.width, 180) - 8) + 'px';
      contenedor.style.maxHeight = Math.min(320, subir ? arriba : abajo) + 'px';
      if (subir) { contenedor.style.bottom = (window.innerHeight - r.top + 6) + 'px'; }
      else { contenedor.style.top = (r.bottom + 6) + 'px'; }
    }
    const actual = lista.querySelector('.seleccionada') || lista.querySelector('.cs-option');
    if (actual) { actual.scrollIntoView({ block: 'nearest' }); setTimeout(() => actual.focus({ preventScroll: true }), 0); }
  }

  function cerrar(devolverFoco) {
    if (!abierto) return;
    const { boton, contenedor } = abierto;
    contenedor.remove();
    boton.setAttribute('aria-expanded', 'false');
    if (devolverFoco) boton.focus();
    abierto = null;
  }

  function elegir(indice) {
    if (!abierto) return;
    const { select } = abierto;
    const cambio = select.selectedIndex !== indice;
    select.selectedIndex = indice;
    cerrar(true);
    if (cambio) {
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  document.addEventListener('click', e => {
    if (!abierto) return;
    const opcion = e.target.closest('.cs-option');
    if (opcion && abierto.contenedor.contains(opcion)) { elegir(Number(opcion.dataset.i)); return; }
    if (e.target.closest('[data-cs-cerrar]') || e.target === abierto.contenedor && abierto.contenedor.classList.contains('cs-overlay')) { cerrar(true); return; }
    if (!abierto.contenedor.contains(e.target) && !abierto.boton.contains(e.target)) cerrar();
  }, true);

  document.addEventListener('keydown', e => {
    if (!abierto) return;
    const opciones = [...abierto.lista.querySelectorAll('.cs-option:not(:disabled)')];
    const i = opciones.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(true); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); (opciones[Math.min(opciones.length - 1, i + 1)] || opciones[0]).focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); (opciones[Math.max(0, i - 1)] || opciones[0]).focus(); }
    else if (e.key === 'Home') { e.preventDefault(); opciones[0] && opciones[0].focus(); }
    else if (e.key === 'End') { e.preventDefault(); opciones[opciones.length - 1] && opciones[opciones.length - 1].focus(); }
    else if (e.key === 'Tab') cerrar();
    else if (e.key.length === 1 && /\S/.test(e.key)) {   // escribir una letra salta a la opción que empieza con ella
      const letra = e.key.toLocaleLowerCase('es');
      const siguiente = opciones.slice(i + 1).concat(opciones.slice(0, i + 1)).find(o => o.textContent.trim().toLocaleLowerCase('es').startsWith(letra));
      if (siguiente) siguiente.focus();
    }
  }, true);

  window.addEventListener('resize', () => cerrar());
  window.addEventListener('scroll', e => {
    if (abierto && abierto.contenedor.classList.contains('cs-pop') && !abierto.contenedor.contains(e.target)) cerrar();
  }, true);

  let pendiente = false;
  function revisarTodo() {
    pendiente = false;
    document.querySelectorAll('select:not([data-cs])').forEach(mejorar);
    document.querySelectorAll('select[data-cs]').forEach(s => s._csRefrescar && s._csRefrescar());
  }
  const observador = new MutationObserver(() => {
    if (!pendiente) { pendiente = true; requestAnimationFrame(revisarTodo); }
  });
  observador.observe(document.body, { childList: true, subtree: true });
  revisarTodo();

  window.UF = window.UF || {};
  window.UF.refrescarMenus = revisarTodo;
})();
