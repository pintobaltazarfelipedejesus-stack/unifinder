const STORAGE_KEYS = {
  theme: 'unifinder-theme',
  favorites: 'unifinder-favorites',
  profile: 'unifinder-profile'
};

function readUniversities() {
  try {
    const data = JSON.parse(document.body.dataset.universidades || '[]');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

const universities = readUniversities();
const exploreGrid = document.getElementById('exploreGrid');
const favoriteGrid = document.getElementById('favoriteGrid');
const searchInput = document.getElementById('universitySearch');
const catalogCount = document.getElementById('catalogCount');
const exploreEmpty = document.getElementById('exploreEmpty');
const themeSwitch = document.getElementById('themeSwitch');
const loginForm = document.getElementById('loginForm');
const profileSummary = document.getElementById('profileSummary');
const universityDetailOverlay = document.getElementById('universityDetailOverlay');
const universityDetailImage = document.getElementById('universityDetailImage');
const universityGalleryThumbnails = document.getElementById('universityGalleryThumbnails');
const universityDetailFavorite = document.getElementById('universityDetailFavorite');
let selectedUniversity = null;
let selectedImages = [];
let selectedImageIndex = 0;

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return false;
  }
  return true;
}

function getFavorites() {
  const favorites = readStorage(STORAGE_KEYS.favorites, []);
  return Array.isArray(favorites) ? favorites : [];
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

// Imagen de respaldo (SVG incrustado) para cuando un archivo no existe o no carga.
const IMAGE_PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240">' +
  '<rect width="400" height="240" fill="#131834"/>' +
  '<g fill="none" stroke="#8b5cf6" stroke-width="6" stroke-linejoin="round">' +
  '<path d="M120 105l80-40 80 40-80 40z"/><path d="M155 125v40l45 22 45-22v-40"/></g></svg>'
);

// Si una imagen falla, se cambia una sola vez por la de respaldo (sin bucles).
document.addEventListener('error', event => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement) || image.dataset.fallback) return;
  image.dataset.fallback = '1';
  image.src = IMAGE_PLACEHOLDER;
}, true);

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-MX')
    .trim();
}

// Solo las fotos de ESA universidad (hasta 3), sin repetidas ni de otras instituciones.
function universityImages(university) {
  const additionalImages = Array.isArray(university.imagenes) ? university.imagenes : [];
  const images = [...new Set([university.imagen, ...additionalImages].filter(Boolean))];
  return images.length ? images : [IMAGE_PLACEHOLDER];
}

function renderDetailImage() {
  if (!selectedUniversity || !selectedImages.length) return;
  universityDetailImage.dataset.fallback = '';
  universityDetailImage.src = selectedImages[selectedImageIndex];
  universityDetailImage.alt = `Fotografía ${selectedImageIndex + 1} de ${selectedImages.length} de ${selectedUniversity.nombre}`;
  universityGalleryThumbnails.querySelectorAll('.university-gallery-thumbnail').forEach((thumbnail, index) => {
    thumbnail.classList.toggle('active', index === selectedImageIndex);
    thumbnail.setAttribute('aria-pressed', String(index === selectedImageIndex));
  });
}

function updateDetailFavorite() {
  if (!selectedUniversity || !universityDetailFavorite) return;
  const favorite = getFavorites().includes(selectedUniversity.nombre);
  universityDetailFavorite.classList.toggle('active', favorite);
  universityDetailFavorite.setAttribute('aria-pressed', String(favorite));
  universityDetailFavorite.setAttribute('aria-label', favorite ? 'Quitar de favoritos' : 'Agregar a favoritos');
  universityDetailFavorite.textContent = favorite ? '♥' : '♡';
}

function openUniversityDetail(university) {
  if (!university || !universityDetailOverlay) return;
  selectedUniversity = university;
  selectedImages = universityImages(university);
  selectedImageIndex = 0;
  document.getElementById('universityDetailTitle').textContent = university.nombre;
  document.getElementById('universityDetailLocation').textContent = university.ubicacion;
  document.getElementById('universityDetailDescription').textContent = university.descripcion_detallada
    || `${university.descripcion}\n\nPara comparar esta opción, revisa también sus programas, requisitos de admisión, costos y becas. La oferta puede variar entre campus y convocatorias.`;
  renderUniversityFicha(university);
  const singleImage = selectedImages.length < 2;
  ['universityImagePrevious', 'universityImageNext'].forEach(id => {
    const control = document.getElementById(id);
    if (control) control.hidden = singleImage;
  });
  universityGalleryThumbnails.hidden = singleImage;
  universityGalleryThumbnails.innerHTML = selectedImages.map((image, index) => `
    <button class="university-gallery-thumbnail ${index === 0 ? 'active' : ''}" type="button"
      data-image-index="${index}" aria-label="Mostrar imagen ${index + 1}" aria-pressed="${index === 0}">
      <img src="${escapeHTML(image)}" alt="" loading="lazy">
    </button>
  `).join('');
  renderDetailImage();
  updateDetailFavorite();
  universityDetailOverlay.classList.add('open');
  universityDetailOverlay.setAttribute('aria-hidden', 'false');
  document.getElementById('universityDetailClose').focus();
}

