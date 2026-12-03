
'use strict';

const byId = id => document.getElementById(id);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;

const themeButton = byId('theme');
function setTheme(theme) {
  root.dataset.theme = theme;
  themeButton.textContent = theme === 'light' ? '☾' : '☼';
  themeButton.setAttribute('aria-label', theme === 'light' ? 'Activar tema oscuro' : 'Activar tema claro');
}
setTheme(root.dataset.theme);
themeButton.addEventListener('click', () => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  setTheme(next);
  try { localStorage.setItem('alexandra-theme', next); } catch {}
});


const views = all('[data-view]');
const navLinks = all('.mainlinks a');
navLinks.forEach(link => {
  const label = link.querySelector('span').textContent.trim();
  link.setAttribute('aria-label', label);
  link.title = label;
});
const tabs = all('[role="tab"]');
function selectTab(tab) {
  tabs.forEach(candidate => {
    const selected = candidate === tab;
    candidate.setAttribute('aria-selected', String(selected));
    candidate.tabIndex = selected ? 0 : -1;
    const panel = byId(candidate.getAttribute('aria-controls'));
    panel.hidden = !selected;
    if (selected && panel.id === 'panel-certificaciones') {
      all('.certphoto img', panel).forEach(image => { image.loading = 'eager'; });
    }
    panel.classList.toggle('enter', selected);
  });
}

let currentView;
function renderRoute(moveFocus = false) {
  const [hashView, hashTab] = location.hash.slice(1).split('/');
  if (hashView === 'contenido' && currentView) {
    byId('contenido').focus();
    return;
  }
  const aliases = { certificados: 'certificaciones', tecnologias: 'herramientas' };
  const routeId = hashView === 'ruta' ? 'plan' : hashView;
  const requestedTab = aliases[hashView] || hashTab;
  const view = views.find(node => node.id === (aliases[hashView] ? 'cv' : routeId)) || views[0];
  const viewChanged = currentView !== view;
  all('dialog[open]').forEach(dialog => dialog.close());
  views.forEach(node => {
    node.hidden = node !== view;
    node.classList.toggle('enter', node === view);
  });
  navLinks.forEach(link => {
    if (link.hash === '#' + view.id || (view.id === 'plan' && link.hash === '#sobre')) {
      link.setAttribute('aria-current', view.id === 'plan' ? 'location' : 'page');
    }
    else link.removeAttribute('aria-current');
  });
  if (view.id === 'cv' || !currentView) {
    selectTab(tabs.find(tab => tab.id === 'tab-' + requestedTab) || tabs[0]);
  }
  currentView = view;
  if (viewChanged || (moveFocus && hashView === view.id && !hashTab)) {
    window.scrollTo(0, 0);
    if (moveFocus) {
      const title = byId(view.getAttribute('aria-labelledby'));
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
      requestAnimationFrame(() => {
        if (currentView === view) window.scrollTo(0, 0);
      });
    }
  }
  if (view === views[0]) {
    startBadgeMotion();
    if (viewChanged) restartTyping();
  }
}
window.addEventListener('hashchange', () => renderRoute(true));
document.querySelector('.skip-link').addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  byId('contenido').focus();
});
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

function activateTab(tab) {
  const hash = '#cv/' + tab.id.slice(4);
  if (location.hash !== hash) {
    history.pushState(null, '', hash);
    renderRoute();
  }
  tab.focus();
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => activateTab(tab));
  tab.addEventListener('keydown', event => {
    const positions = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tabs.length - 1 };
    if (!(event.key in positions)) return;
    event.preventDefault();
    activateTab(tabs[(positions[event.key] + tabs.length) % tabs.length]);
  });
});

