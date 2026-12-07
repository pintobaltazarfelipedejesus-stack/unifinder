
(() => {
  'use strict';

  let supabaseClient = null;
  let initialized = false;

  const $ = id => document.getElementById(id);

  function mensaje(texto, error = false) {
    const summary = $('profileSummary');
    if (!summary) return;

    summary.textContent = texto;
    summary.style.color = error ? '#f87171' : 'inherit';
  }

  function mostrarUsuario(user) {
    const summary = $('profileSummary');
    if (!summary) return;

    const nombre = user.user_metadata?.name || 'Usuario';
    const carrera = user.user_metadata?.career || '';

    summary.replaceChildren();

    const titulo = document.createElement('strong');
    titulo.textContent = `Sesión iniciada: ${nombre}`;

    const correo = document.createElement('p');
    correo.textContent = user.email || '';

    const carreraTexto = document.createElement('p');
    carreraTexto.textContent = carrera
      ? `Carrera: ${carrera}`
      : 'Aún no has indicado una carrera.';

    const cerrar = document.createElement('button');
    cerrar.type = 'button';
    cerrar.textContent = 'Cerrar sesión';

    cerrar.addEventListener('click', async () => {
      cerrar.disabled = true;

      try {
        const { error } = await supabaseClient.auth.signOut();
        if (error) throw error;

        mensaje('Sesión cerrada correctamente.');
      } catch (error) {
        mensaje(error.message || 'No se pudo cerrar la sesión.', true);
      } finally {
        cerrar.disabled = false;
      }
    });

    summary.append(titulo, correo, carreraTexto, cerrar);
  }

  async function iniciarSesion(event) {
    event.preventDefault();
    event.stopImmediatePropagation();

    if (!supabaseClient) {
      mensaje('La conexión todavía se está inicializando. Intenta de nuevo.', true);
      return;
    }

    const email = $('profileEmail')?.value.trim();
    const password = $('profilePassword')?.value;

    if (!email || !password) {
      mensaje('Escribe tu correo y contraseña.', true);
      return;
    }

    const boton = event.currentTarget.querySelector('[type="submit"]');
    if (boton) boton.disabled = true;

    mensaje('Iniciando sesión...');

    try {
      const { data, error } =
        await supabaseClient.auth.signInWithPassword({
          email,
          password
        });

      if (error) throw error;

      mostrarUsuario(data.user);
    } catch (error) {
      mensaje(error.message || 'No se pudo iniciar sesión.', true);
    } finally {
      if (boton) boton.disabled = false;
    }
  }

  async function registrarCuenta(event) {
    event.preventDefault();
    event.stopImmediatePropagation();

    if (!supabaseClient) {
      mensaje('La conexión todavía se está inicializando. Intenta de nuevo.', true);
      return;
    }

    const email = $('profileEmail')?.value.trim();
    const password = $('profilePassword')?.value;
    const nombre = $('profileName')?.value.trim() || '';
    const carrera = $('profileCareer')?.value.trim() || '';

    if (!email || !password) {
      mensaje('Escribe tu correo y contraseña.', true);
      return;
    }

    if (password.length < 8) {
      mensaje('La contraseña debe tener al menos 8 caracteres.', true);
      return;
    }

    const boton = event.currentTarget;
    boton.disabled = true;

    mensaje('Creando tu cuenta...');

    try {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: {
            name: nombre,
            career: carrera
          }
        }
      });

      if (error) throw error;

      if (data.session && data.user) {
        mostrarUsuario(data.user);
      } else {
        mensaje('Cuenta creada. Revisa tu correo para confirmar el registro.');
      }
    } catch (error) {
      mensaje(error.message || 'No se pudo crear la cuenta.', true);
    } finally {
      boton.disabled = false;
    }
  }

  async function iniciar() {
    if (initialized) return;
    initialized = true;

    const form = $('loginForm');
    const botonRegistro = $('registerAccount');

    if (!form) {
      console.error('UniFinder: no se encontró loginForm.');
      return;
    }

    if (botonRegistro) {
      botonRegistro.type = 'button';
      botonRegistro.addEventListener('click', registrarCuenta, true);
    }

    form.addEventListener('submit', iniciarSesion, true);

    mensaje('Conectando con UniFinder...');

    try {
      const respuesta = await fetch('/api/config', {
        cache: 'no-store'
      });

      if (!respuesta.ok) {
        throw new Error(`Error al obtener configuración: ${respuesta.status}`);
      }

      const config = await respuesta.json();

      if (!config.supabase_url || !config.supabase_key) {
        throw new Error('Faltan los datos de configuración de Supabase.');
      }

      mensaje('Cargando servicio de autenticación...');

      const { createClient } = await import(
        'https://esm.sh/@supabase/supabase-js@2'
      );

      supabaseClient = createClient(
        config.supabase_url,
        config.supabase_key
      );

      mensaje('Verificando sesión...');

      const { data, error } = await supabaseClient.auth.getSession();

      if (error) throw error;

      if (data.session?.user) {
        mostrarUsuario(data.session.user);
      } else {
        mensaje('Conexión correcta. Inicia sesión o crea una cuenta.');
      }

      supabaseClient.auth.onAuthStateChange((evento, session) => {
        if (evento === 'SIGNED_OUT') {
          mensaje('Sesión cerrada. Inicia sesión o crea una cuenta.');
          return;
        }

        if (session?.user) {
          mostrarUsuario(session.user);
        }
      });

    } catch (error) {
      console.error('UniFinder Auth:', error);

      mensaje(
        `Error de conexión: ${error.message || 'No se pudo iniciar la autenticación.'}`,
        true
      );
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar, { once: true });
  } else {
    iniciar();
  }
})();