// Ficha con tipo, ubicación, áreas y características de la universidad
function renderUniversityFicha(university) {
  const ficha = document.getElementById('universityDetailFicha');
  if (!ficha) return;
  // La ficha completa (datos clave, qué estudiar, ideal para ti…) la arma ajustes.js
  if (window.UF && typeof UF.fichaHTML === 'function') {
    ficha.hidden = false;
    ficha.innerHTML = UF.fichaHTML(university);
    return;
  }
  const grupos = [
    ['Tipo', university.tipo ? [university.tipo] : []],
    ['Estado', university.estado ? [university.estado] : []],
    ['Áreas', university.areas || []],
    ['Destaca', university.rasgos || []]
  ].filter(([, valores]) => valores.length);
  ficha.hidden = !grupos.length;
  ficha.innerHTML = grupos.map(([titulo, valores]) => `
    <div class="ficha-row"><span class="ficha-title">${titulo}</span>
      ${valores.map(valor => `<span class="ficha-chip">${escapeHTML(valor)}</span>`).join('')}</div>`).join('');
}

function closeUniversityDetail() {
  universityDetailOverlay?.classList.remove('open');
  universityDetailOverlay?.setAttribute('aria-hidden', 'true');
}

function universityCard(university, favorite) {
  const name = escapeHTML(university.nombre);
  const image = escapeHTML(university.imagen);
  const location = escapeHTML(university.ubicacion);
  const description = escapeHTML(university.descripcion);
  return `
    <article class="university-card">
      <button class="university-open university-image-open" type="button" data-university="${name}" aria-label="Ver detalles de ${name}">
        <img src="${image}" alt="Campus de ${name}" loading="lazy">
      </button>
      <div class="card-body">
        <div class="card-head">
          <h3><button class="university-open university-title-open" type="button" data-university="${name}">${name}</button></h3>
          <button class="favorite-btn ${favorite ? 'active' : ''}" type="button" data-university="${name}"
            aria-label="${favorite ? 'Quitar de favoritos' : 'Agregar a favoritos'}" aria-pressed="${favorite}">
            ${favorite ? '♥' : '♡'}
          </button>
        </div>
        <span class="card-location">${location}</span>
        <p>${description}</p>
        <button class="university-details-link university-open" type="button" data-university="${name}">Ver descripción y fotos</button>
      </div>
    </article>
  `;
}

function renderExplore() {
  if (!exploreGrid) return;
  // La búsqueda abierta y los filtros viven en extras.js (window.UF)
  const matches = window.UF && typeof UF.filtrarCatalogo === 'function'
    ? UF.filtrarCatalogo(universities)
    : universities.filter(university =>
        normalizeText(`${university.nombre} ${university.ubicacion}`).includes(normalizeText(searchInput?.value)));
  const favorites = getFavorites();

  exploreGrid.innerHTML = matches.map(university =>
    universityCard(university, favorites.includes(university.nombre))
  ).join('');
  if (catalogCount) {
    catalogCount.textContent = `${matches.length} ${matches.length === 1 ? 'universidad' : 'universidades'}`;
  }
  if (exploreEmpty) exploreEmpty.hidden = matches.length > 0;
}

function renderFavorites() {
  if (!favoriteGrid) return;
  const favorites = getFavorites();
  const savedUniversities = universities.filter(university => favorites.includes(university.nombre));

  favoriteGrid.innerHTML = savedUniversities.length
    ? savedUniversities.map(university => universityCard(university, true)).join('')
    : '<div class="empty-state"><h3>Aún no tienes favoritos</h3><p>Explora el catálogo y marca las universidades que te interesen.</p></div>';
}

function toggleFavorite(name) {
  const favorites = getFavorites();
  const next = favorites.includes(name)
    ? favorites.filter(favorite => favorite !== name)
    : [...favorites, name];
  if (!writeStorage(STORAGE_KEYS.favorites, next)) return;
  renderExplore();
  renderFavorites();
  document.querySelectorAll('.result-favorite').forEach(button => {
    const isFavorite = next.includes(button.dataset.university);
    button.classList.toggle('active', isFavorite);
    button.setAttribute('aria-pressed', String(isFavorite));
    button.setAttribute('aria-label', isFavorite ? 'Quitar de favoritos' : 'Agregar a favoritos');
    button.textContent = isFavorite ? '♥' : '♡';
  });
  updateDetailFavorite();
}

