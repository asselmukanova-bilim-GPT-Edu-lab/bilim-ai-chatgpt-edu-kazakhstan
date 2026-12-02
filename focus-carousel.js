function createFocusCarousel(carousel, onChange) {
  const viewport = carousel.querySelector('.focus-viewport');
  const slides = [...viewport.querySelectorAll('.focus-slide')];
  const previous = carousel.querySelector('.focus-previous');
  const next = carousel.querySelector('.focus-next');
  const playback = carousel.querySelector('.focus-playback');
  const status = carousel.querySelector('.focus-status');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const restTime = 3500;
  const travelTime = 1200;
  let active = 0;
  let timer;
  let settleAt = 0;
  let copy;
  let hover = false;
  let focus = false;
  let inView = false;
  let paused = motion.matches;
  let drag;

  function schedule() {
    clearTimeout(timer);
    if (paused || hover || focus || drag || !inView || document.hidden) return;
    timer = setTimeout(() => move(1), restTime + Math.max(0, settleAt - performance.now()));
  }

  function updatePlayback() {
    carousel.classList.toggle('is-paused', paused);
    if (copy) playback.setAttribute('aria-label', paused ? copy.play : copy.pause);
    schedule();
  }

  function move(direction, manual = false) {
    active = (active + direction + slides.length) % slides.length;
    settleAt = performance.now() + (motion.matches ? 0 : travelTime);
    slides.forEach((slide, index) => {
      const relative = (index - active + slides.length) % slides.length;
      const offset = relative > slides.length / 2 ? relative - slides.length : relative;
      const before = Number(slide.style.getPropertyValue('--slot'));
      slide.classList.toggle('is-wrapping', Math.abs(offset - before) > 1);
      slide.style.setProperty('--slot', offset);
      slide.classList.toggle('active', offset === 0);
      slide.classList.toggle('is-adjacent', Math.abs(offset) === 1);
      slide.setAttribute('aria-hidden', String(offset !== 0));
    });
    onChange(active);
    if (manual && copy) status.textContent = copy.scenes[active].alt;
    schedule();
  }

  previous.addEventListener('click', () => move(-1, true));
  next.addEventListener('click', () => move(1, true));
  playback.addEventListener('click', () => {
    paused = !paused;
    updatePlayback();
  });
  carousel.addEventListener('keydown', event => {
    const direction = {ArrowLeft: -1, ArrowRight: 1}[event.key];
    if (!direction) return;
    event.preventDefault();
    move(direction, true);
  });
  carousel.addEventListener('focusin', event => {
    focus = event.target.matches(':focus-visible');
    schedule();
  });
  carousel.addEventListener('focusout', event => {
    if (carousel.contains(event.relatedTarget)) return;
    focus = false;
    schedule();
  });

  function setHover(activeSlideHovered) {
    if (hover === activeSlideHovered) return;
    hover = activeSlideHovered;
    schedule();
  }
  viewport.addEventListener('pointerover', event => {
    if (event.pointerType === 'mouse' && !drag) setHover(Boolean(event.target.closest('.focus-slide.active')));
  });
  viewport.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && !drag) setHover(false);
  });

  viewport.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, limit: viewport.clientWidth / 3, horizontal: false};
    schedule();
  });
  viewport.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const horizontal = event.clientX - drag.x;
    const vertical = event.clientY - drag.y;
    if (!drag.horizontal) {
      if (Math.abs(horizontal) < 8 || Math.abs(horizontal) < Math.abs(vertical)) return;
      drag.horizontal = true;
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('is-dragging');
    }
    viewport.style.setProperty('--drag-x', `${Math.max(-drag.limit, Math.min(drag.limit, horizontal))}px`);
  });
  function finishDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const distance = event.clientX - drag.x;
    const swipe = event.type === 'pointerup' && drag.horizontal && Math.abs(distance) >= 40;
    drag = undefined;
    viewport.classList.remove('is-dragging');
    if (viewport.style.getPropertyValue('--drag-x')) {
      // Commit the dragged position before animating towards the next slot.
      slides[active].getBoundingClientRect();
      viewport.style.removeProperty('--drag-x');
    }
    setHover(event.pointerType === 'mouse' && Boolean(document.elementFromPoint(event.clientX, event.clientY)?.closest('.focus-slide.active')));
    if (swipe) move(distance < 0 ? 1 : -1, true);
    else schedule();
  }
  window.addEventListener('pointerup', finishDrag);
  window.addEventListener('pointercancel', finishDrag);
  viewport.addEventListener('lostpointercapture', finishDrag);

  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    schedule();
  }).observe(viewport);
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', event => {
    paused = event.matches;
    updatePlayback();
  });
  updatePlayback();

  return {
    setCopy(labels, scenes) {
      copy = {...labels, scenes};
      carousel.setAttribute('aria-label', labels.group);
      previous.setAttribute('aria-label', labels.previous);
      next.setAttribute('aria-label', labels.next);
      playback.setAttribute('aria-label', paused ? labels.play : labels.pause);
      slides.forEach((slide, index) => { slide.querySelector('img').alt = scenes[index].alt; });
    }
  };
}
