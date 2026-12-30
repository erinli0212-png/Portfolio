// Press the stack: the front photo slides out to the side, tucks in at the back, and the next one shows
const pile = document.querySelector('.pile');
const caption = document.querySelector('.caption');
const order = [...pile.querySelectorAll('.shot')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let lowest = 0;
let side = 1;

const showCaption = () => {
  caption.textContent = order[0].dataset.caption;
  if (!calm.matches) caption.animate({ opacity: [0, 1] }, { duration: 250, easing: 'ease-out' });
};

order.forEach((shot, i) => { shot.style.zIndex = order.length - i; });
showCaption();

pile.addEventListener('click', () => {
  const shot = order.shift();
  order.push(shot);
  showCaption();
  shot.getAnimations().forEach(a => a.finish());
  const toBack = () => { shot.style.zIndex = --lowest; };
  if (calm.matches) return toBack();

  // Far enough to clear the rest of the stack before it goes behind
  const away = `${side * (shot.offsetWidth / 2 + pile.offsetWidth / 2 + 20)}px 0`;
  side = -side;
  const out = shot.animate({ translate: ['0 0', away] }, { duration: 260, easing: 'ease-in' });
  out.onfinish = () => {
    toBack();
    shot.animate({ translate: [away, '0 0'] }, { duration: 340, easing: 'ease-out' });
  };
});
