(() => {
'use strict';

/* ======================= RÉGLAGES ======================= */
const CLICS_POUR_OUVRIR = 42;
const PHRASES = {
  7:  'Allez, encore !',
  14: "Faudra bien finir par l'ouvrir…",
  21: "Vas-y, on n'a que ça à faire nous 🙄",
  28: 'Il est costaud ce papier cadeau hein',
  35: 'Plus que quelques coups… normalement',
};
const SECOUSSES_NECESSAIRES = 8;
const PHOTOS_GRECE  = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `img/grece/${n}.webp`);
const PHOTOS_GRASSE = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `img/grasse/${n}.webp`);
// Place de chaque photo : centre (en % de l'écran), inclinaison (en degrés), ordre d'arrivée (la dernière est par-dessus)
const PLACES = [[12.4, 25.4, -3.4, 4], [37.3, 24.0, 2.0, 2],  [62.6, 26.0, -1.8, 7], [87.7, 24.6, 3.1, 3],
                [12.8, 75.0, 2.6, 6],  [37.8, 76.2, -2.3, 1], [62.2, 74.4, 2.4, 5],  [87.4, 75.8, -3.0, 8]];
/* ======================================================== */

// Images 3D du cadeau : de fermé (0) à grand ouvert (30) ; au 42e appui on est à l'image 24.
// Zone utile et repères (centre, sol, fente du couvercle), en fraction de la taille d'une image.
const BOITE = { images: 31, plein: 24, x: .15417, y: .01979, w: .69271, h: .90833, cx: .5099, sol: .9229, fente: .46,
                refletX: .18542, refletY: .68125, refletW: .63229, refletH: .55312 };
const TAILLE_BOITE = .95;         // taille d'une image du cadeau, en hauteurs d'écran
const SOL = .875;                 // hauteur du sol, en hauteurs d'écran

const $ = s => document.querySelector(s);
const hasard = (a, b) => a + Math.random() * (b - a);
const choix = t => t[Math.floor(Math.random() * t.length)];
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const doux = x => { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };
const plusTard = (ms, f) => setTimeout(f, ms);
const classe = (el, nom, oui) => el.classList.toggle(nom, oui);

const racine = document.documentElement, app = $('#app'), scene = $('#scene'), monde = $('#monde'), eclairEl = $('#eclair');
const accueil = $('#accueil'), accueilTexte = accueil.querySelector('p'), accueilNote = accueil.querySelector('small'), jauge = $('#jauge b');
const invite = $('#invite'), photosEl = $('#photos'), titre = $('#titre'), bloc = $('#bloc'), sejour = $('#sejour'), lieu = $('#lieu'), prep = $('#prep'), mot = $('#mot');
const placeBouton = $('#place-bouton'), bouton = $('#dates'), conseil = $('#conseil'), conseilNote = conseil.querySelector('small');

let etat = 'accueil';             // accueil → cadeau → ouverture → voyage → secoue → transforme → fin
function passe(e) { etat = e; document.body.dataset.etat = e; }
passe('accueil');

/* =====================================================================
   CADRAGE : la scène a toujours la taille exacte de l'écran, à l'horizontale
   ===================================================================== */
const vue = { L: 844, H: 390, u: 1, rot: 0, vl: 844, vh: 390 };   // u : échelle des vitesses et des tailles
const loupe = { z: 1, x: 0, y: 0 };
let commence = false, tourForce = false, dernierSens = 90, aRedimensionner = true;

function sensEcran() {
  const a = typeof window.orientation === 'number' ? window.orientation : (window.screen.orientation ? window.screen.orientation.angle : 0);
  return a === 270 ? -90 : a;
}
function mesure() {
  const vl = app.clientWidth, vh = app.clientHeight;
  if (!vl || !vh) return;
  const portrait = vh > vl, sens = sensEcran();
  if (!portrait && Math.abs(sens) === 90) dernierSens = sens;
  if (!portrait && !commence) tourForce = false;
  // Téléphone verrouillé en portrait, ou écran qui pivote pendant qu'on le secoue : c'est la scène qui tourne
  const tourner = portrait && (commence || tourForce);
  if (racine.classList.contains('portrait') && !portrait && !commence) window.scrollTo(0, 0);
  classe(racine, 'portrait', portrait && !tourner);
  const L = tourner ? vh : vl, H = tourner ? vl : vh, rot = tourner ? dernierSens : 0;
  Object.assign(vue, { L, H, vl, vh, rot, u: H / 390 });
  scene.style.width = L + 'px'; scene.style.height = H + 'px';
  scene.style.transform = rot === 90 ? `translate(${vl}px,0) rotate(90deg)` : rot === -90 ? `translate(0,${vh}px) rotate(-90deg)` : '';
  const cs = getComputedStyle($('#sur')), marge = k => parseFloat(cs['padding' + k]) || 0;
  const cotes = rot ? [marge('Top'), marge('Bottom')] : [marge('Left'), marge('Right')];
  const haut = rot === 90 ? marge('Right') : rot === -90 ? marge('Left') : marge('Top');
  racine.style.setProperty('--h', H / 100 + 'px'); racine.style.setProperty('--w', L / 100 + 'px');
  racine.style.setProperty('--bord', Math.max(...cotes) + 'px'); racine.style.setProperty('--haut', haut + 'px');
  if (!commence && tourForce) { accueilTexte.textContent = "Touche l'écran pour commencer"; accueilNote.textContent = ''; classe(accueil, 'sansfleche', true); }
  aRedimensionner = true;
}
// Un point de l'écran (doigt) → un point de la scène
function versScene(cx, cy) {
  const x = (cx - loupe.x) * loupe.z, y = (cy - loupe.y) * loupe.z;
  return vue.rot === 90 ? { x: y, y: vue.vl - x } : vue.rot === -90 ? { x: vue.vh - y, y: x } : { x, y };
}
function centreDe(el) { const r = el.getBoundingClientRect(); return versScene(r.left + r.width / 2, r.top + r.height / 2); }

// Si Safari zoome quand même, on applique le zoom inverse : l'image affichée ne bouge pas
function annuleZoom() {
  const v = window.visualViewport;
  if (!v) return;
  const zoome = Math.abs(v.scale - 1) > .01;
  loupe.z = zoome ? v.scale : 1; loupe.x = zoome ? v.offsetLeft : 0; loupe.y = zoome ? v.offsetTop : 0;
  app.style.transform = zoome ? `translate(${loupe.x}px,${loupe.y}px) scale(${1 / loupe.z})` : '';
}
const remesure = () => [0, 150, 450, 1000].forEach(ms => plusTard(ms, () => { annuleZoom(); mesure(); }));
window.addEventListener('resize', mesure);
window.addEventListener('orientationchange', remesure);
if (window.visualViewport) ['resize', 'scroll'].forEach(n => window.visualViewport.addEventListener(n, annuleZoom));

