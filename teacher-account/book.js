const scene = document.getElementById('account-book');
const motion = document.getElementById('book-motion');
const leaf = scene.querySelector('.book-turn');
const pages = Object.fromEntries(Array.from(scene.querySelectorAll('[data-page]'), page => [page.dataset.page, page]));
const spreads = [
  ['lesson', 'practice'],
  ['notes', 'chart'],
  ['practice', 'lesson'],
  ['chart', 'notes']
];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let spread = 0;
let playing = false;
let pageTurn;
let nextTurn;

function queueTurn() {
  nextTurn = setTimeout(turnPage, 4300);
}

function turnPage() {
  const next = (spread + 1) % spreads.length;
  const [left, right] = spreads[next];
  pages.front.dataset.art = spreads[spread][1];
  pages.back.dataset.art = left;
  pages.right.dataset.art = right;
  leaf.hidden = false;

  pageTurn = leaf.animate([
    { transform: 'translateZ(5px) rotateY(0deg)' },
    { transform: 'translateZ(13px) rotateY(-96deg)', offset: .55 },
    { transform: 'translateZ(5px) rotateY(-180deg)' }
  ], { duration: 2200, easing: 'cubic-bezier(.45, .05, .45, 1)', fill: 'forwards' });

  pageTurn.onfinish = () => {
    pages.left.dataset.art = left;
    leaf.hidden = true;
    pageTurn.cancel();
    pageTurn = undefined;
    spread = next;
    if (playing) queueTurn();
  };
}

function setPlaying(next) {
  playing = next;
  scene.dataset.playing = String(playing);
  motion.setAttribute('aria-pressed', String(playing));
  clearTimeout(nextTurn);
  if (pageTurn) {
    if (playing) pageTurn.play();
    else pageTurn.pause();
  } else if (playing) {
    queueTurn();
  }
}

if (typeof leaf.animate === 'function') {
  motion.hidden = false;
  setPlaying(!reducedMotion.matches);
  motion.addEventListener('click', () => setPlaying(!playing));
  reducedMotion.addEventListener('change', event => setPlaying(!event.matches));
}