function openDialog(dialog, trigger) {
  dialog.showModal();
  dialog.scrollTop = 0;
  dialog.addEventListener('close', () => {
    if (!trigger.closest('[hidden]')) trigger.focus({ preventScroll: true });
  }, { once: true });
}
all('[data-dialog]').forEach(link => link.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  openDialog(byId(link.dataset.dialog), link);
}));
all('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));

function configureFilter(buttons, items, readFilter, allLabel) {
  buttons.forEach(button => button.addEventListener('click', () => {
    const filter = readFilter(button);
    buttons.forEach(candidate => candidate.setAttribute('aria-pressed', String(candidate === button)));
    items.forEach(item => { item.hidden = filter !== allLabel && item.dataset.cat !== filter && !item.dataset.extraCategory?.split("|").includes(filter); });
  }));
}
configureFilter(all('[data-filter]'), all('.project'), button => button.dataset.filter, 'Todos');
configureFilter(all('[data-cert-filter]'), all('.realcert'), button => button.textContent.trim(), 'Todas');

all('[data-credential]').forEach(button => button.addEventListener('click', () => {
  const card = button.closest('.realcert');
  const title = card.querySelector('h3').textContent;
  const date = card.querySelector('p').textContent;
  const image = card.querySelector('img');
  const [original, download] = all('.certactions a', card);
  byId('credentialTitle').textContent = title;
  byId('credentialDate').textContent = date;
  byId('credentialImage').src = image.src;
  byId('credentialImage').alt = title + ' · ' + date;
  byId('credentialOpen').href = original.href;
  byId('credentialDownload').href = download.href;
  byId('credentialDownload').download = download.download;
  openDialog(byId('credentialDialog'), button);
}));

function configureCareerRoadmap() {
  const plan = byId('plan');
  const stations = all('.career-stop button', plan);
  const panels = stations.map(button => byId(button.getAttribute('aria-controls')));
  const previous = byId('careerPrevious');
  const next = byId('careerNext');
  const status = byId('careerStationStatus');
  let active = 0;

  function selectStation(index, focus = false) {
    if (index < 0 || index >= stations.length || index === active) return;
    stations[active].setAttribute('aria-pressed', 'false');
    panels[active].hidden = true;
    active = index;
    stations[active].setAttribute('aria-pressed', 'true');
    panels[active].hidden = false;
    previous.setAttribute('aria-disabled', String(active === 0));
    next.setAttribute('aria-disabled', String(active === stations.length - 1));
    status.textContent = 'Estación ' + (active + 1) + ' de ' + stations.length + ': ' +
      panels[active].querySelector('h3').textContent;
    if (focus) stations[active].focus();
  }

  stations.forEach((button, index) => {
    button.addEventListener('click', () => selectStation(index));
    button.addEventListener('keydown', event => {
      const destinations = {
        ArrowLeft: index - 1,
        ArrowUp: index - 1,
        ArrowRight: index + 1,
        ArrowDown: index + 1,
        Home: 0,
        End: stations.length - 1,
      };
      if (!Object.hasOwn(destinations, event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      selectStation(destinations[event.key], true);
    });
  });
  previous.addEventListener('click', () => selectStation(active - 1));
  next.addEventListener('click', () => selectStation(active + 1));

  plan.querySelector('[data-dialog="careerDocument"]').addEventListener('click', () => {
    const body = byId('careerDocumentBody');
    if (byId('careerDocument').open && !body.firstElementChild) {
      body.append(byId('careerDocumentPreview').content.cloneNode(true));
    }
  });
}

configureCareerRoadmap();

const projects = {
};

function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}
function appendEvidence(container, entries) {
  if (!entries?.length) return false;
  container.classList.add('evidence-gallery');
  entries.forEach(({ type, src, label }) => {
    const node = element(type === 'image' || type === 'gif' ? 'img' : type === 'video' ? 'video' : 'a');
    if (type === 'image' || type === 'gif') {
      node.src = src;
      node.alt = label;
      node.loading = 'lazy';
    } else if (type === 'video') {
      node.src = src;
      node.controls = true;
      node.preload = 'metadata';
      node.setAttribute('aria-label', label);
    } else {
      node.href = src;
      node.className = 'btn';
      node.textContent = label;
      node.target = '_blank';
      node.rel = 'noopener';
    }
    container.append(node);
  });
  return true;
}
const evidence = window.portfolioEvidence || {};
all('.project').forEach(card => {
  const button = card.querySelector('[data-project]');
  if (!button) return;
  const slug = button.dataset.project;
  const preview = evidence.projects?.[slug]?.find(item => item.type === 'image' && !/\.gif(?:$|[?#])/i.test(item.src));
  if (!preview) return;
  const art = card.querySelector('.art');
  art.replaceChildren();
  art.classList.add('real-art');
  appendEvidence(art, [preview]);
});
all('[data-project]').forEach(button => button.addEventListener('click', () => {
  const card = button.closest('.project');
  const slug = button.dataset.project;
  const [objective, contribution, result] = projects[slug];
  byId('projectTitle').textContent = card.querySelector('h3').textContent;
  const list = element('dl');
  const facts = [
    ['Objetivo', objective],
    ['Contribución personal', contribution],
    ['Tecnologías', all('.project-tools li', card).map(tool => tool.textContent).join(' · ')],
    ['Resultado', result]
  ];
  facts.forEach(([label, detail]) => list.append(element('dt', label), element('dd', detail)));
  const files = element('div');
  if (!appendEvidence(files, evidence.projects?.[slug])) files.append(element('p', 'Evidencias originales pendientes de publicación.'));
  byId('dialogContent').replaceChildren(list, element('h3', 'Evidencias'), files);
  openDialog(byId('projectDialog'), button);
}));

const evidenceGallery = byId('isefGallery');
const evidenceThumbnails = byId('isefThumbnails');
const expandedEvidence = byId('isefExpanded');
const evidenceItems = all('.ise-gallery-item', evidenceThumbnails);
const availableEvidence = () => evidenceItems.filter(item => !item.hidden);
const previousEvidence = byId('isefPrevious');
const nextEvidence = byId('isefNext');
let currentEvidence;
function showEvidence(item) {
  const entries = availableEvidence();
  const image = item.querySelector('img');
  byId('isefLarge').src = image.currentSrc || image.src;
  byId('isefLarge').alt = image.alt;
  byId('isefCaption').replaceChildren(...[...item.querySelector('figcaption').childNodes].map(node => node.cloneNode(true)));
  byId('isefPosition').textContent = (entries.indexOf(item) + 1) + ' / ' + entries.length;
  previousEvidence.disabled = nextEvidence.disabled = entries.length < 2;
  currentEvidence = item;
  evidenceThumbnails.hidden = true;
  expandedEvidence.hidden = false;
  evidenceGallery.scrollTop = 0;
}
function stepEvidence(step) {
  const entries = availableEvidence();
  if (entries.length < 2 || expandedEvidence.hidden) return;
  showEvidence(entries[(entries.indexOf(currentEvidence) + step + entries.length) % entries.length]);
}
evidenceItems.forEach(item => {
  const image = item.querySelector('img');
  image.decode().then(() => {
    item.hidden = false;
    byId('openIsefGallery').hidden = false;
  }).catch(() => {});
  item.querySelector('button').addEventListener('click', () => {
    showEvidence(item);
    byId('isefBack').focus();
  });
});
byId('isefBack').addEventListener('click', () => {
  expandedEvidence.hidden = true;
  evidenceThumbnails.hidden = false;
  currentEvidence.querySelector('button').focus();
});
previousEvidence.addEventListener('click', () => stepEvidence(-1));
nextEvidence.addEventListener('click', () => stepEvidence(1));
evidenceGallery.addEventListener('keydown', event => {
  if (expandedEvidence.hidden || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  stepEvidence(event.key === 'ArrowLeft' ? -1 : 1);
});
evidenceGallery.addEventListener('close', () => {
  expandedEvidence.hidden = true;
  evidenceThumbnails.hidden = false;
});


if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  all('.project').forEach(card => {
    card.addEventListener('pointermove', event => {
      if (reducedMotion.matches) return;
      const bounds = card.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - .5;
      const y = (event.clientY - bounds.top) / bounds.height - .5;
      card.style.transform = 'perspective(950px) rotateX(' + (-y * 4) + 'deg) rotateY(' + (x * 4) + 'deg)';
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });
}



const contactDelivery = {
  serviceId: '',
  publicKey: '',
  // Configura un destinatario fijo en cada plantilla de EmailJS.
  templates: { personal: '', institucional: '' },
};

function configureContact() {
  const form = byId('contactForm');
  const inputs = byId('contactInputs');
  const recipient = form.elements.namedItem('recipient');
  const submit = byId('contactSubmit');
  const draft = byId('contactDraft');
  const help = byId('contactHelp');
  const status = byId('contactFormStatus');
  const addresses = {
    personal: byId('contact-personal'),
    institucional: byId('contact-institucional'),
  };
  let sending = false;

  all('[data-copy-address]', byId('contacto')).forEach(button => {
    button.addEventListener('click', async () => {
      const address = byId(button.dataset.copyAddress).textContent.trim();
      try {
        await navigator.clipboard.writeText(address);
        byId('copyStatus').textContent = 'Correo copiado: ' + address;
      } catch {
        byId('copyStatus').textContent = 'No se pudo copiar el correo. Puedes seleccionar la dirección y copiarla manualmente.';
      }
    });
  });

  function directAvailable() {
    return Boolean(contactDelivery.serviceId && contactDelivery.publicKey && contactDelivery.templates[recipient.value]);
  }

  function syncDelivery() {
    const direct = directAvailable();
    help.textContent = direct ? 'El mensaje se enviará al correo seleccionado.' :
      'Prepara un borrador para abrirlo en tu aplicación de correo.';
    submit.textContent = direct ? 'Enviar mensaje' : 'Preparar borrador';
  }

  function showStatus(message, state = '') {
    status.dataset.state = state;
    status.textContent = message;
  }

  function showDraft(data) {
    const body = [data.message, '', data.name, data.email].join('\r\n');
    draft.href = addresses[data.recipient].href + '?subject=' + encodeURIComponent(data.subject) + '&body=' + encodeURIComponent(body);
    draft.hidden = false;
  }

  form.addEventListener('input', event => {
    event.target.setCustomValidity('');
    draft.hidden = true;
    showStatus('');
  });
  recipient.addEventListener('change', syncDelivery);
  syncDelivery();

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending || !form.reportValidity()) return;

    const data = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
    const blank = ['name', 'email', 'subject', 'message'].find(key => !data[key]);
    if (blank) {
      const field = form.elements.namedItem(blank);
      field.setCustomValidity('Completa este campo.');
      field.reportValidity();
      showStatus('Completa los campos obligatorios.', 'error');
      return;
    }
    if (!Object.hasOwn(addresses, data.recipient)) {
      showStatus('Selecciona un destinatario válido.', 'error');
      return;
    }

    if (!directAvailable()) {
      showDraft(data);
      showStatus('Borrador preparado. Ábrelo en tu aplicación de correo para enviarlo.');
      return;
    }

    sending = true;
    inputs.disabled = submit.disabled = true;
    draft.hidden = true;
    showStatus('Enviando mensaje…');
    try {
      const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: contactDelivery.serviceId,
          template_id: contactDelivery.templates[data.recipient],
          user_id: contactDelivery.publicKey,
          template_params: { from_name: data.name, reply_to: data.email, subject: data.subject, message: data.message },
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (response.status !== 200 || (await response.text()).trim() !== 'OK') throw new Error('Envío sin confirmación');
      form.reset();
      recipient.value = data.recipient;
      showStatus('Mensaje enviado correctamente.', 'success');
    } catch {
      showDraft(data);
      showStatus('No se pudo confirmar el envío. Puedes abrir el borrador en tu aplicación de correo.', 'error');
    } finally {
      sending = false;
      inputs.disabled = submit.disabled = false;
      syncDelivery();
    }
  });
}

configureContact();

const scene = byId('scene');
const rig = byId('rig');
const drop = byId('drop');
const role = byId('role');
const home = byId('inicio');
const artwork = window.createPortfolioScene?.(byId('badgeCanvas'), byId('orbitCanvas'), scene.querySelector('.face img'));
const specialties = ['Ingeniería Informática', 'Data Engineering', 'Data Science', 'Artificial Intelligence', 'Data Analytics & BI', 'Process Automation', 'UX/UI Design', 'Quality Assurance', 'Software Development'];
const pitch = { value: 0, target: 0, speed: 0 };
const yaw = { value: 0, target: 0, speed: 0 };
const roll = { value: -7, target: -7, speed: 0 };
const pullX = { value: 0, target: 0, speed: 0 };
const pullY = { value: 0, target: 0, speed: 0 };
let cursorX = 0;
let cursorY = 0;
let base = 0;
let drag;
let frame;
let typing;

let previousFrame;

function startBadgeMotion() {
  if (frame || currentView !== home) return;
  frame = requestAnimationFrame(animateBadge);
}
function animateBadge(time) {
  frame = undefined;
  if (currentView !== home) {
    previousFrame = undefined;
    return;
  }
  const reduced = reducedMotion.matches;
  if (!reduced && previousFrame !== undefined && time - previousFrame < 22) {
    startBadgeMotion();
    return;
  }
  previousFrame = time;
  for (const axis of [pitch, yaw, roll, pullX, pullY]) {
    axis.speed = (axis.speed + (axis.target - axis.value) * .045) * .85;
    axis.value += axis.speed;
  }
  const x = reduced ? 0 : pitch.value;
  const y = reduced ? base : yaw.value;
  const z = reduced ? -7 : roll.value + Math.sin(time / 1400) * 3;
  const mesh = artwork?.drawBadge(x, y) === true;
  rig.classList.toggle('mesh-ready', mesh);
  const shift = reduced ? '' : 'translate3d(' + pullX.value + 'px,' + pullY.value + 'px,0) ';
  rig.style.transform = shift + 'rotateZ(' + z + 'deg)';
  badgeRegion.style.transform = mesh ? '' : 'rotateX(' + x + 'deg) rotateY(' + y + 'deg)';
  artwork?.drawOrbit(reduced ? 0 : time, cursorX, cursorY);
  if (!reduced) startBadgeMotion();
}
const badgeRegion = rig.querySelector('.id');
scene.addEventListener('dragstart', event => event.preventDefault());
scene.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || reducedMotion.matches) return;
  const bounds = badgeRegion.getBoundingClientRect();
  if (event.clientX < bounds.left - 15 || event.clientX > bounds.right + 15 ||
      event.clientY < bounds.top - 15 || event.clientY > bounds.bottom + 15) return;
  event.preventDefault();
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  scene.classList.add('dragging');
  scene.setPointerCapture(event.pointerId);
});
scene.addEventListener('pointermove', event => {
  if (!event.isPrimary || reducedMotion.matches) return;
  if (drag?.id === event.pointerId) {
    const x = event.clientX - drag.x;
    const y = event.clientY - drag.y;
    pullX.target = Math.max(-105, Math.min(105, x * .72));
    pullY.target = Math.max(-62, Math.min(62, y * .58));
    yaw.target = base + Math.max(-68, Math.min(68, x * .56));
    pitch.target = Math.max(-32, Math.min(32, -y * .34));
    roll.target = Math.max(-34, Math.min(24, -7 + x * .18));
  } else if (event.pointerType === 'mouse') {
    const bounds = scene.getBoundingClientRect();
    yaw.target = base + (event.clientX - bounds.left - bounds.width / 2) * .15;
    pitch.target = -(event.clientY - bounds.top - bounds.height / 2) * .08;
  }
});
function releaseBadge() {
  drag = undefined;
  scene.classList.remove('dragging');
  pullX.target = pullY.target = 0;
  pitch.target = 0;
  yaw.target = base;
  roll.target = -7;
}
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => scene.addEventListener(type, event => {
  if (event.pointerId === drag?.id) releaseBadge();
}));
scene.addEventListener('pointerleave', () => { if (!drag) releaseBadge(); });
byId('flip').addEventListener('click', () => {
  base += 180;
  releaseBadge();
  startBadgeMotion();
});
home.addEventListener('pointermove', event => {
  if (reducedMotion.matches || event.pointerType !== 'mouse') return;
  const bounds = home.getBoundingClientRect();
  cursorX = (event.clientX - bounds.left) / bounds.width - .5;
  cursorY = (event.clientY - bounds.top) / bounds.height - .5;
  home.classList.add('spotlight-active');
  home.style.setProperty('--glow-x', 50 + cursorX * 100 + '%');
  home.style.setProperty('--glow-y', 50 + cursorY * 100 + '%');
});
home.addEventListener('pointerleave', () => {
  cursorX = cursorY = 0;
  home.classList.remove('spotlight-active');
  home.style.removeProperty('--glow-x');
  home.style.removeProperty('--glow-y');
});
function restartTyping(delay = 2100) {
  clearTimeout(typing);
  role.textContent = specialties[0];
  if (reducedMotion.matches || currentView !== home) return;
  let index = 0;
  let length = specialties[0].length;
  let erase = true;
  function tick() {
    if (currentView !== home || reducedMotion.matches) return;
    length += erase ? -1 : 1;
    let pause = erase ? 44 : 78;
    if (length < 1) {
      index = (index + 1) % specialties.length;
      length = 1;
      erase = false;
      pause = 130;
    } else if (length === specialties[index].length) {
      erase = true;
      pause = 1900;
    }
    role.textContent = specialties[index].slice(0, length);
    typing = setTimeout(tick, pause);
  }
  typing = setTimeout(tick, delay);
}
function entrance() {
  if (reducedMotion.matches) return;
  const loader = byId('loader');
  const portrait = scene.querySelector('.face img');
  loader.hidden = false;
  const start = performance.now();
  const minimum = 1450;
  const maximum = 2600;
  function progress(time) {
    const elapsed = time - start;
    const finished = elapsed >= minimum && (portrait.complete || elapsed >= maximum);
    const percent = finished ? 100 : Math.min(94, Math.floor(elapsed / minimum * 100));
    byId('bar').style.width = percent + '%';
    byId('pct').textContent = percent + '%';
    if (!finished && currentView === home && !reducedMotion.matches) {
      requestAnimationFrame(progress);
    } else {
      loader.classList.add('hide');
      if (currentView === home && !reducedMotion.matches) {
        roll.speed = 1.5;
        drop.classList.add('fall');
      }
    }
  }
  requestAnimationFrame(progress);
}
reducedMotion.addEventListener('change', () => {
  restartTyping();
  startBadgeMotion();
  if (reducedMotion.matches) all('.project').forEach(card => { card.style.transform = ''; });
});
byId('badgeCanvas').addEventListener('meshready', startBadgeMotion);
window.addEventListener('resize', startBadgeMotion, { passive: true });
renderRoute();
if (location.hash === '#contenido') byId('contenido').focus();
if (currentView === home) entrance();