/* ---------- Verrou : ni zoom, ni glissement, une fois le cadeau affiché ---------- */
const bloqueEvt = e => { if (e.cancelable) e.preventDefault(); };
['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'contextmenu'].forEach(n => document.addEventListener(n, bloqueEvt, { passive: false }));
document.addEventListener('touchmove', e => { if (commence || e.touches.length > 1) bloqueEvt(e); }, { passive: false });
document.addEventListener('touchend', e => { if (commence && !(e.target.closest && e.target.closest('button'))) bloqueEvt(e); }, { passive: false });

/* =====================================================================
   SONS (synthétisés, aucun fichier)
   ===================================================================== */
const son = (() => {
  let ac = null, sortie, salle, grain, geste = -1e9, dernierTic = 0;
  function cree() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}   // iPhone en mode silencieux
    ac = new AC();
    const limite = ac.createDynamicsCompressor();
    limite.threshold.value = -14; limite.ratio.value = 7; limite.attack.value = .003; limite.release.value = .2;
    sortie = ac.createGain(); sortie.gain.value = .9; sortie.connect(limite); limite.connect(ac.destination);
    grain = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const g = grain.getChannelData(0); for (let i = 0; i < g.length; i++) g[i] = Math.random() * 2 - 1;
    const n = Math.floor(ac.sampleRate * 2), ir = ac.createBuffer(2, n, ac.sampleRate);           // écho de grande salle
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.4); }
    const echo = ac.createConvolver(); echo.buffer = ir; salle = ac.createGain(); salle.gain.value = .55; salle.connect(echo); echo.connect(sortie);
  }
  function reveille() {           // à appeler pendant un geste : iOS bloque le son sinon
    geste = performance.now();
    try { if (!ac) cree(); if (ac && ac.state !== 'running') { const r = ac.resume(); if (r && r.catch) r.catch(() => {}); } } catch (e) {}
  }
  const pret = () => ac && (ac.state === 'running' || performance.now() - geste < 400);
  function enveloppe(t, vol, duree, attaque, echo) {
    const g = ac.createGain();
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attaque); g.gain.exponentialRampToValueAtTime(.0001, t + duree);
    g.connect(sortie);
    if (echo) { const e = ac.createGain(); e.gain.value = echo; g.connect(e); e.connect(salle); }
    return g;
  }
  function note({ type = 'sine', f = 440, f1 = f, d = .2, v = .3, dans = 0, att = .006, echo = 0 }) {
    if (!pret()) return;
    const t = ac.currentTime + dans, o = ac.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f1 !== f) o.frequency.exponentialRampToValueAtTime(f1, t + d);
    o.connect(enveloppe(t, v, d, att, echo)); o.start(t); o.stop(t + d + .05);
  }
  function souffle({ type = 'lowpass', f = 1000, f1 = f, q = 1, d = .2, v = .3, dans = 0, att = .006, echo = 0 }) {
    if (!pret()) return;
    const t = ac.currentTime + dans, s = ac.createBufferSource(), b = ac.createBiquadFilter();
    s.buffer = grain; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f1 !== f) b.frequency.exponentialRampToValueAtTime(f1, t + d);
    s.connect(b); b.connect(enveloppe(t, v, d, att, echo)); s.start(t, Math.random() * .8); s.stop(t + d + .05);
  }
  const cloche = (f, v = .16, d = 1.1, dans = 0) => { note({ f, d, v, dans, echo: .7 }); note({ f: f * 2.76, d: d * .45, v: v * .32, dans, echo: .5 }); };
  return {
    reveille,
    coup(p) { note({ type: 'triangle', f: 210 + p * 70, f1: 75, d: .13, v: .5 }); note({ f: 105, f1: 48, d: .17, v: .5 });
              souffle({ type: 'bandpass', f: 950, d: .06, v: .22, q: .8 }); souffle({ type: 'highpass', f: 3000, d: .05, v: .13 });
              if (p > .1) note({ f: 440 * Math.pow(2, p * 1.5), d: .4, v: .03 + .05 * p, echo: .6 }); },
    phrase() { note({ f: 1319, d: .5, v: .06, echo: .7 }); note({ f: 1976, d: .6, v: .05, dans: .09, echo: .7 }); },
    apparition() { souffle({ type: 'bandpass', f: 300, f1: 1500, d: 1.1, v: .08, att: .5, q: .7, echo: .6 }); note({ f: 220, f1: 330, d: 1.2, v: .07, att: .5, echo: .6 }); },
    charge() { souffle({ f: 150, f1: 2200, d: 1.1, v: .45, att: .8 }); note({ type: 'sawtooth', f: 42, f1: 130, d: 1.1, v: .13, att: .7 }); note({ f: 180, f1: 1450, d: 1.1, v: .10, att: .9, echo: .5 }); },
    explosion() { note({ f: 125, f1: 28, d: 1.5, v: .95 }); note({ type: 'triangle', f: 260, f1: 50, d: .5, v: .5 }); souffle({ f: 5200, f1: 90, d: 1.7, v: .85, echo: .5 }); souffle({ type: 'highpass', f: 4500, d: .35, v: .28 });
                  for (let i = 0; i < 16; i++) note({ f: hasard(1900, 5200), d: .5, v: .028, dans: hasard(.12, 1.3), echo: .9 }); },
    envol() { for (let i = 0; i < 5; i++) souffle({ type: 'bandpass', f: 500, f1: 2600, d: .3, v: .10, dans: i * .11, q: 1.1, echo: .3 }); },
    bouton() { note({ type: 'square', f: 540, f1: 390, d: .06, v: .06 }); note({ f: 980, f1: 640, d: .07, v: .10, dans: .03 }); note({ f: 180, f1: 90, d: .09, v: .3 }); },
    decroche() { souffle({ type: 'bandpass', f: 2400, f1: 700, d: .2, v: .12, q: .9 }); note({ type: 'triangle', f: 520, f1: 260, d: .08, v: .1 }); },
    impact() { note({ f: 135, f1: 42, d: .3, v: .75 }); note({ type: 'triangle', f: 240, f1: 90, d: .13, v: .35 }); souffle({ f: 900, f1: 130, d: .26, v: .45 }); },
    secousse(k) { souffle({ type: 'bandpass', f: hasard(1700, 2600) * (1 + k * .5), d: .07, v: .22, q: 2 }); note({ type: 'triangle', f: 230 + 260 * k, d: .09, v: .13, echo: .3 }); },
    attrape() { note({ type: 'triangle', f: 300, f1: 460, d: .08, v: .12 }); },
    magie() { souffle({ type: 'bandpass', f: 260, f1: 3800, d: 1.7, v: .32, att: .9, q: 1.4, echo: .5 }); },
    tic() { const t = performance.now(); if (t - dernierTic < 55) return; dernierTic = t; souffle({ type: 'bandpass', f: hasard(2600, 3600), d: .028, v: .13, q: 3 }); },
    fige(i) { cloche([784, 988, 1175, 1568][i], .17, 1.1); },
    bouquet() { souffle({ type: 'highpass', f: 1500, d: .14, v: .55, echo: .4 }); note({ f: 120, f1: 36, d: .8, v: .7 }); [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => cloche(f, .13, 1.7, i * .055)); },
    pop() { souffle({ type: 'highpass', f: 1600, d: .11, v: .42, echo: .25 }); note({ f: 860, f1: 190, d: .12, v: .25 }); },
  };
})();
['pointerdown', 'touchend', 'click'].forEach(n => window.addEventListener(n, son.reveille, { capture: true, passive: true }));

/* =====================================================================
   EFFETS (canvas) : confettis 3D, pétales, étincelles, halos
   ===================================================================== */
const PLANCHES = {
  confettis: { img: null, cols: 32, n: 32, t: 64 },
  couvercle: { img: null, cols: 6, n: 24, t: 316, ech: .687 },      // ech : taille par rapport à une image du cadeau
  panneau:   { img: null, cols: 5, n: 20, t: 266, ech: .586 },
};
// Lignes de la planche de confettis
const METAL = [0, 0, 0, 1, 1, 2, 2, 3, 4], FETE = [0, 0, 1, 1, 3, 3, 4], SERPENTINS = [5, 5, 6], LAMBEAUX = [7, 8], PETALES = [9, 9, 10, 10, 11, 12];

