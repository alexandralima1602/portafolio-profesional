'use strict';

(() => {
  const { base, categories, load } = window.portfolioGallery;
  const annexes = document.getElementById('anexos');
  const grid = document.getElementById('annexPhotoGrid');
  const filters = document.getElementById('annexGalleryFilters');
  const status = document.getElementById('annexGalleryStatus');
  const viewer = document.getElementById('annexPhotoViewer');
  const image = document.getElementById('annexPhotoImage');
  const title = document.getElementById('annexPhotoTitle');
  const meta = document.getElementById('annexPhotoMeta');
  const caption = document.getElementById('annexPhotoCaption');
  const position = document.getElementById('annexPhotoPosition');
  const previous = document.getElementById('annexPhotoPrevious');
  const next = document.getElementById('annexPhotoNext');
  const evidenceButton = document.getElementById('openSoftwareEvidence');
  const dateFormat = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeZone: 'UTC' });

  let photos = [];
  let sequence = [];
  let selectedIndex = 0;
  let activeFilter = '';
  let loading = false;
  let loaded = false;

  function metadata(photo) {
    const date = photo.date ? new Date(photo.date + 'T00:00:00Z') : null;
    return [photo.categoryLabel || categories[photo.category], date && !isNaN(date) ? dateFormat.format(date) : ''].filter(Boolean).join(' · ');
  }

  function showImage(index) {
    selectedIndex = (index + sequence.length) % sequence.length;
    const photo = sequence[selectedIndex];
    title.textContent = photo.title;
    meta.textContent = metadata(photo);
    caption.textContent = photo.description;
    image.alt = photo.alt || photo.title;
    image.src = photo.src;
    position.textContent = (selectedIndex + 1) + ' / ' + sequence.length;
    previous.disabled = next.disabled = sequence.length < 2;
  }

  function openViewer(entries, index, trigger) {
    if (!entries.length) return;
    sequence = entries;
    showImage(index);
    openDialog(viewer, trigger);
  }

  previous.addEventListener('click', () => showImage(selectedIndex - 1));
  next.addEventListener('click', () => showImage(selectedIndex + 1));
  viewer.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || sequence.length < 2) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showImage(selectedIndex + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  let touchStart;
  viewer.querySelector('figure').addEventListener('touchstart', event => {
    touchStart = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  viewer.querySelector('figure').addEventListener('touchend', event => {
    if (!touchStart || sequence.length < 2) return;
    const { clientX, clientY } = event.changedTouches[0];
    const delta = clientX - touchStart.clientX;
    if (Math.abs(delta) > 50 && Math.abs(delta) > Math.abs(clientY - touchStart.clientY)) {
      showImage(selectedIndex + (delta < 0 ? 1 : -1));
    }
    touchStart = null;
  }, { passive: true });
  viewer.addEventListener('close', () => { touchStart = null; });

  evidenceButton.addEventListener('click', () => {
    const entries = [...document.querySelectorAll('#vphDialog .vph-slide')].map(slide => {
      const picture = slide.querySelector('img');
      return {
        src: picture.src,
        alt: picture.alt,
        title: slide.querySelector('h4').textContent,
        description: slide.querySelector('figcaption p').textContent,
        categoryLabel: 'INDECOPI',
      };
    });
    openViewer(entries, 0, evidenceButton);
  });

  function renderGrid() {
    const visible = photos.filter(photo => !activeFilter || photo.category === activeFilter);
    grid.replaceChildren();
    grid.classList.toggle('annex-photo-single', visible.length === 1);
    status.textContent = visible.length ? '' : 'Todavía no hay imágenes publicadas en esta categoría.';
    visible.forEach((photo, index) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'annex-photo-card';
      card.classList.toggle('annex-photo-featured', photo.featured);
      const thumbnail = document.createElement('img');
      thumbnail.src = photo.src;
      thumbnail.alt = '';
      thumbnail.loading = 'lazy';
      thumbnail.decoding = 'async';
      thumbnail.addEventListener('load', () => {
        card.classList.toggle('annex-photo-wide', thumbnail.naturalWidth > thumbnail.naturalHeight * 1.2);
      });
      const label = document.createElement('span');
      label.className = 'annex-photo-label';
      const category = document.createElement('small');
      category.textContent = categories[photo.category];
      const name = document.createElement('strong');
      name.textContent = photo.title;
      label.append(category, name);
      card.append(thumbnail, label);
      card.addEventListener('click', () => openViewer(visible, index, card));
      grid.append(card);
    });
  }

  async function loadGallery() {
    if (annexes.hidden || loaded || loading) return;
    loading = true;
    status.textContent = 'Cargando galería…';
    try {
      photos = (await load()).map(photo => ({ ...photo, src: base + photo.file }));
      const available = new Set(photos.map(photo => photo.category));
      const visibleCategories = Object.entries(categories).filter(([key]) => available.has(key));
      for (const [key, label] of [['', 'Todas'], ...visibleCategories]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.setAttribute('aria-pressed', String(key === activeFilter));
        button.addEventListener('click', () => {
          activeFilter = key;
          [...filters.children].forEach(item => item.setAttribute('aria-pressed', String(item === button)));
          renderGrid();
        });
        filters.append(button);
      }
      filters.hidden = false;
      loaded = true;
      observer.disconnect();
      renderGrid();
    } catch {
      status.textContent = 'La galería no se pudo cargar. ';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = 'Reintentar';
      retry.addEventListener('click', loadGallery);
      status.append(retry);
    } finally {
      loading = false;
    }
  }
  const observer = new MutationObserver(loadGallery);
  observer.observe(annexes, { attributeFilter: ['hidden'] });
  loadGallery();
})();