function configureProjectGallery(key) {
  const dialog = byId(key + 'Dialog');
  const slides = all('.' + key + '-slide', dialog);
  const imageSelector = '.' + key + '-image';
  const zoomButton = byId(key + 'Zoom');
  let index = 0;

  function setZoom(expanded) {
    const frame = slides[index].querySelector(imageSelector);
    frame.classList.toggle('is-expanded', expanded);
    if (!expanded) frame.scrollLeft = 0;
    frame.tabIndex = expanded ? 0 : -1;
    zoomButton.setAttribute('aria-pressed', String(expanded));
    zoomButton.textContent = expanded ? 'Reducir captura' : 'Ampliar captura';
  }

  function move(step) {
    setZoom(false);
    index = (index + step + slides.length) % slides.length;
    slides.forEach((slide, position) => { slide.hidden = position !== index; });
    byId(key + 'Position').textContent = (index + 1) + ' / ' + slides.length;
  }

  all('[data-' + key + '-step]', dialog).forEach(button => {
    button.addEventListener('click', () => move(Number(button.getAttribute('data-' + key + '-step'))));
  });
  zoomButton.addEventListener('click', () => setZoom(zoomButton.getAttribute('aria-pressed') !== 'true'));
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.target.closest(imageSelector) || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  });
  dialog.addEventListener('close', () => move(-index));
}

