// Split headings into letters for the staggered blur-in (screen readers get the original text).
document.querySelectorAll('[data-split]').forEach((el) => {
  let i = 0;
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) return frag.append(' ');
          const w = document.createElement('span');
          w.className = 'w';
          w.setAttribute('aria-hidden', 'true');
          [...part].forEach((ch) => {
            const c = document.createElement('span');
            c.className = 'c';
            c.style.setProperty('--i', i++);
            c.textContent = ch;
            w.append(c);
          });
          frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && !n.matches('svg, .rule')) walk(n);
    });
  };
  const text = el.textContent.replace(/\s+/g, ' ').trim();
  walk(el);
  const sr = document.createElement('span');
  sr.className = 'sr-only';
  sr.textContent = text;
  el.append(sr);
});

// Reveal on enter.
// Photos reveal only once loaded, otherwise the wipe plays over an empty box and the image pops in after.
// Chrome never lazy-loads a fully clipped image, so start loading it shortly before it scrolls in.
const preload = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) { preload.unobserve(e.target); e.target.querySelector('img').loading = 'eager'; } });
}, { rootMargin: '0px 0px 900px 0px' });
document.querySelectorAll('.clip, .circle').forEach((el) => el.querySelector('img') && preload.observe(el));
const reveal = (el) => {
  const img = el.matches('.clip, .circle') && el.querySelector('img');
  if (!img) return el.classList.add('is-in');
  img.loading = 'eager';
  img.decode().catch(() => {}).then(() => el.classList.add('is-in'));
};
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); reveal(e.target); } });
}, { rootMargin: '0px 0px -6% 0px' });
document.querySelectorAll('[data-split], [data-reveal], .clip, .circle, .rule, .oval, .tstep, [data-in]').forEach((el) => io.observe(el));

// Background and text colours blend between sections as you scroll (oevra-style), never snap.
const THEMES = {
  dark: { bg: [47, 69, 65], fg: [241, 232, 220], 'blob-a': [85, 116, 104], 'blob-b': [169, 187, 169], 'blob-c': [37, 56, 52] },
  light: { bg: [241, 232, 220], fg: [34, 49, 46], 'blob-a': [205, 216, 201], 'blob-b': [246, 239, 228], 'blob-c': [184, 198, 180] },
};
// halfway colour: the brand sage, so the blend never passes through a muddy grey
const MID = { bg: [143, 165, 150], 'blob-a': [112, 140, 126], 'blob-b': [200, 211, 194], 'blob-c': [98, 124, 112] };
const sections = [...document.querySelectorAll('main > [data-theme]')];
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const paint = () => {
  if (!sections.length) return;
  const vh = innerHeight;
  let name = sections[0].dataset.theme;
  let cur = THEMES[name];
  for (let i = 1; i < sections.length; i++) {
    // 0 when the next section's top is at 85% of the screen, 1 when it reaches 15%
    const p = clamp01((vh * 0.85 - sections[i].getBoundingClientRect().top) / (vh * 0.7));
    if (!p) break;
    const from = THEMES[sections[i - 1].dataset.theme];
    const to = THEMES[sections[i].dataset.theme];
    if (from === to) continue;
    cur = { fg: p < 0.5 ? from.fg : to.fg }; // text switches once at the midpoint; CSS fades it
    for (const k in MID) cur[k] = p < 0.5 ? mix(from[k], MID[k], ease(p * 2)) : mix(MID[k], to[k], ease(p * 2 - 1));
    if (p >= 0.5) name = sections[i].dataset.theme;
  }
  for (const k in cur) document.body.style.setProperty(`--${k}`, `rgb(${cur[k]})`);
  document.body.dataset.theme = name;
};
let painting = false;
const schedule = () => { if (!painting) { painting = true; requestAnimationFrame(() => { painting = false; paint(); }); } };
addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', schedule);
paint();

// Inertial smooth scrolling like oevra (desktop wheel only; touch stays native, off for reduced motion).
if (window.Lenis && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const lenis = new Lenis({ lerp: 0.085 });
  const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
  document.querySelectorAll('a[href^="#"]:not(.skip)').forEach((a) => a.addEventListener('click', (e) => {
    const target = document.querySelector(a.getAttribute('href'));
    if (target) { e.preventDefault(); lenis.scrollTo(target, { offset: -40 }); }
  }));
}

// Header hides on scroll down, returns on scroll up.
const header = document.querySelector('.site-header');
let lastY = scrollY;
addEventListener('scroll', () => {
  const y = scrollY;
  header.classList.toggle('is-scrolled', y > 40);
  header.classList.toggle('is-hidden', y > lastY && y > 300 && !document.body.classList.contains('menu-open'));
  lastY = y;
}, { passive: true });

// Mobile menu.
const btn = document.querySelector('.menu-btn');
const nav = document.querySelector('.nav');
const setMenu = (open) => {
  btn.setAttribute('aria-expanded', open);
  btn.textContent = open ? 'Fechar' : 'Menu';
  nav.classList.toggle('is-open', open);
  document.body.classList.toggle('menu-open', open);
};
btn?.addEventListener('click', () => setMenu(btn.getAttribute('aria-expanded') !== 'true'));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); btn.focus(); } });
nav?.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));

// Contact form: no backend yet, so it opens the visitor's email app with the message filled in.
// shortcut: relies on a mail client being set up, replace with a form service (e.g. Formspree) or booking tool when chosen.
const form = document.querySelector('#contact-form');
form?.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!form.reportValidity()) return;
  const d = new FormData(form);
  const body = `Nome: ${d.get('nome')}\nEmail: ${d.get('email')}\nTelefone: ${d.get('telefone') || '-'}\n\n${d.get('mensagem')}`;
  location.href = `mailto:pedropereiracoelho@ppcnutrition.com?subject=${encodeURIComponent('Marcação de consulta')}&body=${encodeURIComponent(body)}`;
  form.querySelector('.form-note').textContent = 'A abrir o seu email com a mensagem preenchida…';
});

document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