function disque(taille, etapes) {
  const cv = document.createElement('canvas'), m = taille / 2; cv.width = cv.height = taille;
  const c = cv.getContext('2d'), g = c.createRadialGradient(m, m, 0, m, m, m);
  etapes.forEach(([o, coul]) => g.addColorStop(o, coul)); c.fillStyle = g; c.fillRect(0, 0, taille, taille); return cv;
}
const HALO   = disque(256, [[0, 'rgba(255,226,150,1)'], [.16, 'rgba(255,206,112,.64)'], [.42, 'rgba(255,158,58,.21)'], [.72, 'rgba(255,130,36,.05)'], [1, 'rgba(255,120,30,0)']]);
const COEUR  = disque(128, [[0, 'rgba(255,254,244,1)'], [.28, 'rgba(255,238,176,.76)'], [.6, 'rgba(255,206,104,.2)'], [1, 'rgba(255,190,80,0)']]);
const FUMEE  = disque(128, [[0, 'rgba(226,186,120,.55)'], [.5, 'rgba(190,140,80,.2)'], [1, 'rgba(160,110,60,0)']]);
const POUDRE = disque(64,  [[0, 'rgba(236,226,208,.75)'], [.5, 'rgba(205,190,166,.3)'], [1, 'rgba(190,175,150,0)']]);
const ANNEAU = disque(512, [[0, 'rgba(255,210,120,0)'], [.78, 'rgba(255,210,120,0)'], [.89, 'rgba(255,238,196,.95)'], [.95, 'rgba(255,196,100,.3)'], [1, 'rgba(255,190,90,0)']]);
const RAYONS = (() => {            // faisceaux aux bords fondus : chaque rayon est une pile de triangles de plus en plus fins
  const T = 1024, m = T / 2, cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = cv.height = T; c.translate(m, m);
  const g = c.createRadialGradient(0, 0, 12, 0, 0, m - 2); g.addColorStop(0, 'rgba(255,224,146,.115)'); g.addColorStop(.4, 'rgba(255,192,98,.046)'); g.addColorStop(1, 'rgba(255,170,70,0)'); c.fillStyle = g;
  for (let i = 0; i < 16; i++) {
    const a = (i + hasard(-.32, .32)) / 16 * 6.283, l = hasard(.05, .15), n = 9;
    for (let k = 1; k <= n; k++) { const d = l * k / n; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a - d) * T, Math.sin(a - d) * T); c.lineTo(Math.cos(a + d) * T, Math.sin(a + d) * T); c.fill(); }
  }
  return cv;
})();

class Effets {
  constructor(sel, max) { this.cv = $(sel); this.c = this.cv.getContext('2d'); this.max = max; this.p = []; this.d = 1; this.sale = true; }
  ajuste(densiteMax) {
    this.d = Math.min(densiteMax, window.devicePixelRatio || 1);
    const l = Math.round(vue.L * this.d), h = Math.round(vue.H * this.d);
    if (this.cv.width !== l || this.cv.height !== h) { this.cv.width = l; this.cv.height = h; }
    this.c.imageSmoothingQuality = 'high';
  }
  repere() { this.c.setTransform(this.d, 0, 0, this.d, 0, 0); }
  efface() { if (this.sale) { this.c.setTransform(1, 0, 0, 1, 0, 0); this.c.clearRect(0, 0, this.cv.width, this.cv.height); this.sale = false; } this.repere(); }
  ajoute(q) { if (this.p.length < this.max) this.p.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, fr: 0, a: 0, va: 0, f: 0, vf: 0, age: 0, vie: 1, al: 1, fin: .3, s: 10 }, q)); }
  avance(dt) {
    const p = this.p; let n = 0;
    for (const q of p) {
      q.age += dt;
      if (q.age < 0) { p[n++] = q; continue; }                       // départ différé
      const k = Math.exp(-q.fr * dt);
      q.vx *= k; q.vy = q.vy * k + q.g * dt;
      q.x += (q.vx + (q.bal ? Math.sin(q.age * q.balF + q.balP) * q.bal : 0)) * dt; q.y += q.vy * dt; q.a += q.va * dt; q.f += q.vf * dt;
      if (q.age < q.vie && (q.vy <= 0 || q.y < vue.H + q.s)) p[n++] = q;
    }
    p.length = n;
  }
  dessine() {
    if (!this.p.length) return;
    this.sale = true;
    for (const q of this.p) if (!q.lum && q.age >= 0) this.un(q);
    this.c.globalCompositeOperation = 'lighter';
    for (const q of this.p) if (q.lum && q.age >= 0) this.un(q);
    this.c.globalCompositeOperation = 'source-over'; this.c.globalAlpha = 1; this.repere();
  }
  un(q) {
    const c = this.c, d = this.d, k = q.age / q.vie, al = q.al * Math.min(1, (1 - k) / q.fin) * (q.deb ? Math.min(1, k / q.deb) : 1);
    if (al < .005) return;
    c.globalAlpha = al;
    if (q.trait) {                                                     // étincelle : un trait dans le sens du mouvement
      this.repere(); c.strokeStyle = q.trait; c.lineWidth = q.s; c.lineCap = 'round';
      c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x - q.vx * .026, q.y - q.vy * .026); c.stroke(); return;
    }
    const s = q.s1 ? q.s + (q.s1 - q.s) * (1 - Math.pow(1 - k, 3)) : q.s * (1 + (q.gr || 0) * q.age), co = Math.cos(q.a) * d, si = Math.sin(q.a) * d;
    c.setTransform(co, si, -si, co, q.x * d, q.y * d);
    if (q.pl) {
      const P = q.pl, i = ((Math.floor(q.f) % P.n) + P.n) % P.n, lig = q.lig === undefined ? Math.floor(i / P.cols) : q.lig;
      if (P.img) c.drawImage(P.img, (i % P.cols) * P.t, lig * P.t, P.t, P.t, -s / 2, -s / 2, s, s);
      else { c.fillStyle = '#e6b045'; c.fillRect(-s * .28, -s * .18, s * .56, s * .36); }
    } else { const ap = q.ap || 1; c.drawImage(q.img, -s / 2, -s / 2 * ap, s, s * ap); }
  }
}
const fx = new Effets('#fx', 480), fond = new Effets('#fond', 160);

const PLUS_OU_MOINS = () => Math.random() < .5 ? -1 : 1;
function confetti(E, lignes, x, y, vx, vy, plus) {
  const u = vue.u;
  E.ajoute(Object.assign({ pl: PLANCHES.confettis, lig: choix(lignes), s: hasard(17, 31) * u, x, y, vx, vy, g: 430 * u, fr: hasard(1.9, 2.7), a: hasard(0, 6.28), va: hasard(-2.4, 2.4),
    f: hasard(0, 32), vf: hasard(20, 58) * PLUS_OU_MOINS(), bal: hasard(15, 60) * u, balF: hasard(2, 5), balP: hasard(0, 6.28), vie: hasard(2.8, 4.6), fin: .16 }, plus));
}
function petale(E, x, y, vx, vy, plus) {
  const u = vue.u;
  confetti(E, PETALES, x, y, vx, vy, Object.assign({ s: hasard(20, 36) * u, g: 150 * u, fr: hasard(2, 2.6), va: hasard(-.9, .9), vf: hasard(7, 19) * PLUS_OU_MOINS(), bal: hasard(35, 95) * u, balF: hasard(1, 2.3), vie: hasard(6, 10) }, plus));
}
function etincelles(E, x, y, n, force, angle, ouvert, plus) {
  const u = vue.u;
  for (let i = 0; i < n; i++) { const a = angle + hasard(-ouvert, ouvert), v = force * hasard(.25, 1) * u;
    E.ajoute(Object.assign({ lum: 1, trait: choix(['#fff4cf', '#ffd977', '#ffb545']), s: hasard(.9, 2.3) * u, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 620 * u, fr: 1.5, vie: hasard(.35, .95), fin: .6 }, plus)); }
}
function anneau(E, x, y, s, s1, al, vie) { E.ajoute({ lum: 1, img: ANNEAU, x, y, s, s1, al, vie, fin: .8 }); }

// Poussière d'or en suspension, derrière le titre
const lucioles = Array.from({ length: 30 }, () => ({ x: Math.random(), y: Math.random(), z: hasard(.35, 1), p: hasard(0, 6.28), v: hasard(.006, .022) }));
let lueurLucioles = 0;
function dessineLucioles(E, dt, t) {
  const but = etat === 'accueil' || etat === 'fin' ? 0 : etat === 'voyage' ? .45 : 1;
  lueurLucioles += (but - lueurLucioles) * Math.min(1, dt * 1.5);
  if (lueurLucioles < .02) return;
  E.sale = true; E.c.globalCompositeOperation = 'lighter';
  for (const l of lucioles) {
    l.y -= l.v * dt; if (l.y < -.03) { l.y = 1.03; l.x = Math.random(); }
    const s = (3 + 9 * l.z * l.z) * vue.u;
    E.c.globalAlpha = lueurLucioles * (.10 + .34 * l.z) * (.55 + .45 * Math.sin(t * (.6 + l.z) + l.p));
    E.c.drawImage(HALO, (l.x + Math.sin(t * .22 + l.p) * .012) * vue.L - s / 2, l.y * vue.H - s / 2, s, s);
  }
  E.c.globalAlpha = 1; E.c.globalCompositeOperation = 'source-over';
}