function setTheme(theme) {
  const isLight = theme === 'light';
  document.body.classList.toggle('light-mode', isLight);
  if (themeSwitch) themeSwitch.checked = isLight;
  writeStorage(STORAGE_KEYS.theme, isLight ? 'light' : 'dark');
}

function renderProfile() {
  if (!profileSummary) return;
  const profile = readStorage(STORAGE_KEYS.profile, null);
  if (!profile || typeof profile !== 'object') {
    profileSummary.classList.remove('visible');
    profileSummary.innerHTML = '<h2>Tu perfil aparecerá aquí</h2><p>Guarda tus datos para volver a consultarlos en este navegador.</p>';
    return;
  }

  profileSummary.innerHTML = `
    <h2>Perfil guardado</h2>
    <p><strong>Nombre:</strong> ${escapeHTML(profile.name)}</p>
    <p><strong>Correo:</strong> ${escapeHTML(profile.email)}</p>
    <p><strong>Carrera o interés:</strong> ${escapeHTML(profile.career || 'Sin información')}</p>
    <button class="btn-secondary profile-logout" id="profileLogout" type="button">Eliminar perfil</button>
  `;
  profileSummary.classList.add('visible');
  document.getElementById('profileLogout').addEventListener('click', () => {
    try {
      localStorage.removeItem(STORAGE_KEYS.profile);
    } catch {
      return;
    }
    loginForm?.reset();
    renderProfile();
  });
}

function handleUniversityGridClick(event) {
  const favoriteButton = event.target.closest('.favorite-btn');
  if (favoriteButton) {
    toggleFavorite(favoriteButton.dataset.university);
    return;
  }
  const detailButton = event.target.closest('.university-open');
  if (!detailButton) return;
  const university = universities.find(item => item.nombre === detailButton.dataset.university);
  openUniversityDetail(university);
}

exploreGrid?.addEventListener('click', handleUniversityGridClick);
favoriteGrid?.addEventListener('click', handleUniversityGridClick);

document.getElementById('resultsList')?.addEventListener('click', event => {
  const favoriteButton = event.target.closest('.result-favorite');
  if (favoriteButton) {
    toggleFavorite(favoriteButton.dataset.university);
    return;
  }
  const detailButton = event.target.closest('.result-open');
  if (!detailButton) return;
  const index = Number(detailButton.dataset.resultIndex);
  openUniversityDetail(window.universidadesResultados?.[index]);
});

universityDetailFavorite?.addEventListener('click', () => {
  if (selectedUniversity) toggleFavorite(selectedUniversity.nombre);
});

universityGalleryThumbnails?.addEventListener('click', event => {
  const thumbnail = event.target.closest('[data-image-index]');
  if (!thumbnail) return;
  selectedImageIndex = Number(thumbnail.dataset.imageIndex);
  renderDetailImage();
});

document.getElementById('universityImagePrevious')?.addEventListener('click', () => {
  if (!selectedImages.length) return;
  selectedImageIndex = (selectedImageIndex - 1 + selectedImages.length) % selectedImages.length;
  renderDetailImage();
});

document.getElementById('universityImageNext')?.addEventListener('click', () => {
  if (!selectedImages.length) return;
  selectedImageIndex = (selectedImageIndex + 1) % selectedImages.length;
  renderDetailImage();
});

document.getElementById('universityDetailClose')?.addEventListener('click', closeUniversityDetail);
document.getElementById('universityDetailDone')?.addEventListener('click', closeUniversityDetail);

document.getElementById('universityDetailSimulacro')?.addEventListener('click', () => {
  if (!selectedUniversity) return;
  const clave = selectedUniversity.clave || selectedUniversity.nombre;
  closeUniversityDetail();
  if (window.UF && typeof UF.abrirSimulacro === 'function') UF.abrirSimulacro(clave);
});

universityDetailOverlay?.addEventListener('click', event => {
  if (event.target === universityDetailOverlay) closeUniversityDetail();
});

document.addEventListener('keydown', event => {
  if (!universityDetailOverlay?.classList.contains('open')) return;
  if (event.key === 'Escape') closeUniversityDetail();
  if (selectedImages.length < 2) return;
  if (event.key === 'ArrowLeft') document.getElementById('universityImagePrevious')?.click();
  if (event.key === 'ArrowRight') document.getElementById('universityImageNext')?.click();
});

searchInput?.addEventListener('input', renderExplore);
themeSwitch?.addEventListener('change', () => setTheme(themeSwitch.checked ? 'light' : 'dark'));
document.getElementById('btnHome')?.addEventListener('click', () => cambiarVista('inicio'));

// El inicio de sesión y el registro los gestiona 12-supabase-auth.js.

setTheme(readStorage(STORAGE_KEYS.theme, 'dark'));
renderExplore();
renderFavorites();
renderProfile();