configureProjectGallery('rutalab');
configureProjectGallery('accidentes');
configureProjectGallery('planchef');
configureProjectGallery('kanban');
configureProjectGallery('documentTracker');
configureProjectGallery('vph');

function configureAbout() {
  const section = byId('sobre');
  const comparison = section.querySelector('.about-comparison');
  const editor = section.querySelector('.about-window');
  const slider = byId('aboutSplit');
  const compareLabel = byId('aboutCompareFile');
  const profileCode = byId('aboutProfileCode');
  const compareCode = byId('aboutCompareCode');
  const fileButtons = all('[data-about-file]', section);
  const hobbies = section.querySelector('.about-hobbies');
  const stats = section.querySelector('.about-stats');
  const counts = all('[data-about-count]', stats).map(node => [node, all(node.dataset.aboutCount).length]);
  const milestones = all('.about-timeline button', section);
  const files = {
    profile: [
      'class Alexandra:',
      '    name = "Alexandra Nancy Lima Quispe"',
      '    degree = "Ingeniería Informática"',
      '    university = "UPCH"',
      '    location = "Perú"',
      '',
      '    interests = [',
      '        "Data Engineering",',
      '        "Data Science",',
      '        "Artificial Intelligence",',
      '        "Process Automation",',
      '    ]',
    ],
    projects: [
      'projects = [',
      '    "Accidentes en Perú",',
      '    "Clasificador VPH",',
      '    "Tablero web Kanban",',
      '    "Document Tracker",',
      '    "Planchef Perú",',
      '    "RutaLab",',
      ']',
    ],
    hobbies: [
      'hobbies = [',
      '    "Pintar",',
      '    "Ver series",',
      '    "Ver anime",',
      '    "Jugar videojuegos",',
      '    "Cocinar",',
      ']',
    ],
  };

  function renderCode(list, source) {
    const tokens = /("[^"]*"|\bclass\b|\b[A-Za-z_]\w*(?=\s*[:=]))/g;
    const rows = source.map(line => {
      const item = element('li');
      const code = element('code');
      let end = 0;
      for (const match of line.matchAll(tokens)) {
        const token = match[0];
        const part = element('span', token);
        part.className = token.startsWith('"') ? 'about-string' : token === 'class' ? 'about-keyword' : 'about-field';
        code.append(line.slice(end, match.index), part);
        end = match.index + token.length;
      }
      code.append(line.slice(end));
      item.append(code);
      return item;
    });
    list.replaceChildren(...rows);
    rows.at(-1).firstElementChild.classList.add('about-cursor');
  }

  let typingTimer;
  function finishTyping(list) {
    clearTimeout(typingTimer);
    all('.about-pending', list).forEach(row => row.classList.remove('about-pending'));
    all('code', list).forEach(code => code.style.removeProperty('clip-path'));
  }

  function typeCode(list) {
    if (reducedMotion.matches) return;
    const rows = all('li', list);
    let index = 0;
    let visible = 0;
    rows.forEach(row => row.classList.add('about-pending'));
    function type() {
      const row = rows[index];
      const code = row.firstElementChild;
      const length = code.textContent.length;
      row.classList.remove('about-pending');
      visible += 4;
      if (visible < length) {
        code.style.clipPath = 'inset(0 ' + (100 - visible / length * 100) + '% 0 0)';
      } else {
        code.style.removeProperty('clip-path');
        visible = 0;
        index++;
      }
      if (index < rows.length) typingTimer = setTimeout(type, 18);
    }
    type();
  }

  let selectedFile = 'projects';
  let demoFrame;
  let countFrame;
  let interacted = false;
  function setSplit(value) {
    slider.value = value;
    comparison.style.setProperty('--split', slider.value + '%');
    slider.setAttribute('aria-valuetext', slider.value + ' % profile.py, ' + (100 - Number(slider.value)) + ' % ' + selectedFile + '.py');
  }

  function stopDemo() {
    interacted = true;
    cancelAnimationFrame(demoFrame);
    finishTyping(profileCode);
    finishTyping(compareCode);
  }

  renderCode(profileCode, files.profile);
  renderCode(compareCode, files.projects);
  setSplit(slider.value);
  counts.forEach(([node, total]) => { node.textContent = total; });

  function moveDivider(event) {
    const bounds = comparison.getBoundingClientRect();
    const percentage = (event.clientX - bounds.left) / bounds.width * 100;
    setSplit(Math.round(Math.max(0, Math.min(100, percentage))));
  }

  slider.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    stopDemo();
    slider.focus({ preventScroll: true });
    slider.setPointerCapture(event.pointerId);
    moveDivider(event);
  });
  slider.addEventListener('pointermove', event => {
    if (slider.hasPointerCapture(event.pointerId)) moveDivider(event);
  });
  slider.addEventListener('keydown', stopDemo);
  slider.addEventListener('input', () => setSplit(slider.value));
  fileButtons.forEach(button => button.addEventListener('click', () => {
    const next = button.dataset.aboutFile;
    if (next === selectedFile) return;
    stopDemo();
    selectedFile = next;
    compareLabel.textContent = next + '.py';
    compareLabel.parentElement.setAttribute('aria-label', compareLabel.textContent);
    fileButtons.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    renderCode(compareCode, files[next]);
    setSplit(Number(slider.value) > 64 ? 44 : slider.value);
    typeCode(compareCode);
  }));

  milestones.forEach(button => button.addEventListener('click', () => {
    milestones.forEach(candidate => {
      const selected = candidate === button;
      candidate.setAttribute('aria-expanded', String(selected));
      byId(candidate.getAttribute('aria-controls')).hidden = !selected;
    });
  }));

  function resetTilt() {
    editor.style.removeProperty('--about-x');
    editor.style.removeProperty('--about-y');
  }

  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const editorArea = editor.parentElement;
    editorArea.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || event.buttons || reducedMotion.matches) return;
      const bounds = editorArea.getBoundingClientRect();
      editor.style.setProperty('--about-x', (0.5 - (event.clientY - bounds.top) / bounds.height) * 6 + 'deg');
      editor.style.setProperty('--about-y', ((event.clientX - bounds.left) / bounds.width - 0.5) * 7 + 'deg');
    }, { passive: true });
    editorArea.addEventListener('pointerleave', resetTilt);
  }

  function demonstrateEditor() {
    if (interacted) return;
    typeCode(profileCode);
    const start = performance.now() + 320;
    function sweep(time) {
      const progress = Math.max(0, Math.min((time - start) / 1450, 1));
      setSplit(Math.round(52 - 24 * Math.sin(progress * Math.PI) ** 2));
      if (progress < 1) demoFrame = requestAnimationFrame(sweep);
    }
    demoFrame = requestAnimationFrame(sweep);
  }

  function animateCounts() {
    const start = performance.now();
    function step(time) {
      const progress = Math.min((time - start) / 620, 1);
      counts.forEach(([node, total]) => { node.textContent = Math.round(total * (1 - (1 - progress) ** 2)); });
      if (progress < 1) countFrame = requestAnimationFrame(step);
    }
    countFrame = requestAnimationFrame(step);
  }

  const onEnter = new Map([
    [editor, demonstrateEditor],
    [stats, animateCounts],
    [hobbies, () => hobbies.classList.add('is-animated')],
  ]);
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      if (!reducedMotion.matches) onEnter.get(entry.target)();
    });
  }, { threshold: .25 });
  onEnter.forEach((_, node) => observer.observe(node));

  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) return;
    stopDemo();
    resetTilt();
    cancelAnimationFrame(countFrame);
    counts.forEach(([node, total]) => { node.textContent = total; });
  });
}

