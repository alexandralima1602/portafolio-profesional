'use strict';

window.portfolioGallery = (() => {
  const base = 'assets/galeria/';
  const categories = Object.freeze({
    universitaria: 'Vida universitaria',
    profesional: 'Experiencia profesional',
    eventos: 'Eventos académicos',
    investigacion: 'Investigación e innovación',
    otras: 'Otras experiencias',
  });
  const extensions = Object.freeze({
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/avif': 'avif',
  });
  const imageName = /^[a-z0-9][a-z0-9_-]*\.(?:jpe?g|png|webp|gif|avif)$/i;

  function validate(manifest) {
    if (manifest?.version !== 1 || !Array.isArray(manifest.photos)) {
      throw new Error('Formato de galeria.json no reconocido.');
    }
    const ids = new Set();
    const files = new Set();
    let featuredCount = 0;
    for (const photo of manifest.photos) {
      if (!photo || typeof photo.id !== 'string' || !photo.id ||
          typeof photo.file !== 'string' || !imageName.test(photo.file) ||
          typeof photo.title !== 'string' || !photo.title.trim() ||
          typeof photo.description !== 'string' ||
          !Object.hasOwn(categories, photo.category) || typeof photo.featured !== 'boolean' ||
          typeof photo.date !== 'string' || (photo.date && !/^\d{4}-\d{2}-\d{2}$/.test(photo.date)) ||
          ids.has(photo.id) || files.has(photo.file.toLowerCase())) {
        throw new Error('Hay una entrada inválida o duplicada en galeria.json.');
      }
      if (photo.featured && ++featuredCount > 1) throw new Error('Solo puede haber una imagen destacada.');
      ids.add(photo.id);
      files.add(photo.file.toLowerCase());
    }
    return manifest.photos;
  }

  async function load() {
    const response = await fetch(base + 'galeria.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('No se pudo leer galeria.json.');
    return validate(await response.json());
  }

  return { base, categories, extensions, load, validate };
})();
