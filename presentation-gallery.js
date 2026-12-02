const seminarSite = 'https://asselmukanova-bilim-gpt-edu-lab.github.io';
const stemDirectory = 'presentations/interactive-materials/materials/stem-seminar';
const slidesPerFile = 8;

export const presentations = [
  {
    id: 'school',
    title: { ru: 'Семинар для школьных педагогов', kk: 'Мектеп педагогтеріне арналған семинар' },
    source: `${seminarSite}/chatgpt-edu-seminar/teachers/`,
    count: 30
  },
  {
    id: 'regions',
    title: { ru: 'ChatGPT Edu для регионов', kk: 'Өңірлерге арналған ChatGPT Edu' },
    source: `${seminarSite}/chatgpt-edu-webinar/`,
    count: 34
  },
  {
    id: 'humanities',
    title: { ru: 'Семинар для учителей гуманитарных направлений', kk: 'Гуманитарлық пән мұғалімдеріне арналған семинар' },
    source: `${seminarSite}/chatgpt-edu-kazakh-lanq-seminar/`,
    originalLanguage: 'kk',
    count: 16
  },
  {
    id: 'assessment',
    title: { ru: 'Оценивание в 5–11 классах', kk: '5–11-сыныптарда бағалау' },
    source: 'presentations/assessment-5-11/secondary-5-11-kk.html#slide-1',
    originalLanguage: 'kk',
    count: 19
  },
  {
    id: 'stem',
    title: { ru: 'STEM/STEAM с ChatGPT Edu', kk: 'ChatGPT Edu көмегімен STEM/STEAM' },
    source: {
      ru: `${stemDirectory}/stem-chatgpt-edu.html?v=20261130-2`,
      kk: `${stemDirectory}/stem-chatgpt-edu-kk.html?v=20261130-2`
    },
    embedded: true,
    count: 26
  },
  {
    id: 'interactive',
    title: { ru: 'ChatGPT Edu — интерактивные материалы', kk: 'ChatGPT Edu — интерактивті материалдар' },
    source: 'presentations/interactive-materials/index.html#slide-1',
    languageQuery: true,
    count: 34
  },
  {
    id: 'functional-literacy',
    title: { ru: 'Функциональная грамотность с ChatGPT Edu', kk: 'ChatGPT Edu көмегімен функционалдық сауаттылық' },
    source: 'presentations/functional-literacy-2026-12-01/index.html',
    embedded: true,
    fragment: (index, lang) => `${index + 1}-${lang}`,
    count: 44
  }
];

const copy = {
  ru: { section: 'Методическая поддержка', previous: 'Предыдущий слайд', next: 'Следующий слайд', slide: 'Слайд', of: 'из', open: 'Открыть презентацию', loading: 'Загружаем слайд…', missing: 'Слайд временно недоступен' },
  kk: { section: 'Әдістемелік қолдау', previous: 'Алдыңғы слайд', next: 'Келесі слайд', slide: 'Слайд', of: '/', open: 'Презентацияны ашу', loading: 'Слайд жүктелуде…', missing: 'Слайд уақытша қолжетімсіз' }
};

const language = () => document.documentElement.lang === 'kk' ? 'kk' : 'ru';

function localText(info, lang) {
  return info?.[lang] || info?.ru || info?.kk || '';
}

const previewFiles = new Map();

async function previewSlide(deck, index, lang) {
  const prefix = `assets/presentations/${deck.id}-${lang}`;
  if (index === 0) return { src: `${prefix}-cover.webp` };
  const path = `${prefix}-${Math.floor(index / slidesPerFile) + 1}.json`;
  if (!previewFiles.has(path)) {
    const request = fetch(path).then(response => {
      if (!response.ok) throw new Error(`Presentation preview returned ${response.status}`);
      return response.json();
    }).catch(error => {
      previewFiles.delete(path);
      throw error;
    });
    previewFiles.set(path, request);
  }
  const slides = await previewFiles.get(path);
  const { image, alt, hash } = slides[index % slidesPerFile];
  if (!image) throw new Error('Presentation slide image is missing');
  return { src: `data:image/webp;base64,${image}`, alt, hash };
}