configureAbout();

function configureProfessionalView() {
  const section = byId('cv');
  const orbit = section.querySelector('.professional-orbit');
  const pause = byId('professionalPause');
  const preview = section.querySelector('.professional-preview');
  const timeline = section.querySelector('.professional-milestones');
  const milestones = all('button', timeline);
  const explore = section.querySelector('.professional-stack a');

  pause.addEventListener('click', () => {
    pause.setAttribute('aria-pressed', String(orbit.classList.toggle('is-paused')));
  });
  explore.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    activateTab(byId('tab-herramientas'));
  });

  function resetPreview() {
    ['--paper-x', '--paper-y', '--spot-x', '--spot-y'].forEach(property => preview.style.removeProperty(property));
  }

  preview.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
    const bounds = preview.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    preview.style.setProperty('--paper-x', (0.5 - y) * 13 + 'deg');
    preview.style.setProperty('--paper-y', (x - 0.5) * 17 + 'deg');
    preview.style.setProperty('--spot-x', x * 100 + '%');
    preview.style.setProperty('--spot-y', y * 100 + '%');
  }, { passive: true });
  preview.addEventListener('pointerleave', resetPreview);
  reducedMotion.addEventListener('change', resetPreview);

  function selectMilestone(button) {
    milestones.forEach(candidate => {
      const selected = candidate === button;
      candidate.setAttribute('aria-expanded', String(selected));
      byId(candidate.getAttribute('aria-controls')).hidden = !selected;
    });
  }

  milestones.forEach((button, index) => {
    button.addEventListener('click', () => selectMilestone(button));
    button.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const positions = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: milestones.length - 1 };
      if (!Object.hasOwn(positions, event.key)) return;
      event.preventDefault();
      const next = milestones[(positions[event.key] + milestones.length) % milestones.length];
      selectMilestone(next);
      next.focus();
    });
  });
}

configureProfessionalView();