function eclair(pic, duree, rose) {
  classe(eclairEl, 'rose', !!rose);
  eclairEl.animate([{ opacity: 0 }, { opacity: pic, offset: .07 }, { opacity: pic * .55, offset: .22 }, { opacity: 0 }], { duration: duree, easing: 'ease-out' });
}
function tremble(px, duree) {
  const n = Math.max(4, Math.round(duree / 42)), k = [{ transform: 'none' }];
  for (let i = 1; i < n; i++) { const f = px * vue.u * Math.pow(1 - i / n, 1.6); k.push({ transform: `translate(${hasard(-f, f).toFixed(1)}px,${(PLUS_OU_MOINS() * f).toFixed(1)}px) rotate(${(hasard(-f, f) * .035).toFixed(3)}deg)` }); }
  k.push({ transform: 'none' });
  monde.animate(k, { duration: duree });
}

/* =====================================================================
   LE CADEAU
   ===================================================================== */
const images = new Array(BOITE.images).fill(null);
let reflet = null, clics = 0;
const boite = { visible: false, t: 0, montre: 0, o: 0, vo: 0, r: 0, vr: 0, y: 0, vy: 0, e: 0, ve: 0, sursaut: 0, charge: 0, enCharge: false, repos: 0, pouls: 0 };

function imageProche(i) {         // si une image n'a pas pu être chargée, on prend la plus proche
  for (let d = 0; d < BOITE.images; d++) { if (images[i - d]) return images[i - d]; if (images[i + d]) return images[i + d]; }
  return null;
}
// D'où sort la lumière : au début de la fente (face avant droite, en biais), puis du milieu de la boîte ouverte
function foyer(ouverture) { const m = 1 - doux(ouverture * 1.2); return { x: .107 * m, y: BOITE.fente - BOITE.sol + .042 * m, a: -.18 * m }; }

function bougeBoite(dt) {
  const b = boite, u = vue.u;
  b.t += dt; b.montre = Math.min(1, b.montre + dt / 1.2); b.sursaut *= Math.exp(-dt * 7); b.repos += dt;
  let but = Math.round(clics / CLICS_POUR_OUVRIR * BOITE.plein) / BOITE.plein;      // au repos on tombe pile sur une image, donc bien nette
  if (b.enCharge) { b.charge = Math.min(1, b.charge + dt / 1.05); but = 1 + .25 * doux(b.charge); b.vr += hasard(-1, 1) * 90 * b.charge * dt; }
  const n = Math.max(1, Math.ceil(dt / .004)), h = dt / n;
  for (let i = 0; i < n; i++) {
    b.vo += ((but - b.o) * 260 - b.vo * 14) * h; b.o += b.vo * h; if (b.o < 0) { b.o = 0; b.vo *= -.35; }      // couvercle (ressort)
    b.vr += (-b.r * 1500 - b.vr * 12) * h; b.r += b.vr * h;                                                     // balancement
    b.ve += (-b.e * 1900 - b.ve * 19) * h; b.e += b.ve * h;                                                     // écrasement
    b.vy += 2700 * u * h; b.y += b.vy * h; if (b.y > 0) { b.y = 0; b.vy = b.vy > 170 * u ? -b.vy * .33 : 0; }   // petit saut
  }
  if (clics === 0 && b.montre === 1) { b.pouls += dt; if (b.pouls > 1.9) { b.pouls = 0; const F = vue.H * TAILLE_BOITE; anneau(fx, vue.L / 2, vue.H * SOL - F * .3, F * .16, F * .95, .34, 1.25); } }
  if (b.repos > 3.6 && b.montre === 1 && !b.enCharge) { b.repos = 0; b.vr += PLUS_OU_MOINS() * 1.5; b.vo += 1.1; b.vy = -95 * u; }     // il gigote tout seul
}

// Les lueurs (floues) vont sur le canvas du fond, moins fin donc plus rapide ; le cadeau va sur celui du dessus, à la résolution de l'écran
function dessineBoite() {
  const b = boite, { L, H, u } = vue, F = H * TAILLE_BOITE, cx = L / 2, sol = H * SOL, vu = doux(b.montre);
  const o = borne(b.o, 0, (BOITE.images - 1) / BOITE.plein), l = Math.min(1, o), foy = foyer(l), xf = foy.x * F, yf = foy.y * F, ch = doux(b.charge), respire = .5 + .5 * Math.sin(b.t * 1.6);
  const tx = ch * hasard(-6, 6) * u, ty = ch * hasard(-4, 4) * u, zoom = 1 - .07 * ch;             // il se ramasse avant d'éclater
  const debut = E => { E.sale = true; const c = E.c; c.save(); c.translate(cx + tx, sol + ty); c.scale(zoom, zoom); return c; };      // origine : milieu du cadeau, au sol
  const fin = E => { E.c.restore(); E.c.globalAlpha = 1; E.c.globalCompositeOperation = 'source-over'; };
  const lueur = (c, img, y, w, h, al) => { if (al > .004) { c.globalAlpha = Math.min(1, al); c.drawImage(img, -w / 2, y - h / 2, w, h); } };

  const f = debut(fond); f.globalCompositeOperation = 'lighter';
  lueur(f, HALO, -.42 * F, F * 2.1, F * 1.6, vu * (.13 + .03 * respire + .40 * l + .10 * b.sursaut * l + .3 * ch));
  const rayons = vu * doux((l - .06) / .9) * .62 + ch * .4, T = F * (2.1 + .9 * ch);
  if (rayons > .01) for (const s of [1, -1]) {
    f.save(); f.translate(xf, yf); f.rotate(b.t * .07 * s + s); lueur(f, RAYONS, 0, T, T, rayons * (.75 + .25 * Math.sin(b.t * 2.3 + s))); f.restore();
  }
  lueur(f, HALO, -.01 * F, F * 1.9, F * .40, vu * (.20 + .34 * l + .2 * ch));                      // flaque de lumière au sol
  fin(fond);

  const c = debut(fx), pivot = Math.tanh(b.r * 14) * .19 * F;
  const pose = sens => { c.translate(pivot, b.y * sens); c.rotate(b.r * sens); c.translate(-pivot, 0); c.scale(1 - b.e * .6, 1 + b.e); };
  if (reflet) { c.save(); pose(-1); c.globalAlpha = vu * .62; c.drawImage(reflet, (BOITE.refletX - BOITE.cx) * F, (BOITE.refletY - BOITE.sol) * F, BOITE.refletW * F, BOITE.refletH * F); c.restore(); }
  pose(1);
  // Une seule image au repos ; pendant le mouvement, fondu très bref entre deux images voisines
  const pos = borne(o * BOITE.plein, 0, BOITE.images - 1), i = Math.floor(pos), m = doux((pos - i - .3) / .4);
  const image = (n, al) => { const im = imageProche(n); if (im) { c.globalAlpha = al; c.drawImage(im, (BOITE.x - BOITE.cx) * F, (BOITE.y - BOITE.sol) * F, BOITE.w * F, BOITE.h * F); } };
  if (m < 1) image(i, vu);
  if (m > 0) image(i + 1, vu * m);
  // Lumière qui s'échappe de la fente
  c.globalCompositeOperation = 'lighter';
  const k = vu * doux(o * 2.6);
  c.translate(xf, yf);
  lueur(c, HALO, -.03 * F, F * (.8 + .45 * l), F * (.40 + .45 * l), k * (.20 + .30 * l + .30 * b.sursaut + .5 * ch));
  lueur(c, COEUR, 0, F * (1.1 + 1.1 * l + 1.6 * ch), F * .032, k * (.16 + .38 * l + .3 * b.sursaut + .5 * ch));
  c.rotate(foy.a);
  lueur(c, COEUR, 0, F * (.50 + .24 * l), F * (.055 + .145 * l), k * (.42 + .12 * l + .45 * b.sursaut + .5 * ch));
  fin(fx);
}