function create(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function sourceFor(deck, lang) {
  return typeof deck.source === 'string' ? deck.source : localText(deck.source, lang);
}

function embeddedPreview(source, stage, lang) {
  const frame = create('iframe', 'presentation-embedded-slide');
  const width = 1280;
  const minimumHeight = 720;
  let visibleSlide;
  let fixedStage;
  frame.width = width;
  frame.height = minimumHeight;
  frame.loading = 'lazy';
  frame.tabIndex = -1;
  frame.setAttribute('sandbox', 'allow-same-origin');
  frame.setAttribute('aria-hidden', 'true');
  frame.setAttribute('inert', '');
  const loaded = new Promise(resolve => {
    frame.addEventListener('load', () => {
      const previewDocument = frame.contentDocument;
      fixedStage = previewDocument?.querySelector('#viewport > #stage');
      const slides = previewDocument ? [...previewDocument.querySelectorAll(fixedStage ? '#stage > .slide' : 'main > .slide')] : [];
      if (!slides.length) { resolve([]); return; }
      if (fixedStage) {
        previewDocument.documentElement.lang = lang;
        previewDocument.body.classList.toggle('lang-kz', lang === 'kk');
        previewDocument.body.classList.toggle('lang-ru', lang === 'ru');
      }
      const style = previewDocument.createElement('style');
      style.textContent = fixedStage ? `
        html, body { overflow: hidden !important; margin: 0 !important; }
        body > :not(#viewport, svg) { display: none !important; }
        #viewport { inset: 0 !important; display: block !important; }
        #stage { transform: none !important; }
        #stage > .slide { transition: none !important; }
        #stage .active .r { opacity: 1 !important; transform: none !important; transition: none !important; }
      ` : `
        html, body { overflow: hidden !important; margin: 0 !important; }
        body > header, body > footer, #progress { display: none !important; }
        main { box-sizing: border-box; width: 100% !important; max-width: none !important; min-height: 0 !important; padding: 16px 28px !important; }
        main > .slide { min-height: 0 !important; }
      `;
      previewDocument.head.append(style);
      resolve(slides);
    }, { once: true });
  });
  frame.src = source;

  function fit() {
    if (!visibleSlide) return;
    const height = fixedStage ? minimumHeight
      : Math.max(minimumHeight, Math.ceil(visibleSlide.offsetTop + Math.max(visibleSlide.offsetHeight, visibleSlide.scrollHeight) + 16));
    frame.height = height;
    const scale = Math.min(stage.clientWidth / width, stage.clientHeight / height);
    frame.style.setProperty('--preview-scale', scale);
  }
  new ResizeObserver(fit).observe(stage);

  return {
    element: frame,
    async show(index, isCurrent) {
      const slides = await loaded;
      if (!isCurrent()) return;
      if (!slides[index]) throw new Error('Embedded slide is missing');
      slides.forEach((slide, position) => { slide.classList.toggle('active', position === index); });
      visibleSlide = slides[index];
      fit();
      return { hash: `#slide-${index + 1}` };
    }
  };
}

function buildCard(deck, deckIndex) {
  let index = 0;
  let pointer = null;
  let loadedLanguage;
  let activeRequest = 0;
  let shownSlide;
  let stageState = 'loading';
  const card = create('article', 'presentation-entry');
  const frame = create('div', 'presentation-card video-card');
  card.id = `presentation-${deck.id}`;
  const stage = create('div', 'presentation-stage');
  const previews = new Map();
  let media;
  if (!deck.embedded) {
    media = create('img');
    media.loading = 'lazy';
    media.decoding = 'async';
    media.draggable = false;
    stage.append(media);
  }
  const status = create('div', 'presentation-image-status');
  status.setAttribute('role', 'status');
  stage.append(status);

  const controls = create('div', 'presentation-controls');
  const previous = create('button', null, '←');
  const next = create('button', null, '→');
  previous.type = next.type = 'button';
  const counter = create('output', 'presentation-slide-counter');
  counter.setAttribute('aria-live', 'polite');
  const heading = create('h3');
  const titleId = 'presentation-title-' + (deckIndex + 1);
  heading.id = titleId;
  card.setAttribute('aria-labelledby', titleId);
  const open = create('a', 'presentation-open');
  open.target = '_blank';
  open.rel = 'noopener noreferrer';
  controls.append(previous, open, next, counter);
  frame.append(stage, controls);
  card.append(frame, heading);
  stage.tabIndex = 0;
  stage.setAttribute('role', 'group');

  function updateLabels() {
    const lang = language();
    const labels = copy[lang];
    const slideLabel = labels.slide + ' ' + (index + 1) + ' ' + labels.of + ' ' + deck.count;
    heading.textContent = localText(deck.title, lang);
    stage.setAttribute('aria-label', heading.textContent + '. ' + slideLabel);
    if (deck.embedded) media.title = heading.textContent + '. ' + slideLabel;
    else media.alt = shownSlide?.alt || heading.textContent + '. ' + slideLabel;
    media.lang = deck.originalLanguage || lang;
    previous.setAttribute('aria-label', labels.previous);
    next.setAttribute('aria-label', labels.next);
    counter.textContent = slideLabel;
    status.textContent = stageState === 'loading' ? labels.loading : labels.missing;
    status.hidden = stageState === 'ready';
    media.classList.toggle('presentation-media-pending', stageState !== 'ready');
    open.textContent = labels.open;
    open.setAttribute('aria-label', labels.open + ' «' + heading.textContent + '»');
    const destination = new URL(sourceFor(deck, lang), document.baseURI);
    if (deck.languageQuery) destination.searchParams.set('lang', lang);
    if (deck.embedded) destination.hash = deck.fragment?.(index, lang) || `slide-${index + 1}`;
    else if (shownSlide?.hash) destination.hash = shownSlide.hash;
    open.href = destination.href;
  }

  async function showSlide(newIndex) {
    index = newIndex;
    loadedLanguage = deck.originalLanguage || language();
    const request = ++activeRequest;
    let embedded;
    if (deck.embedded) {
      embedded = previews.get(loadedLanguage);
      if (!embedded) {
        embedded = embeddedPreview(sourceFor(deck, loadedLanguage), stage, loadedLanguage);
        previews.set(loadedLanguage, embedded);
        stage.prepend(embedded.element);
      }
      if (media) media.hidden = true;
      media = embedded.element;
      media.hidden = false;
    }
    shownSlide = null;
    stageState = 'loading';
    updateLabels();
    previous.setAttribute('aria-disabled', String(index === 0));
    next.setAttribute('aria-disabled', String(index === deck.count - 1));
    const isCurrent = () => request === activeRequest;
    try {
      const slide = embedded ? await embedded.show(index, isCurrent) : await previewSlide(deck, index, loadedLanguage);
      if (!isCurrent()) return;
      if (!embedded) {
        const decoded = new Image();
        decoded.src = slide.src;
        await decoded.decode();
        if (!isCurrent()) return;
        media.src = slide.src;
      }
      shownSlide = slide;
      stageState = 'ready';
    } catch {
      if (!isCurrent()) return;
      stageState = 'missing';
    }
    updateLabels();
  }

  function updateLanguage() {
    if ((deck.originalLanguage || language()) !== loadedLanguage) showSlide(index);
    else updateLabels();
  }

  function move(direction) {
    const nextIndex = index + direction;
    if (nextIndex >= 0 && nextIndex < deck.count) showSlide(nextIndex);
  }

  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  card.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  });
  stage.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointercancel', () => { pointer = null; });
  stage.addEventListener('pointerup', event => {
    if (pointer?.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer = null;
    if (Math.abs(dx) > 36 && Math.abs(dx) > 1.5 * Math.abs(dy)) move(dx < 0 ? 1 : -1);
  });

  showSlide(0);
  return { card, updateLanguage };
}

export function renderPresentations(decks) {
  const shelf = document.getElementById('presentation-shelf');
  const empty = document.getElementById('presentation-empty');
  const cards = decks.map(buildCard);
  shelf.replaceChildren(...cards.map(item => item.card));
  shelf.hidden = cards.length === 0;
  empty.hidden = cards.length > 0;
  return () => cards.forEach(item => item.updateLanguage());
}

const updateCards = renderPresentations(presentations);
function updateLanguage() {
  document.title = copy[language()].section + ' — Bilim AI';
  updateCards();
}
new MutationObserver(updateLanguage).observe(document.documentElement, { attributeFilter: ['lang'] });
updateLanguage();
