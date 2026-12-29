// Scale the 1512px Figma layout to fit the window, so it looks the same at any size
const phone = matchMedia('(max-width: 860px) and (pointer: coarse)');
const fit = () => {
  document.body.style.zoom = phone.matches ? 1 : document.documentElement.clientWidth / 1512;
};
fit();
addEventListener('resize', fit);
addEventListener('load', fit);

// Blur the page out, then go to the next one (the new page blurs in from styles.css)
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let leaving = false;
addEventListener('click', e => {
  const link = e.target.closest('a[href]');
  if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (link.target || link.origin !== location.origin || link.getAttribute('href').startsWith('#')) return;
  if (reducedMotion.matches) return;
  e.preventDefault();
  if (leaving) return;
  leaving = true;
  document.body.classList.add('leaving');
  setTimeout(() => { location.href = link.href; }, 120);
});

// Coming back with the browser's back/forward buttons: clear the blur and play it in again
addEventListener('pageshow', e => {
  if (!e.persisted) return;
  leaving = false;
  document.body.classList.add('leaving');
  document.body.offsetWidth;
  document.body.classList.remove('leaving');
});

// "Case Study" label that follows just above the cursor on the homepage project cards
const label = document.createElement('div');
label.className = 'cursor-label';
label.textContent = 'CASE STUDY';
label.setAttribute('aria-hidden', 'true');
document.documentElement.append(label); // outside <body>, so page scaling doesn't shift it
const moveLabel = e => {
  const overCard = e.pointerType === 'mouse' && e.target.closest?.('.card');
  label.classList.toggle('visible', Boolean(overCard));
  if (overCard) label.style.translate = `calc(${e.clientX}px - 50%) calc(${e.clientY}px - 100% - 12px)`;
};
addEventListener('pointermove', moveLabel);
addEventListener('pointerover', moveLabel);
document.documentElement.addEventListener('pointerleave', () => label.classList.remove('visible'));