let phrase = null, cotePhrase = 0;
function cachePhrase(ms) {
  if (!phrase) return;
  const { el, minuteur } = phrase; phrase = null; clearTimeout(minuteur);
  el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }); plusTard(ms + 30, () => el.remove());
}
function montrePhrase(texte) {
  cachePhrase(220);
  const el = document.createElement('p'); el.className = 'cote ' + (cotePhrase++ % 2 ? 'd' : 'g');
  // espace insécable avant « ! » et l'emoji : ils ne partent jamais seuls à la ligne
  texte.replace(' !', '\u00a0!').replace(' 🙄', '\u00a0🙄').split(' ').forEach((m, i) => {
    const s = document.createElement('span'); s.textContent = m; if (i) el.append(' '); el.append(s);
    s.animate([{ opacity: 0, transform: 'translateY(.55em) scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: i * 65, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
  });
  monde.insertBefore(el, $('#fx'));
  phrase = { el, minuteur: plusTard(3800, () => cachePhrase(600)) };
  son.phrase();
}

function appui(pt) {
  const u = vue.u, F = vue.H * TAILLE_BOITE, b = boite;
  if (Math.abs(pt.x - vue.L / 2) > F * .5) return;                    // à côté du cadeau
  clics++;
  const p = clics / CLICS_POUR_OUVRIR, sens = pt.x < vue.L / 2 ? 1 : -1;
  b.montre = Math.max(b.montre, .6); b.repos = 0; b.sursaut = 1;
  b.vr = borne(b.vr + sens * hasard(2.3, 3) * (1 + p * 1.2), -8, 8);
  if (b.y > -5 * u) b.vy = -(180 + 160 * p) * u;                      // pas de saut en l'air : même en tapant très vite, il reste au sol
  b.ve = borne(b.ve - 2.3 - p, -5, 5);
  b.vo = Math.min(5, b.vo + 1.5 + p);
  son.coup(p);
  const f = foyer(p), demi = .18 + .13 * p;                            // étincelles tout le long de la fente
  for (let i = 0; i < 3 + p * 15; i++) { const d = hasard(-demi, demi); etincelles(fx, vue.L / 2 + (f.x + d) * F, vue.H * SOL + b.y + (f.y + d * Math.sin(f.a) + hasard(-.01, .02)) * F, 1, 330 + 260 * p, -Math.PI / 2, 1.1); }
  anneau(fx, pt.x, pt.y, 12 * u, 92 * u, .5, .42);
  for (let i = 0; i < (p > .5 ? 3 : 2); i++) confetti(fx, LAMBEAUX, pt.x, pt.y, hasard(-190, 190) * u, hasard(-330, -120) * u, { s: hasard(11, 21) * u, g: 760 * u, vie: hasard(.8, 1.3) });
  classe(invite, 'vu', false);
  if (clics >= CLICS_POUR_OUVRIR) ouvre(); else if (PHRASES[clics]) montrePhrase(PHRASES[clics]);
}

function ouvre() {
  passe('ouverture'); cachePhrase(300);
  boite.enCharge = true; son.charge();
  plusTard(1060, explose);
}
function explose() {
  const { L, H, u } = vue, F = H * TAILLE_BOITE, x = L / 2, y = H * SOL - .42 * F, yc = H * SOL + (.27 - BOITE.sol) * F;
  boite.visible = false; aRedimensionner = true;
  son.explosion(); eclair(1, 1100); tremble(17, 750);
  anneau(fx, x, y, F * .3, F * 3.6, .95, .85);
  fx.ajoute({ lum: 1, img: COEUR, x, y, s: F * .8, s1: F * 5.5, ap: .055, al: .95, vie: .6, fin: .9 });
  for (let i = 0; i < 8; i++) { const a = hasard(0, 6.28), v = hasard(60, 330) * u; fx.ajoute({ lum: 1, img: FUMEE, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40 * u, fr: 1.6, s: F * .4, s1: F * hasard(.9, 1.45), al: .55, vie: hasard(1, 1.9), fin: .85 }); }
  for (let i = 0; i < 165; i++) { const a = hasard(0, 6.28), v = hasard(220, 1650) * u, z = Math.random() < .1 ? hasard(1.6, 2.4) : 1; confetti(fx, METAL, x, y, Math.cos(a) * v, Math.sin(a) * v * .85 - 240 * u, { s: hasard(17, 31) * z * u }); }
  for (let i = 0; i < 14; i++) { const a = hasard(-2.9, -.25), v = hasard(500, 1500) * u; confetti(fx, SERPENTINS, x, y, Math.cos(a) * v, Math.sin(a) * v, { s: hasard(38, 66) * u, vf: hasard(14, 30) * PLUS_OU_MOINS(), bal: 0 }); }
  for (let i = 0; i < 34; i++) { const a = hasard(0, 6.28), v = hasard(300, 1500) * u; confetti(fx, LAMBEAUX, x, y, Math.cos(a) * v, Math.sin(a) * v - 200 * u, { s: hasard(20, 58) * u, g: 560 * u }); }
  etincelles(fx, x, y, 130, 1300, 0, Math.PI, { fr: 2.4, vie: 1.05 });
  // Les parois et le couvercle volent en éclats
  [[-820, -430, .9], [860, -380, 1.15], [-470, -800, .5], [430, -860, .6]].forEach(([vx, vy, gr]) =>
    fx.ajoute({ pl: PLANCHES.panneau, x, y, s: F * PLANCHES.panneau.ech, vx: vx * u, vy: vy * u, g: 1500 * u, va: hasard(-1.5, 1.5), f: hasard(0, 20), vf: hasard(22, 34) * PLUS_OU_MOINS(), gr, vie: 1.8, fin: .15 }));
  fx.ajoute({ pl: PLANCHES.couvercle, x, y: yc, s: F * PLANCHES.couvercle.ech, vx: 230 * u, vy: -980 * u, g: 1720 * u, va: .3, f: 0, vf: 29, gr: .9, vie: 2.1, fin: .12 });
  plusTard(170, partir);
  plusTard(3000, () => { images.forEach(im => im && im.close && im.close()); images.fill(null); reflet = null; });      // libère la mémoire
}

/* =====================================================================
   SÉJOUR EN GRÈCE
   ===================================================================== */
let cartes = [], appuisBouton = 0;
function creeCartes(urls, genre) {
  return urls.map((url, i) => {
    const el = document.createElement('div'), cadre = document.createElement('div'), [x, y, r, rang] = PLACES[i % PLACES.length];
    el.className = 'photo ' + genre; el.style.left = x - 14.4 + '%'; el.style.top = y - 28.75 + '%'; el.style.transform = `rotate(${r}deg)`; el.appendChild(cadre);
    const prete = charge(url, false).then(img => { if (img) cadre.appendChild(img); });
    return { el, x, y, r, rang, tombee: false, prete };
  });
}
// Les photos jaillissent du centre et se posent à leur place
function distribue(liste, ecart) {
  photosEl.textContent = '';
  liste.forEach(c => photosEl.appendChild(c.el));
  liste.forEach(c => {
    const dx = (50 - c.x) / 100 * vue.L, dy = (52 - c.y) / 100 * vue.H, tour = c.r + hasard(70, 150) * PLUS_OU_MOINS();
    c.el.style.zIndex = c.rang;
    c.el.animate([
      { transform: `translate(${dx}px,${dy}px) rotate(${tour}deg) scale(.05)`, opacity: 0 },
      { opacity: 1, offset: .12 },
      { transform: `translate(0px,0px) rotate(${c.r * 1.9}deg) scale(1.08)`, offset: .66, easing: 'cubic-bezier(.4,0,.3,1)' },
      { transform: `translate(0px,0px) rotate(${c.r}deg) scale(1)`, opacity: 1 }],
      { duration: 1000, delay: (c.rang - 1) * ecart, easing: 'cubic-bezier(.12,.75,.3,1)', fill: 'backwards' });
  });
}
function partir() {
  classe(scene, 'parti', true);
  cartes = cartesGrece || creeCartes(PHOTOS_GRECE, 'grece');
  distribue(cartes, 75); son.envol();
  bloc.animate([{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'scale(.985)', opacity: 1, offset: .62 }, { transform: 'scale(1)', opacity: 1 }], { duration: 950, delay: 420, easing: 'cubic-bezier(.16,.8,.3,1)', fill: 'backwards' });
  sejour.querySelectorAll('i').forEach((el, i) => el.animate([{ transform: `scaleX(0)` }, { transform: `scaleX(${i ? -1 : 1})` }], { duration: 800, delay: 1050, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }));
  plusTard(520, () => fx.ajoute({ lum: 1, img: COEUR, x: vue.L / 2, y: vue.H * .53, s: vue.H * .6, s1: vue.L * 1.25, ap: .05, al: .8, vie: 1, fin: .9 }));
  plusTard(2100, () => { classe(placeBouton, 'vu', true); passe('voyage'); });
}

/* Calcule la chute d'une photo : elle pivote sur le coin encore accroché, lâche, tombe, rebondit sur le bas de l'écran et bascule hors champ */
function chute(w, h, x0, y0, a0, cote, sol, g) {
  const dt = 1 / 60, inertie = (w * w + h * h) / 3, px = cote * w / 2, py = -h / 2, lache = hasard(.5, .8), pos = [];
  let a = a0, va = 0, x = x0, y = y0, vx = 0, vy = 0, libre = false, choc = 0, xChoc = x0;
  const coin = () => [Math.cos(a) * px - Math.sin(a) * py, Math.sin(a) * px + Math.cos(a) * py];
  const [cx, cy] = coin(), X = x0 + cx, Y = y0 + cy;                                                    // point d'accroche
  for (let t = 0; t < 4; t += dt) {
    pos.push({ transform: `translate(${(x - x0).toFixed(1)}px,${(y - y0).toFixed(1)}px) rotate(${a.toFixed(4)}rad)` });
    if (!libre) {
      const [qx, qy] = coin(); va -= g * qx / inertie * dt; a += va * dt;
      const [nx, ny] = coin(); x = X - nx; y = Y - ny;
      if (Math.abs(a - a0) > lache) { libre = true; vx = va * ny; vy = -va * nx; va *= .5; }
    } else {
      vy += g * dt; x += vx * dt; y += vy * dt; a += va * dt;
      const s = Math.sin(a), c = Math.cos(a), bas = y + (Math.abs(s) * w + Math.abs(c) * h) / 2;
      if (!choc && bas > sol) { choc = t; xChoc = x + (s * c > 0 ? 1 : -1) * (Math.abs(c) * w - Math.abs(s) * h) / 2; y -= bas - sol; vy *= -.36; vx *= .6; va = -va * .6 - cote * hasard(.3, 1); }
      if (choc && y - (Math.abs(s) * w + Math.abs(c) * h) / 2 > sol + 40) break;
    }
  }
  return { pos, choc, xChoc, duree: pos.length * dt };
}
function faitTomber() {
  const reste = cartes.filter(c => !c.tombee);
  if (!reste.length) return false;
  const c = choix(reste), el = c.el, u = vue.u, w = el.offsetWidth, h = el.offsetHeight; c.tombee = true;
  const k = chute(w, h, el.offsetLeft + w / 2, el.offsetTop + h / 2, c.r * Math.PI / 180, PLUS_OU_MOINS(), vue.H, 2500 * u);
  el.getAnimations && el.getAnimations().forEach(a => a.cancel());
  el.style.zIndex = 40 - reste.length;
  el.animate(k.pos, { duration: k.duree * 1000, fill: 'forwards' });
  son.decroche();
  plusTard(k.choc * 1000, () => {
    son.impact(); tremble(6, 300);
    for (let i = 0; i < 16; i++) fx.ajoute({ img: POUDRE, x: k.xChoc + hasard(-55, 55) * u, y: vue.H - 3 * u, vx: hasard(-240, 240) * u, vy: hasard(-190, -20) * u, g: 210 * u, fr: 2.6, s: hasard(9, 22) * u, s1: hasard(28, 62) * u, al: .55, vie: hasard(.5, .95), fin: .8 });
    etincelles(fx, k.xChoc, vue.H - 2 * u, 7, 420, -Math.PI / 2, 1.2);
  });
  plusTard(k.duree * 1000 + 60, () => el.remove());
  return true;
}

bouton.addEventListener('click', () => {
  if (etat !== 'voyage') return;
  son.bouton();
  bouton.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.17)', offset: .32 }, { transform: 'scale(.88)', offset: .66 }, { transform: 'scale(1.03)', offset: .86 }, { transform: 'scale(1)' }], { duration: 480, easing: 'ease-in-out' });
  const p = centreDe(bouton); anneau(fx, p.x, p.y, vue.H * .2, vue.H * .62, .55, .5);
  appuisBouton++;
  if (appuisBouton === 1) return;                                      // 1er appui : il ne se passe rien 😏
  if (!faitTomber()) invite_a_secouer();                               // plus de photos : on passe à la suite
});

/* =====================================================================
   SECOUER
   ===================================================================== */
let secousses = 0, derniereSecousse = 0, minuteurNote = 0, prise = null;
let lettres = [];
function ecritMot(texte) {
  mot.textContent = '';
  lettres = [...texte].map(ch => { const el = document.createElement('span'); el.className = 'lettre'; el.textContent = ch; mot.appendChild(el); return { el, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, pose: true }; });
}
ecritMot('Grèce');

function invite_a_secouer() {
  passe('secoue');
  classe(placeBouton, 'vu', false); classe(conseil, 'vu', true); classe(mot, 'actif', true);
  lieu.dataset.texte = '';                                             // l'ombre du titre resterait sur place quand le mot bouge
  son.phrase();
  demandeMouvement();                                                  // doit rester dans l'appui sur le bouton (règle d'iOS)
  minuteurNote = plusTard(7000, montreNote);
}
function montreNote() { if (etat === 'secoue') { classe(conseilNote, 'vu', true); if (!prise) classe(mot, 'fretille', true); } }
function demandeMouvement() {
  const M = window.DeviceMotionEvent, ecoute = () => window.addEventListener('devicemotion', mouvement);
  if (!M) return montreNote();
  if (typeof M.requestPermission !== 'function') return ecoute();
  try { M.requestPermission().then(r => r === 'granted' ? ecoute() : montreNote(), montreNote); } catch (e) { montreNote(); }
}
function mouvement(e) {
  if (etat !== 'secoue') return;
  const a = e.acceleration, g = e.accelerationIncludingGravity;
  let force;
  if (a && a.x !== null) {
    force = Math.hypot(a.x, a.y, a.z || 0);
    // Les lettres suivent le mouvement réel du téléphone
    const s = sensEcran() === -90 || vue.rot === -90 ? -1 : 1, dt = Math.min(.05, e.interval > 1 ? e.interval / 1000 : e.interval || .016), f = 520 * vue.u * dt;
    for (const l of lettres) { l.vx += s * a.y * f * hasard(.6, 1.3); l.vy += s * a.x * f * hasard(.6, 1.3); }
  } else if (g && g.x !== null) force = Math.abs(Math.hypot(g.x, g.y, g.z || 0) - 9.81);
  else return;
  if (force > 13) secousse(1);
}
function secousse(elan) {
  const t = performance.now();
  if (etat !== 'secoue' || t - derniereSecousse < 110) return;
  derniereSecousse = t; secousses++;
  const k = Math.min(1, secousses / SECOUSSES_NECESSAIRES), v = (170 + 330 * k) * vue.u * elan;
  son.secousse(k);
  for (const l of lettres) { l.vx += hasard(-v, v); l.vy += hasard(-v, v) * .8; l.va += hasard(-1, 1) * (260 + 420 * k) * elan; }
  mot.style.color = `rgb(255,${Math.round(246 - 38 * k)},${Math.round(227 - 125 * k)})`;                    // le mot vire peu à peu à l'or
  for (let i = 0; i < 2 + k * 3; i++) { const p = centreDe(choix(lettres).el); etincelles(fx, p.x, p.y, 3, 190 + 160 * k, Math.PI / 2, 2.4, { vie: hasard(.5, 1) }); }
  if (secousses >= SECOUSSES_NECESSAIRES) transforme();
}

// Attraper le mot avec le doigt et le secouer
mot.addEventListener('pointerdown', e => {
  if (etat !== 'secoue' || prise) return;
  e.preventDefault();
  const p = versScene(e.clientX, e.clientY);
  let proche = 0, d = 1e9; lettres.forEach((l, i) => { const c = centreDe(l.el), k = Math.abs(c.x - p.x); if (k < d) { d = k; proche = i; } });
  try { mot.setPointerCapture(e.pointerId); } catch (_) {}
  prise = { id: e.pointerId, x0: p.x, y0: p.y, x: 0, y: 0, lx: p.x, ly: p.y, sx: 0, sy: 0, ax: 0, ay: 0, trajet: 0, lettre: proche };
  classe(mot, 'fretille', false); classe(mot, 'pris', true); son.attrape();
});
mot.addEventListener('pointermove', e => {
  if (!prise || e.pointerId !== prise.id || etat !== 'secoue') return;
  const q = prise, p = versScene(e.clientX, e.clientY), dx = p.x - q.lx, dy = p.y - q.ly;
  q.lx = p.x; q.ly = p.y; q.x = p.x - q.x0; q.y = p.y - q.y0; q.trajet += Math.abs(dx) + Math.abs(dy);
  // Une secousse = un vrai aller-retour du doigt
  const axe = (m, sens, cumul) => {
    if (Math.abs(m) < 1) return;
    const s = Math.sign(m);
    if (s !== q[sens]) { const grand = Math.abs(q[cumul]) > 22 * vue.u; q[sens] = s; q[cumul] = m; if (grand) secousse(.35); } else q[cumul] += m;
  };
  axe(dx, 'sx', 'ax'); axe(dy, 'sy', 'ay');
});
function lache(e) {
  if (!prise || e.pointerId !== prise.id) return;
  const simple = prise.trajet < 14; prise = null; classe(mot, 'pris', false);
  if (simple) secousse(.8);                                            // un simple appui compte aussi : personne ne reste coincé
}
mot.addEventListener('pointerup', lache);
mot.addEventListener('pointercancel', lache);

function bougeMot(dt) {
  if (etat !== 'secoue' && etat !== 'transforme') return;
  const n = Math.max(1, Math.ceil(dt / .004)), h = dt / n;
  lettres.forEach((l, i) => {
    if (l.fixe) return;
    const ecart = prise ? Math.abs(i - prise.lettre) : 0, raide = prise ? 1500 / (1 + ecart * 1.1) : 560, amorti = prise ? 34 / (1 + ecart * .45) : 9.5, bx = prise ? prise.x : 0, by = prise ? prise.y : 0;
    for (let j = 0; j < n; j++) {
      l.vx += ((bx - l.x) * raide - l.vx * amorti) * h; l.x += l.vx * h;
      l.vy += ((by - l.y) * raide - l.vy * amorti) * h; l.y += l.vy * h;
      l.va += ((borne(l.vx * .022, -26, 26) - l.a) * 420 - l.va * 10) * h; l.a += l.va * h;
    }
    const calme = !prise && Math.abs(l.x) + Math.abs(l.y) < .15 && Math.abs(l.vx) + Math.abs(l.vy) < 4 && Math.abs(l.a) < .15 && Math.abs(l.va) < 4;
    if (calme) { if (!l.pose) { l.el.style.transform = ''; l.pose = true; } l.x = l.y = l.a = l.vx = l.vy = l.va = 0; return; }
    l.pose = false; l.el.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px) rotate(${l.a.toFixed(1)}deg)`;
  });
}

/* =====================================================================
   GRÈCE → GRASSE
   ===================================================================== */
const largeurs = {};
function largeur(ch) {            // largeur d'une lettre, en em
  if (largeurs[ch] === undefined) { const c = document.createElement('canvas').getContext('2d'); c.font = '900 200px "Playfair", Georgia, "Times New Roman", serif'; largeurs[ch] = c.measureText(ch).width / 200; }
  return largeurs[ch];
}
const enEm = t => [...t].reduce((s, ch) => s + largeur(ch), 0).toFixed(4) + 'em';

function transforme() {
  passe('transforme'); prise = null; clearTimeout(minuteurNote);
  window.removeEventListener('devicemotion', mouvement);
  classe(conseil, 'vu', false); classe(conseilNote, 'vu', false); mot.className = '';
  mot.style.color = '#ffd873'; lieu.dataset.texte = ''; son.magie();
  plusTard(430, bascule);
}
// « Gr » et le « e » final restent, le milieu défile en lettres grecques puis se fige : Gr-èc-e → Gr-ass-e
function bascule() {
  const grec = 'ΓΔΘΛΞΠΣΦΨΩαβγδεζθλμξπσφψω', but = [...'Grasse'], fige = [0, 0, 850, 1080, 1310, 1540];
  lettres.forEach(l => { l.fixe = true; l.el.style.transform = ''; });
  const neuve = document.createElement('span'); neuve.className = 'lettre'; mot.insertBefore(neuve, lettres[4].el);
  const cases = [lettres[0].el, lettres[1].el, lettres[2].el, lettres[3].el, neuve, lettres[4].el];
  cases.forEach(el => { el.style.width = enEm(el.textContent); }); prep.style.width = enEm(prep.textContent);
  void mot.offsetWidth;                                                // fixe le point de départ avant la transition
  mot.className = 'magie';
  cases.forEach((el, i) => { el.style.width = enEm(but[i]); });
  const t0 = performance.now();
  cases.forEach((el, i) => {
    if (i < 2) { el.animate([{ transform: 'none' }, { transform: 'translateY(-.12em)', offset: .4 }, { transform: 'none' }], { duration: 420, delay: i * 70, easing: 'ease-out' }); return; }
    const tour = () => {
      if (performance.now() - t0 >= fige[i]) {
        el.textContent = but[i];
        el.animate([{ transform: 'scale(1.45) rotateX(-50deg)' }, { transform: 'scale(.94)', offset: .6 }, { transform: 'none' }], { duration: 340, easing: 'ease-out' });
        const p = centreDe(el); etincelles(fx, p.x, p.y, 16, 520, 0, Math.PI); fx.ajoute({ lum: 1, img: COEUR, x: p.x, y: p.y, s: vue.H * .1, s1: vue.H * .5, al: .8, vie: .4, fin: .9 });
        son.fige(i - 2); return;
      }
      el.textContent = choix([...grec]); el.animate([{ transform: 'rotateX(-75deg)', opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 75 });
      son.tic(); plusTard(80, tour);
    };
    plusTard(i * 35, tour);
  });
  plusTard(620, () => {
    prep.style.width = enEm('à');
    prep.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-.35em)', opacity: 0 }], { duration: 190, easing: 'ease-in', fill: 'forwards' });
    plusTard(200, () => { prep.textContent = 'à'; prep.animate([{ transform: 'translateY(.4em)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out', fill: 'forwards' }); });
  });
  plusTard(1540 + 420, finale);
}

/* =====================================================================
   SÉJOUR À GRASSE
   ===================================================================== */
let gouttes = 0;
function finale() {
  passe('fin');
  const { L, H, u } = vue;
  son.bouquet(); eclair(.95, 1000, true); tremble(9, 500);
  prep.textContent = 'à'; prep.style.width = '';
  mot.className = ''; mot.style.color = ''; mot.textContent = ''; lettres = [];
  const dore = document.createElement('span'); dore.id = 'dore'; dore.textContent = 'Grasse'; mot.append(dore); lieu.dataset.texte = 'à Grasse';
  classe(titre, 'final', true);
  cartes = cartesGrasse || creeCartes(PHOTOS_GRASSE, 'grasse');
  distribue(cartes, 85); son.envol();
  bloc.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(.96)', offset: .5 }, { transform: 'scale(1)' }], { duration: 850, easing: 'cubic-bezier(.2,.8,.3,1)' });
  anneau(fx, L / 2, H / 2, H * .3, H * 3.4, .9, .9);
  gerbe(L / 2, H / 2, 150, 1500);
  const canon = (x, sens) => { for (let i = 0; i < 46; i++) { const a = -Math.PI / 2 + sens * hasard(.12, .75), v = hasard(700, 2100) * u; petaleOuConfetti(x, H + 10 * u, Math.cos(a) * v, Math.sin(a) * v); } son.pop(); };
  plusTard(420, () => { canon(0, 1); canon(L, -1); });
  plusTard(1500, () => { canon(L * .08, 1); canon(L * .92, -1); });
}
function petaleOuConfetti(x, y, vx, vy) { if (Math.random() < .5) petale(fx, x, y, vx, vy); else confetti(fx, FETE, x, y, vx, vy); }
function gerbe(x, y, n, force) {
  const u = vue.u;
  for (let i = 0; i < n; i++) { const a = hasard(0, 6.28), v = hasard(.12, 1) * force * u, vx = Math.cos(a) * v, vy = Math.sin(a) * v - 170 * u; petaleOuConfetti(x, y, vx, vy); }
  etincelles(fx, x, y, Math.round(n / 3), force * .75, 0, Math.PI, { fr: 2.2 });
}
// Pétales de rose et de jasmin qui tombent doucement, devant et derrière le titre
function pluie(dt) {
  gouttes += dt * 7;
  while (gouttes > 1) {
    gouttes--;
    const E = Math.random() < .62 ? fond : fx, u = vue.u, plus = { g: hasard(95, 150) * u, s: hasard(16, 34) * u, vie: 14, fin: .05 };
    if (E.p.length > 110) continue;
    if (Math.random() < .8) petale(E, hasard(-.05, 1.05) * vue.L, -30 * u, hasard(-25, 25) * u, 40 * u, plus); else confetti(E, FETE, hasard(0, 1) * vue.L, -30 * u, 0, 40 * u, Object.assign(plus, { s: hasard(13, 22) * u, vf: hasard(14, 30) }));
  }
}

app.addEventListener('pointerdown', e => {
  if (etat === 'cadeau') appui(versScene(e.clientX, e.clientY));
  else if (etat === 'fin') { const p = versScene(e.clientX, e.clientY); son.pop(); anneau(fx, p.x, p.y, 14 * vue.u, 150 * vue.u, .55, .5); gerbe(p.x, p.y, 34, 820); }
});

/* =====================================================================
   CHARGEMENT ET DÉMARRAGE
   ===================================================================== */
function charge(url, enMemoire, essai) {
  return new Promise(ok => {
    const img = new Image(), n = essai || 0; img.alt = ''; img.draggable = false;
    img.onload = () => {
      const fini = () => enMemoire && window.createImageBitmap ? createImageBitmap(img).then(ok, () => ok(img)) : ok(img);
      if (img.decode) img.decode().then(fini, fini); else fini();
    };
    img.onerror = () => n < 3 ? plusTard(500 * (n + 1), () => charge(url, enMemoire, n + 1).then(ok)) : ok(null);
    img.src = n ? `${url}?essai=${n}` : url;
  });
}
let faits = 0, prevus = 0, pret = false, cartesGrece = null, cartesGrasse = null;
const suivi = p => { prevus++; return p.then(v => { faits++; jauge.style.transform = `scaleX(${faits / prevus})`; return v; }); };
// D'abord quelques images réparties, puis les autres : si le réseau traîne, le cadeau peut déjà s'ouvrir
const ordre = [...new Set([0, 24, 12, 30, 6, 18, ...images.keys()])];
const toutPret = Promise.all([
  ...ordre.map(i => suivi(charge(`img/cadeau/${String(i).padStart(2, '0')}.webp`, true).then(im => { images[i] = im; }))),
  suivi(charge('img/cadeau/reflet.webp', true).then(im => { reflet = im; })),
  ...Object.keys(PLANCHES).map(k => suivi(charge(`img/cadeau/${k}.webp`, true).then(im => { PLANCHES[k].img = im; }))),
  ...['400 20px', '900 20px', 'italic 500 20px'].map(f => suivi(document.fonts && document.fonts.load ? document.fonts.load(`${f} "Playfair"`, 'Séjour').catch(() => {}) : Promise.resolve())),
]);
const assez = () => images[0] && images[24];
const auPlus = ms => Promise.race([toutPret, new Promise(ok => plusTard(ms, ok))]);
auPlus(20000).then(() => assez() ? null : auPlus(25000)).then(() => {
  pret = true; classe(accueil, 'charge', true);
  if (commence && etat === 'accueil') demarre();
  // Les photos se chargent pendant qu'il ouvre le cadeau
  cartesGrece = cartesGrece || creeCartes(PHOTOS_GRECE, 'grece');
  Promise.all(cartesGrece.map(c => c.prete)).then(() => { cartesGrasse = cartesGrasse || creeCartes(PHOTOS_GRASSE, 'grasse'); });
});

function finAccueil() {
  if (commence || racine.classList.contains('portrait')) return;
  commence = true; classe(racine, 'verrou', true);
  mesure(); remesure();
  if (pret) demarre();
  else { classe(accueil, 'attend', true); accueilTexte.textContent = 'Un instant…'; accueilNote.textContent = ''; }
}
function demarre() {
  if (!assez()) {                                                      // réseau coupé
    accueilTexte.textContent = 'La connexion est trop faible'; accueilNote.textContent = "Touche l'écran pour réessayer";
    accueil.addEventListener('click', () => location.reload()); accueil.addEventListener('touchend', () => location.reload()); return;
  }
  classe(accueil, 'fini', true); plusTard(700, () => accueil.remove());
  passe('cadeau'); boite.visible = true; aRedimensionner = true; son.apparition();
  plusTard(1500, () => { if (clics === 0) classe(invite, 'vu', true); });
}

// Le glissement vers le haut cache les barres de Safari ; on verrouille quand il est terminé
let finGlisse = 0;
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.addEventListener('scroll', () => { if (commence) return; clearTimeout(finGlisse); if (window.scrollY > 40) finGlisse = plusTard(350, finAccueil); }, { passive: true });
accueil.addEventListener('click', finAccueil);
$('#bloque').addEventListener('click', () => { tourForce = true; mesure(); });

let avant = 0, horloge = 0;
function boucle(t) {
  requestAnimationFrame(boucle);
  const dt = borne((t - avant) / 1000, 0, .045); avant = t; horloge += dt;
  if (aRedimensionner) { aRedimensionner = false; fx.ajuste(boite.visible ? 3 : 2); fond.ajuste(boite.visible ? 1.5 : 2); fx.sale = fond.sale = true; }
  fond.efface(); fx.efface();
  dessineLucioles(fond, dt, horloge);
  if (boite.visible) { bougeBoite(dt); dessineBoite(); }
  if (etat === 'fin') pluie(dt);
  bougeMot(dt);
  fond.avance(dt); fond.dessine(); fx.avance(dt); fx.dessine();
}
mesure(); requestAnimationFrame(boucle);

/* ---------- Raccourcis pour tester : #grece  #secoue  #grasse ---------- */
const raccourci = location.hash.slice(1);
if (['grece', 'secoue', 'grasse'].includes(raccourci)) {
  commence = true; classe(racine, 'verrou', true); mesure(); accueil.remove();
  etat = 'raccourci';
  toutPret.then(() => {
    if (raccourci === 'grece') partir();
    if (raccourci === 'secoue') { classe(scene, 'parti', true); classe(placeBouton, 'vu', true); appuisBouton = 1; passe('voyage'); }
    if (raccourci === 'grasse') { classe(scene, 'parti', true); finale(); }
  });
}
})();
