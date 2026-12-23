(() => {
'use strict';

/* ======================= RÉGLAGES ======================= */
const APPUIS_PAR_CADEAU = 14;
// Les trois cadeaux : phrases pendant les appuis, puis question. « oui » : bonne réponse ; « non » : réplique d'une mauvaise réponse
const CADEAUX = [
  { phrases: { 5: 'Allez, encore !', 10: "Faudra bien finir par l'ouvrir…" },
    question: 'Laquelle de ces affirmations est vraie ?',
    reponses: [{ texte: "Lyn sait s'orienter.", non: 'Même avec un GPS, non.' },
               { texte: 'Rayan a une très bonne mémoire.', oui: true },
               { texte: 'Mikael est très créatif.', non: "C'est gentil, mais non." }] },
  { phrases: { 5: "Vas-y, on n'a que ça à faire nous 🙄", 10: 'Il est costaud ce papier cadeau hein' },
    question: "Qui consomme le plus d'essence ?",
    reponses: [{ texte: 'Mikael et sa conduite dynamique', non: 'Dynamique, oui. Mais il y a pire.' },
               { texte: 'Rayan et ses Burger King hebdomadaires', non: "Ça, c'est du gras, pas de l'essence." },
               { texte: 'Lyn et sa danse', oui: true }] },
  // Ici chaque réponse tombe et se brise ; une fois toutes cassées, la bonne arrive avec des ailes
  { phrases: { 8: 'Plus que quelques coups… normalement' },
    question: 'Qui tu préfères ?',
    reponses: [{ texte: 'Lyn' }, { texte: 'Rayan' }, { texte: 'Maman' }, { texte: 'Toni' }], ange: 'Mikael' },
];
const SECOUSSES_NECESSAIRES = 8;
const PHOTOS_GRECE  = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `img/grece/${n}.webp`);
const PHOTOS_GRASSE = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `img/grasse/${n}.webp`);
// Place de chaque photo : centre (en % de l'écran), inclinaison (en degrés), ordre d'arrivée (la dernière est par-dessus)
const PLACES = [[12.4, 25.4, -3.4, 4], [37.3, 24.0, 2.0, 2],  [62.6, 26.0, -1.8, 7], [87.7, 24.6, 3.1, 3],
                [12.8, 75.0, 2.6, 6],  [37.8, 76.2, -2.3, 1], [62.2, 74.4, 2.4, 5],  [87.4, 75.8, -3.0, 8]];
/* ======================================================== */

// Images 3D du cadeau : de fermé (0) à grand ouvert (30) ; au dernier appui on est à l'image 24.
// Zone utile et repères (centre, sol, fente du couvercle), en fraction de la taille d'une image.
const BOITE = { images: 31, plein: 24, x: .15417, y: .01979, w: .69271, h: .90833, cx: .5099, sol: .9229, fente: .46,
                refletX: .18542, refletY: .68125, refletW: .63229, refletH: .55312 };
const TAILLE_BOITE = .95;         // taille d'une image du cadeau, en hauteurs d'écran
const SOL = .875;                 // hauteur du sol, en hauteurs d'écran
const DESCENTE = .36;             // pendant une question, le cadeau descend d'autant : seule sa lumière dépasse
const BOUCHE = SOL + DESCENTE + (BOITE.fente - BOITE.sol) * TAILLE_BOITE;      // hauteur de l'ouverture à ce moment-là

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
const quiz = $('#quiz');
const placeBouton = $('#place-bouton'), bouton = $('#dates'), conseil = $('#conseil'), conseilNote = conseil.querySelector('small');

// accueil → (cadeau → ouverture → quiz → passage) × 3 → voyage → secoue → transforme → fin ; « attente » : rien n'est touchable
let etat = 'accueil';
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
  let ac = null, sortie, salle, eglise = null, grain, geste = -1e9, dernierTic = 0;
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
  function chapelle() {           // grand écho d'église, créé seulement au moment de l'ange
    if (eglise) return eglise;
    const n = Math.floor(ac.sampleRate * 4), ir = ac.createBuffer(2, n, ac.sampleRate), c = ac.createConvolver(), g = ac.createGain();
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let bas = 0; for (let i = 0; i < n; i++) { bas += ((Math.random() * 2 - 1) - bas) * .45; d[i] = bas * Math.pow(1 - i / n, 2.6); } }
    c.buffer = ir; g.gain.value = .8; c.connect(g); g.connect(sortie); return eglise = c;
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
    couvercle() { note({ f: 160, f1: 620, d: .16, v: .5 }); note({ f: 110, f1: 40, d: .5, v: .7 }); souffle({ f: 4200, f1: 300, d: .6, v: .5, echo: .4 }); souffle({ type: 'bandpass', f: 500, f1: 2400, d: .5, v: .16, dans: .05 });
                  for (let i = 0; i < 8; i++) note({ f: hasard(1900, 4600), d: .4, v: .03, dans: hasard(.08, .6), echo: .9 }); },
    carte(i) { souffle({ type: 'bandpass', f: 900, f1: 2600, d: .18, v: .13, q: .9, dans: i * .09 }); note({ f: 660 * Math.pow(1.19, i), d: .5, v: .06, dans: .12 + i * .09, echo: .6 }); },
    juste() { [659, 831, 988, 1319].forEach((f, i) => cloche(f, .15, 1.3, i * .085)); },
    faux() { note({ type: 'sawtooth', f: 165, f1: 118, d: .32, v: .3 }); note({ type: 'square', f: 123, f1: 88, d: .32, v: .14 }); note({ f: 90, f1: 60, d: .2, v: .4 }); },
    aspire() { souffle({ type: 'bandpass', f: 2600, f1: 260, d: .5, v: .2, att: .3, q: 1.2, echo: .3 }); },
    orbe() { souffle({ type: 'bandpass', f: 220, f1: 2300, d: 1.7, v: .20, att: 1.1, q: 1.1, echo: .6 }); note({ f: 220, f1: 659, d: 1.7, v: .09, att: 1, echo: .7 }); [523, 659, 784, 988, 1175].forEach((f, i) => note({ f, d: .7, v: .05, dans: .15 + i * .26, echo: .9 })); },
    nait() { note({ f: 300, f1: 900, d: .14, v: .25 }); souffle({ type: 'highpass', f: 2200, d: .2, v: .22, echo: .4 }); [784, 1175, 1568].forEach((f, i) => cloche(f, .11, 1.2, i * .05)); },
    pose() { note({ f: 130, f1: 46, d: .28, v: .65 }); souffle({ f: 700, f1: 130, d: .18, v: .3 }); },
    casse() { note({ f: 150, f1: 48, d: .22, v: .55 }); souffle({ type: 'highpass', f: 3200, d: .22, v: .5, echo: .3 }); souffle({ type: 'bandpass', f: 5200, f1: 2600, d: .42, v: .3, q: .8 });
              for (let i = 0; i < 18; i++) { const f = hasard(1700, 7200); note({ f, f1: f * .985, d: hasard(.07, .3), v: hasard(.02, .075), dans: Math.pow(Math.random(), 1.8) * .55, att: .002, echo: .35 }); } },
    // Chœur « aaah » : voix de synthèse filtrées comme une bouche ouverte, accord de fa puis de do (le « amen » des églises), harpe et grand écho
    ange() {
      if (!pret()) return;
      const t = ac.currentTime, ech = chapelle(), choeur = ac.createGain(), bouche = ac.createGain(), vib = ac.createOscillator(), prof = ac.createGain(), envoi = ac.createGain();
      choeur.gain.value = .62; envoi.gain.value = .75; choeur.connect(sortie); choeur.connect(envoi); envoi.connect(ech);
      [[760, 6, 1], [1180, 8, .55], [2850, 9, .20], [330, 1.2, .42]].forEach(([f, q, v]) => { const b = ac.createBiquadFilter(), g = ac.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = v; bouche.connect(b); b.connect(g); g.connect(choeur); });
      vib.frequency.value = 5.1; prof.gain.setValueAtTime(0, t); prof.gain.linearRampToValueAtTime(9, t + 1.8); vib.connect(prof); vib.start(t); vib.stop(t + 9);
      [[[174.6, 261.6, 349.2, 440, 523.3], 0, 3.3], [[130.8, 261.6, 329.6, 392, 523.3, 659.3], 2.7, 5.6]].forEach(([accord, dans, duree]) => accord.forEach((f, i) => [-8, 0, 9].forEach(cents => {
        const o = ac.createOscillator(), g = ac.createGain(), a = t + dans, z = a + duree; o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = cents + hasard(-2, 2); prof.connect(o.detune);
        g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(.15 / (1 + i * .12), a + 1.1); g.gain.setValueAtTime(.15 / (1 + i * .12), z - 1.7); g.gain.linearRampToValueAtTime(0, z);
        o.connect(g); g.connect(bouche); o.start(a); o.stop(z + .05);
      })));
      const pince = (f, dans, v) => { const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain(), a = t + dans; o.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 2; g2.gain.value = .3;
        g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(v, a + .006); g.gain.exponentialRampToValueAtTime(.0001, a + 1.5); o.connect(g); o2.connect(g2); g2.connect(g); g.connect(sortie); const e = ac.createGain(); e.gain.value = .6; g.connect(e); e.connect(ech); o.start(a); o2.start(a); o.stop(a + 1.6); o2.stop(a + 1.6); };
      [349, 440, 523, 698, 880, 1047, 1397].forEach((f, i) => pince(f, .7 + i * .15, .10));
      [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => pince(f, 2.95 + i * .12, .11));
    },
    aureole() { cloche(1568, .16, 2.2); cloche(2093, .13, 2.4, .12); cloche(3136, .06, 2, .22); },
    impactPhoto(k) { note({ f: 150 - 6 * k, f1: 46, d: .24, v: .55 }); note({ type: 'triangle', f: 330, f1: 110, d: .09, v: .22 }); souffle({ f: 1500, f1: 200, d: .16, v: .34 }); },
    titre() { note({ f: 110, f1: 40, d: .9, v: .7 }); [392, 523, 659, 784, 1047].forEach((f, i) => cloche(f, .12, 1.8, i * .04)); },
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
let reflet = null, corps = null, clics = 0, rangCadeau = 0;           // corps : la boîte ouverte, sans couvercle
const boite = { visible: false, t: 0, montre: 0, o: 0, vo: 0, r: 0, vr: 0, y: 0, vy: 0, e: 0, ve: 0, sursaut: 0, charge: 0, enCharge: false, repos: 0, pouls: 0,
  ouverte: false, dy: 0, vdy: 0, dyBut: 0, nait: 1, eclat: 1, eclatBut: 1 };      // dy : descente, nait : 0 → 1 quand il sort de la lumière, eclat : force de la lumière

function imageProche(i) {         // si une image n'a pas pu être chargée, on prend la plus proche
  for (let d = 0; d < BOITE.images; d++) { if (images[i - d]) return images[i - d]; if (images[i + d]) return images[i + d]; }
  return null;
}
// D'où sort la lumière : au début de la fente (face avant droite, en biais), puis du milieu de la boîte ouverte
function foyer(ouverture) { const m = 1 - doux(ouverture * 1.2); return { x: .107 * m, y: BOITE.fente - BOITE.sol + .042 * m, a: -.18 * m }; }

// Départ vif, léger dépassement, puis arrêt
const elan = x => { x = borne(x, 0, 1) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };

function bougeBoite(dt) {
  const b = boite, u = vue.u;
  b.t += dt; b.montre = Math.min(1, b.montre + dt / 1.2); b.sursaut *= Math.exp(-dt * 7); b.repos += dt;
  let but = b.ouverte ? 1.25 : Math.round(clics / APPUIS_PAR_CADEAU * BOITE.plein) / BOITE.plein;      // au repos on tombe pile sur une image, donc bien nette
  b.eclat += (b.eclatBut - b.eclat) * Math.min(1, dt * 3.2);
  if (b.enCharge) { b.charge = Math.min(1, b.charge + dt / 1.05); but = 1 + .25 * doux(b.charge); b.vr += hasard(-1, 1) * 90 * b.charge * dt; }
  else b.charge = Math.max(0, b.charge - dt * 1.7);
  if (b.nait < 1) { b.nait = Math.min(1, b.nait + dt / .9); if (b.nait === 1) atterrit(); }
  const n = Math.max(1, Math.ceil(dt / .004)), h = dt / n;
  for (let i = 0; i < n; i++) {
    b.vo += ((but - b.o) * 260 - b.vo * 14) * h; b.o += b.vo * h; if (b.o < 0) { b.o = 0; b.vo *= -.35; }      // couvercle (ressort)
    b.vdy += ((b.dyBut - b.dy) * 46 - b.vdy * 13.5) * h; b.dy += b.vdy * h;                                      // descente et remontée
    b.vr += (-b.r * 1500 - b.vr * 12) * h; b.r += b.vr * h;                                                     // balancement
    b.ve += (-b.e * 1900 - b.ve * 19) * h; b.e += b.ve * h;                                                     // écrasement
    b.vy += 2700 * u * h; b.y += b.vy * h; if (b.y > 0) { b.y = 0; b.vy = b.vy > 170 * u ? -b.vy * .33 : 0; }   // petit saut
  }
  if (etat !== 'cadeau') return;
  if (clics === 0 && b.montre === 1) { b.pouls += dt; if (b.pouls > 1.9) { b.pouls = 0; const F = vue.H * TAILLE_BOITE; anneau(fx, vue.L / 2, vue.H * SOL - F * .3, F * .16, F * .95, .34, 1.25); } }
  if (b.repos > 3.6 && b.montre === 1) { b.repos = 0; b.vr += PLUS_OU_MOINS() * 1.5; b.vo += 1.1; b.vy = -95 * u; }     // il gigote tout seul
}

// Les lueurs (floues) vont sur le canvas du fond, moins fin donc plus rapide ; le cadeau va sur celui du dessus, à la résolution de l'écran
function dessineBoite() {
  const b = boite, { L, H, u } = vue, F = H * TAILLE_BOITE, cx = L / 2, ne = elan(b.nait), sol = H * (SOL + b.dy - .43 * (1 - ne)), vu = doux(b.montre) * (1 - doux((b.dy - .42) / .4)), ec = vu * b.eclat;
  const o = borne(b.o, 0, (BOITE.images - 1) / BOITE.plein), l = Math.min(1, o), foy = foyer(l), xf = foy.x * F, yf = foy.y * F, ch = doux(b.charge), respire = .5 + .5 * Math.sin(b.t * 1.6);
  const tx = ch * hasard(-6, 6) * u, ty = ch * hasard(-4, 4) * u, zoom = (1 - .07 * ch) * Math.max(.02, ne);      // il se ramasse avant d'éclater
  const debut = E => { E.sale = true; const c = E.c; c.save(); c.translate(cx + tx, sol + ty); c.scale(zoom, zoom); return c; };      // origine : milieu du cadeau, au sol
  const fin = E => { E.c.restore(); E.c.globalAlpha = 1; E.c.globalCompositeOperation = 'source-over'; };
  const lueur = (c, img, y, w, h, al) => { if (al > .004) { c.globalAlpha = Math.min(1, al); c.drawImage(img, -w / 2, y - h / 2, w, h); } };

  const f = debut(fond); f.globalCompositeOperation = 'lighter';
  lueur(f, HALO, -.42 * F, F * 2.1, F * 1.6, ec * (.13 + .03 * respire + .40 * l + .10 * b.sursaut * l + .3 * ch));
  const rayons = ec * doux((l - .06) / .9) * .62 + ch * .4, T = F * (2.1 + .9 * ch);
  if (rayons > .01) for (const s of [1, -1]) {
    f.save(); f.translate(xf, yf); f.rotate(b.t * .07 * s + s); lueur(f, RAYONS, 0, T, T, rayons * (.75 + .25 * Math.sin(b.t * 2.3 + s))); f.restore();
  }
  lueur(f, HALO, -.01 * F, F * 1.9, F * .40, ec * (.20 + .34 * l + .2 * ch));                      // flaque de lumière au sol
  fin(fond);

  const c = debut(fx), pivot = Math.tanh(b.r * 14) * .19 * F;
  const pose = sens => { c.translate(pivot, b.y * sens); c.rotate(b.r * sens); c.translate(-pivot, 0); c.scale(1 - b.e * .6, 1 + b.e); };
  if (reflet) { c.save(); pose(-1); c.globalAlpha = vu * .62 * doux((b.nait - .7) / .3); c.drawImage(reflet, (BOITE.refletX - BOITE.cx) * F, (BOITE.refletY - BOITE.sol) * F, BOITE.refletW * F, BOITE.refletH * F); c.restore(); }
  pose(1);
  // Une seule image au repos ; pendant le mouvement, fondu très bref entre deux images voisines
  const pos = borne(o * BOITE.plein, 0, BOITE.images - 1), i = Math.floor(pos), m = doux((pos - i - .3) / .4);
  const image = (n, al) => { const im = b.ouverte && corps || imageProche(n); if (im) { c.globalAlpha = al; c.drawImage(im, (BOITE.x - BOITE.cx) * F, (BOITE.y - BOITE.sol) * F, BOITE.w * F, BOITE.h * F); } };
  if (m < 1 || b.ouverte) image(i, vu);
  if (m > 0 && !b.ouverte) image(i + 1, vu * m);
  // Lumière qui s'échappe de la fente
  c.globalCompositeOperation = 'lighter';
  const k = ec * doux(o * 2.6);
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
  const p = clics / APPUIS_PAR_CADEAU, sens = pt.x < vue.L / 2 ? 1 : -1;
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
  const { phrases } = CADEAUX[rangCadeau];
  if (clics >= APPUIS_PAR_CADEAU) ouvre(); else if (phrases[clics]) montrePhrase(phrases[clics]);
}

function ouvre() {
  passe('ouverture'); cachePhrase(300);
  boite.enCharge = true; son.charge();
  plusTard(720, decapsule);
}
// Le couvercle saute, la lumière jaillit, puis la question sort de la boîte
function decapsule() {
  const { L, H, u } = vue, F = H * TAILLE_BOITE, b = boite, x = L / 2, y = H * SOL + (BOITE.fente - BOITE.sol) * F, yc = H * SOL + (.27 - BOITE.sol) * F;
  b.enCharge = false; b.ouverte = true; b.o = 1.25; b.vo = 0; b.ve = -4; b.sursaut = 1;
  son.couvercle(); eclair(.6, 650); tremble(9, 420);
  fx.ajoute({ pl: PLANCHES.couvercle, x, y: yc, s: F * PLANCHES.couvercle.ech, vx: hasard(120, 240) * PLUS_OU_MOINS() * u, vy: -1250 * u, g: 900 * u, va: .3, f: 0, vf: 26, gr: 1.1, vie: 1.1, fin: .1 });
  anneau(fx, x, y, F * .3, F * 2.4, .7, .7);
  for (let i = 0; i < 64; i++) { const a = -Math.PI / 2 + hasard(-.75, .75), v = hasard(350, 1500) * u; confetti(fx, METAL, x + hasard(-.2, .2) * F, y, Math.cos(a) * v, Math.sin(a) * v); }
  etincelles(fx, x, y, 60, 1150, -Math.PI / 2, 1, { fr: 2 });
  plusTard(320, () => { b.dyBut = DESCENTE; });
  plusTard(900, poseQuestion);
}
function explose() {
  const { L, H, u } = vue, F = H * TAILLE_BOITE, x = L / 2, y = H * SOL - .42 * F;
  boite.visible = false; aRedimensionner = true;
  fx.p.forEach(q => { if (q.img === plumeImg) q.vie = Math.min(q.vie, q.age + .25); });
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
  plusTard(170, partir);
  plusTard(3000, () => { images.forEach(im => im && im.close && im.close()); images.fill(null); reflet = corps = null; });      // libère la mémoire
}

/* =====================================================================
   LE QUIZ : une question sort de chaque cadeau
   ===================================================================== */
let restantes = 0, entieres = 0, ailes = [], plumeImg = null, orbe = null;
function cree(parent, balise, nom, texte) { const el = document.createElement(balise); if (nom) el.className = nom; if (texte) el.textContent = texte; parent.appendChild(el); return el; }
const insecable = t => t.replace(/ ([?!:»])/g, '\u00a0$1');

function poseQuestion() {
  const q = CADEAUX[rangCadeau], { L, H } = vue;
  calme = false; quiz.textContent = ''; restantes = entieres = q.reponses.length;      // pas encore touchées / pas encore brisées
  const titreQ = cree(quiz, 'h2', '', insecable(q.question)), rangee = cree(quiz, 'div', 'rangee' + (q.ange ? ' noms' : ''));
  titreQ.animate([{ opacity: 0, transform: 'translateY(1.2em) scale(.86)' }, { opacity: 1, transform: 'none' }], { duration: 650, delay: 120, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'backwards' });
  q.reponses.forEach((r, i) => {
    const place = cree(rangee, 'div', 'place'), b = cree(place, 'button', 'reponse'); b.type = 'button'; b.reponse = r; cree(b, 'span', '', r.texte);
    place.style.animationDelay = -i * 1.3 + 's';
    const c = centreDe(b), sens = i % 2 ? 1 : -1;                       // chaque carte jaillit de l'ouverture du cadeau
    b.animate([{ transform: `translate(${L / 2 - c.x}px,${H * BOUCHE - c.y}px) rotate(${sens * 50}deg) scale(.05)`, opacity: 0 }, { opacity: 1, offset: .2 },
               { transform: `translate(0px,${-.035 * H}px) rotate(${-sens * 3}deg) scale(1.05)`, offset: .68, easing: 'ease-in-out' }, { transform: 'none', opacity: 1 }],
      { duration: 820, delay: 260 + i * 110, easing: 'cubic-bezier(.15,.75,.35,1)', fill: 'backwards' });
    plusTard(260 + i * 110, () => son.carte(i));
  });
  plusTard(1500, () => passe('quiz'));                                  // pas avant que les cartes soient en place
}
// S'il tape encore à toute vitesse quand les cartes arrivent, on attend une petite pause avant d'accepter une réponse
let calme = false, dernierAppui = 0;
app.addEventListener('pointerdown', () => { const t = performance.now(); if (etat === 'quiz' && t - dernierAppui > 450) calme = true; dernierAppui = t; }, true);
function secoueCarte(b, ms) { const x = vue.u; b.animate([0, -9, 8, -7, 6, -3, 0].map(d => ({ transform: `translateX(${d * x}px) rotate(${d * .12}deg)` })), { duration: ms, easing: 'linear' }); }

quiz.addEventListener('click', e => {
  const b = e.target.closest('.reponse');
  if (!b || etat !== 'quiz' || !calme || b.faux) return;
  if (b.reponse.oui) return CADEAUX[rangCadeau].ange ? envolAnge(b) : bonneReponse(b);
  b.faux = true; classe(b, 'faux', true); son.faux();
  if (CADEAUX[rangCadeau].ange) tombe(b); else retourne(b);
});
// Mauvaise réponse : la carte tremble, vire au rouge et se retourne sur sa réplique
function retourne(b) {
  secoueCarte(b, 380);
  plusTard(430, () => b.animate([{ transform: 'perspective(900px) rotateY(0deg)' }, { transform: 'perspective(900px) rotateY(90deg)' }], { duration: 170, easing: 'ease-in', fill: 'forwards' }));
  plusTard(600, () => {
    b.textContent = ''; cree(b, 's', '', b.reponse.texte); cree(b, 'em', '', b.reponse.non); b.getAnimations().forEach(a => a.cancel());
    b.animate([{ transform: 'perspective(900px) rotateY(-90deg)' }, { transform: 'perspective(900px) rotateY(12deg)', offset: .7 }, { transform: 'perspective(900px) rotateY(0deg)' }], { duration: 330, easing: 'ease-out' });
  });
}
// Bonne réponse : la carte passe à l'or, retourne dans la boîte, et le cadeau suivant en sort sous forme de lueur
function bonneReponse(b) {
  const { L, H } = vue; passe('passage'); son.juste(); classe(b, 'juste', true); secoueOr(b);
  b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)', offset: .35 }, { transform: 'scale(1.07)' }], { duration: 520, easing: 'ease-out', fill: 'forwards' });
  plusTard(950, () => {
    quiz.querySelectorAll('h2, .reponse:not(.juste)').forEach(el => el.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.8)' }], { duration: 330, easing: 'ease-in', fill: 'forwards' }));
  });
  plusTard(1250, () => {
    const c = centreDe(b); son.aspire();
    b.animate([{ transform: 'scale(1.07)', opacity: 1 }, { transform: `translate(${(L / 2 - c.x) * .25}px,${-.08 * H}px) scale(.9) rotate(5deg)`, opacity: 1, offset: .4 }, { transform: `translate(${L / 2 - c.x}px,${H * BOUCHE - c.y}px) scale(.04) rotate(200deg)`, opacity: .6 }], { duration: 560, easing: 'ease-in', fill: 'forwards' });
  });
  plusTard(1810, () => { quiz.textContent = ''; boite.ve = -4; boite.sursaut = 1; orbe = { t: 0 }; son.orbe(); etincelles(fx, L / 2, H * BOUCHE, 40, 900, -Math.PI / 2, .8, { fr: 2 }); });
  plusTard(2350, () => { boite.dyBut = .95; });                          // le cadeau vide s'enfonce hors de l'écran
}
function secoueOr(b) { const p = centreDe(b), F = vue.H; anneau(fx, p.x, p.y, F * .3, F * 1.3, .8, .7); etincelles(fx, p.x, p.y, 46, 1000, 0, Math.PI, { fr: 2.2 }); for (let i = 0; i < 30; i++) { const a = hasard(0, 6.28), v = hasard(400, 1200) * vue.u; confetti(fx, METAL, p.x, p.y, Math.cos(a) * v, Math.sin(a) * v - 200 * vue.u); } }

const DUREE_ORBE = 1.75;
function dessineOrbe(dt) {
  if (!orbe) return;
  orbe.t += dt;
  const { L, H, u } = vue, k = Math.min(1, orbe.t / DUREE_ORBE), m = 1 - Math.pow(1 - k, 2.4), c = fx.c;
  const x = L / 2 + Math.sin(k * 7) * .045 * L * (1 - k), y = H * (BOUCHE + (SOL - .43 - BOUCHE) * m), t = H * (.10 + .34 * m) * (1 + .07 * Math.sin(orbe.t * 17));
  const halo = (img, w, h, al, a) => { c.save(); c.translate(x, y); c.rotate(a || 0); c.globalAlpha = Math.min(1, al); c.drawImage(img, -w / 2, -h / 2, w, h); c.restore(); };
  fx.sale = true; c.globalCompositeOperation = 'lighter';
  halo(RAYONS, t * 4.6, t * 4.6, .9 * doux(k * 2), orbe.t * .9); halo(HALO, t * 3.4, t * 3.4, .75); halo(COEUR, t * 1.5, t * 1.5, 1); halo(COEUR, t * 4.4, t * .10, .7);
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  if (Math.random() < dt * 45) etincelles(fx, x, y, 2, 260, Math.PI / 2, 1.4, { g: 220 * u });
  if (k === 1) { orbe = null; naissance(x, y); }
}
function naissance(x, y) {
  const b = boite, F = vue.H * TAILLE_BOITE;
  rangCadeau++; clics = 0;
  Object.assign(b, { ouverte: false, o: 0, vo: 0, r: 0, vr: 0, y: 0, vy: 0, e: 0, ve: 0, sursaut: 0, charge: 0, dy: 0, vdy: 0, dyBut: 0, nait: 0, montre: 1, repos: 0, pouls: 0 });
  son.nait(); eclair(.75, 700); anneau(fx, x, y, F * .2, F * 2.2, .9, .7); etincelles(fx, x, y, 70, 1100, 0, Math.PI, { fr: 2.2 });
  for (let i = 0; i < 40; i++) { const a = hasard(0, 6.28), v = hasard(300, 1300) * vue.u; confetti(fx, METAL, x, y, Math.cos(a) * v, Math.sin(a) * v - 150 * vue.u); }
}
function atterrit() {
  const { L, H, u } = vue;
  boite.ve = -5; boite.vr = hasard(1, 2) * PLUS_OU_MOINS(); son.pose(); tremble(5, 260);
  for (let i = 0; i < 18; i++) fx.ajoute({ img: POUDRE, x: L / 2 + hasard(-.26, .26) * H, y: H * SOL, vx: hasard(-260, 260) * u, vy: hasard(-90, -10) * u, g: 120 * u, fr: 2.8, s: hasard(10, 22) * u, s1: hasard(34, 70) * u, al: .35, vie: hasard(.5, .9), fin: .8 });
  const r = rangCadeau; passe('cadeau');
  plusTard(2600, () => { if (etat === 'cadeau' && clics === 0 && rangCadeau === r) classe(invite, 'vu', true); });
}

/* ---------- 3e question : chaque réponse se décroche, tombe et se brise ---------- */
function tombe(b) {
  const place = b.parentElement, w = b.offsetWidth, h = b.offsetHeight;
  secoueCarte(b, 300); restantes--; b.style.pointerEvents = 'none';      // en tombant, elle ne doit pas prendre l'appui destiné à sa voisine
  if (!restantes) passe('attente');
  plusTard(300, () => {
    place.style.animationPlayState = 'paused'; place.style.zIndex = 5;
    const c = centreDe(b), k = chute(w, h, c.x, c.y, 0, c.x < vue.L / 2 ? 1 : -1, vue.H, 2600 * vue.u), n = Math.round(k.choc * 60), ms = n * 1000 / 60, { dx, dy, a } = k.pose;
    son.decroche();
    b.animate([...k.pos.slice(0, n), { transform: `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) rotate(${a.toFixed(4)}rad)` }], { duration: ms, fill: 'forwards' });
    plusTard(ms, () => { b.style.visibility = 'hidden'; brise(b, w, h, c, k.pose); if (!--entieres) plusTard(1500, arriveeAnge); });
  });
}
// La carte éclate : on la découpe en triangles, chacun vole, rebondit et disparaît
function brise(b, w, h, c0, { dx, dy, a }) {
  const { H, u } = vue, X = 4, Y = 3, pts = [], co = Math.cos(a), si = Math.sin(a), g = 2300 * u, dt = 1 / 30, xChoc = c0.x + dx;
  son.casse(); tremble(8, 300);
  for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) pts.push([(i + (i && i < X ? hasard(-.33, .33) : 0)) / X * w, (j + (j && j < Y ? hasard(-.33, .33) : 0)) / Y * h]);
  const eclats = [];
  for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const [p, q, r, s] = [pts[j * (X + 1) + i], pts[j * (X + 1) + i + 1], pts[(j + 1) * (X + 1) + i + 1], pts[(j + 1) * (X + 1) + i]]; if (Math.random() < .5) eclats.push([p, q, r], [p, r, s]); else eclats.push([p, q, s], [q, r, s]); }
  for (const tri of eclats) {
    const mx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, my = (tri[0][1] + tri[1][1] + tri[2][1]) / 3, lx = mx - w / 2, ly = my - h / 2, el = b.cloneNode(true);
    el.className = 'reponse faux eclat'; el.style.cssText = `left:${c0.x - w / 2}px;top:${c0.y - h / 2}px;width:${w}px;height:${h}px;transform-origin:${mx}px ${my}px;clip-path:polygon(${tri.map(p => p.map(v => v.toFixed(1) + 'px').join(' ')).join(',')});--l:${hasard(-.1, .4).toFixed(2)}`;
    quiz.appendChild(el);
    let x = dx + co * lx - si * ly - lx, y = dy + si * lx + co * ly - ly, r = a, rebonds = 0;      // position de départ : là où la carte a touché le sol
    let vx = (c0.x + lx + x - xChoc) * hasard(2, 5) + hasard(-190, 190) * u, vy = -hasard(140, 760) * u, vr = hasard(-11, 11); const cles = [];
    for (let t = 0; t < 1.35; t += dt) {
      cles.push({ transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(3)}rad)`, opacity: t < .95 ? 1 : Math.max(0, 1 - (t - .95) / .38) });
      vy += g * dt; x += vx * dt; y += vy * dt; r += vr * dt;
      if (c0.y + ly + y > H - 5 * u && vy > 0) { y = H - 5 * u - c0.y - ly; vy *= rebonds++ < 2 ? -.36 : 0; vx *= .6; vr *= .45; }
    }
    el.animate(cles, { duration: 1350, fill: 'forwards' });
  }
  const morceaux = [...quiz.querySelectorAll('.eclat')].slice(-eclats.length); plusTard(1400, () => morceaux.forEach(m => m.remove()));
}

/* ---------- La bonne réponse arrive avec des ailes ---------- */
const MONTEE = 4300;
function arriveeAnge() {
  const q = CADEAUX[rangCadeau], { H, L, u } = vue; quiz.querySelector('.rangee').remove();
  cree(quiz, 'div', 'faisceau').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1600, fill: 'backwards' });
  const vol = cree(quiz, 'div', 'ange'), corpsAnge = cree(vol, 'div', 'flotte');
  ['aile g', 'aile d'].forEach((n, i) => { const a = cree(cree(corpsAnge, 'div', n), 'div', 'bat'); if (ailes[i]) a.appendChild(ailes[i]); });
  const aur = cree(corpsAnge, 'i', 'aureole'), b = cree(corpsAnge, 'button', 'reponse ailee'); b.type = 'button'; b.reponse = { texte: q.ange, oui: true }; cree(b, 'span', '', q.ange);
  boite.eclatBut = 1.35; son.ange(); quiz.classList.add('ciel');
  vol.animate([{ transform: `translateY(${1.05 * H}px) scale(.8)` }, { transform: `translateY(${.30 * H}px) scale(.94)`, offset: .52 }, { transform: 'none' }], { duration: MONTEE, easing: 'cubic-bezier(.25,.4,.3,1)', fill: 'backwards' });
  aur.animate([{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1.35)', offset: .6 }, { opacity: 1, transform: 'none' }], { duration: 650, delay: MONTEE - 750, easing: 'ease-out', fill: 'backwards' });
  plusTard(MONTEE - 650, () => { son.aureole(); const p = centreDe(aur); etincelles(fx, p.x, p.y, 30, 420, 0, Math.PI); });
  for (let i = 0; i < 15; i++) plusTard(500 + i * 400, () => { if (plumeImg && (etat === 'attente' || etat === 'quiz')) fx.ajoute({ img: plumeImg, ap: .287, x: hasard(.08, .92) * L, y: -25 * u, vy: 34 * u, g: 60 * u, fr: 1.1, a: hasard(-.6, .6), va: hasard(-.5, .5), bal: hasard(40, 85) * u, balF: hasard(1.1, 2), balP: hasard(0, 6.28), s: hasard(46, 84) * u, vie: 9, fin: .1, al: .95 }); });
  plusTard(MONTEE - 200, () => { passe('quiz'); classe(b, 'prete', true); });
}
function envolAnge(b) {
  const { H } = vue, vol = quiz.querySelector('.ange'); passe('ouverture'); classe(b, 'juste', true); classe(b, 'prete', false); son.juste(); secoueOr(b); classe(quiz, 'ciel', false);
  quiz.querySelectorAll('h2, .faisceau').forEach(el => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' }));
  vol.animate([{ transform: 'none' }, { transform: `translateY(${.07 * H}px) scale(.96)`, offset: .3, easing: 'cubic-bezier(.5,0,.8,.5)' }, { transform: `translateY(${-1.15 * H}px) scale(.9)` }], { duration: 1150, delay: 350, easing: 'ease-out', fill: 'forwards' });
  plusTard(650, () => { boite.eclatBut = 1; boite.dyBut = 0; son.envol(); });
  plusTard(1250, () => { boite.enCharge = true; son.charge(); });
  plusTard(1500, () => { quiz.textContent = ''; });
  plusTard(2310, explose);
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
// Les photos s'envolent du cadeau, sortent par le haut de l'écran, puis retombent une à une à leur place
const RETOUR = 2050, CADENCE = 340, CHUTE = 440;
function partir() {
  const { L, H } = vue;
  classe(scene, 'parti', true);
  cartes = cartesGrece || creeCartes(PHOTOS_GRECE, 'grece'); photosEl.textContent = '';
  classe(scene, 'envol', true); plusTard(RETOUR - 30, () => classe(scene, 'envol', false));      // devant tout le reste pendant l'envol
  for (const c of cartes) {
    const dx = (50 - c.x) / 100 * L, dy = (46 - c.y) / 100 * H, haut = -(c.y / 100 + .55) * H, cote = ((c.rang % 4) - 1.5) * .17 * L + hasard(-.04, .04) * L;
    c.el.style.zIndex = c.rang; photosEl.appendChild(c.el);
    c.vol = c.el.animate([{ transform: `translate(${dx}px,${dy}px) rotate(0deg) scale(.06)`, opacity: 0 }, { opacity: 1, offset: .12 },
      { transform: `translate(${dx + cote}px,${haut}px) rotate(${hasard(150, 330) * PLUS_OU_MOINS()}deg) scale(1)`, opacity: 1 }], { duration: hasard(950, 1150), delay: 130 + (c.rang - 1) * 95, easing: 'cubic-bezier(.3,.5,.7,.9)', fill: 'both' });
    plusTard(RETOUR + (c.rang - 1) * CADENCE, () => retombe(c));
  }
  son.envol();
  const fini = RETOUR + (cartes.length - 1) * CADENCE + CHUTE + 260;
  bloc.animate([{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'scale(.985)', opacity: 1, offset: .62 }, { transform: 'scale(1)', opacity: 1 }], { duration: 950, delay: fini, easing: 'cubic-bezier(.16,.8,.3,1)', fill: 'backwards' });
  sejour.querySelectorAll('i').forEach((el, i) => el.animate([{ transform: `scaleX(0)` }, { transform: `scaleX(${i ? -1 : 1})` }], { duration: 800, delay: fini + 630, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }));
  plusTard(fini - 150, () => classe(scene, 'sombre', true));            // les photos s'assombrissent un peu derrière le titre
  plusTard(fini + 250, () => { son.titre(); fx.ajoute({ lum: 1, img: COEUR, x: vue.L / 2, y: vue.H * .53, s: vue.H * .6, s1: vue.L * 1.25, ap: .05, al: .8, vie: 1, fin: .9 }); });
  plusTard(fini + 1700, () => { classe(placeBouton, 'vu', true); passe('voyage'); });
}
function retombe(c) {
  const { L, H, u } = vue, s = PLUS_OU_MOINS(), T = CHUTE / .56, haut = -(c.y / 100 + .45) * H, x = hasard(-.05, .05) * L;
  c.vol.cancel();
  c.el.animate([
    { transform: `translate(${x}px,${haut}px) rotate(${c.r + 26 * s}deg) scale(1.22)`, easing: 'cubic-bezier(.45,.05,.85,.6)' },
    { transform: `translate(0px,${.014 * H}px) rotate(${c.r - 1.6 * s}deg) scale(.985)`, offset: .56, easing: 'ease-out' },
    { transform: `translate(0px,${-.024 * H}px) rotate(${c.r + 1.5 * s}deg) scale(1.012)`, offset: .72, easing: 'ease-in' },
    { transform: `translate(0px,${.004 * H}px) rotate(${c.r - .4 * s}deg) scale(1)`, offset: .87 },
    { transform: `translate(0px,0px) rotate(${c.r}deg) scale(1)` }], { duration: T });
  plusTard(CHUTE, () => {
    const px = c.x / 100 * L, py = Math.min(H - 4 * u, (c.y + 28) / 100 * H);
    son.impactPhoto(c.rang); tremble(6 + c.rang * .5, 260);
    for (let i = 0; i < 12; i++) fx.ajoute({ img: POUDRE, x: px + hasard(-.13, .13) * L, y: py, vx: hasard(-190, 190) * u, vy: hasard(-120, -5) * u, g: 160 * u, fr: 2.6, s: hasard(9, 20) * u, s1: hasard(26, 56) * u, al: .42, vie: hasard(.4, .8), fin: .8 });
    etincelles(fx, px, py, 6, 380, -Math.PI / 2, 1.3);
  });
}

/* Calcule la chute d'une photo : elle pivote sur le coin encore accroché, lâche, tombe, rebondit sur le bas de l'écran et bascule hors champ */
function chute(w, h, x0, y0, a0, cote, sol, g) {
  const dt = 1 / 60, inertie = (w * w + h * h) / 3, px = cote * w / 2, py = -h / 2, lache = hasard(.5, .8), pos = [];
  let a = a0, va = 0, x = x0, y = y0, vx = 0, vy = 0, libre = false, choc = 0, xChoc = x0, pose = null;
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
      if (!choc && bas > sol) { choc = t; xChoc = x + (s * c > 0 ? 1 : -1) * (Math.abs(c) * w - Math.abs(s) * h) / 2; y -= bas - sol; pose = { dx: x - x0, dy: y - y0, a }; vy *= -.36; vx *= .6; va = -va * .6 - cote * hasard(.3, 1); }
      if (choc && y - (Math.abs(s) * w + Math.abs(c) * h) / 2 > sol + 40) break;
    }
  }
  return { pos, choc, pose, xChoc, duree: pos.length * dt };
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
  classe(titre, 'final', true); classe(scene, 'sombre', true);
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
  suivi(charge('img/cadeau/reflet.webp', true).then(im => { reflet = im; })), suivi(charge('img/cadeau/corps.webp', true).then(im => { corps = im; })),
  suivi(charge('img/quiz/plume.webp', true).then(im => { plumeImg = im; })), ...[0, 1].map(i => suivi(charge('img/quiz/aile.webp', false).then(im => { ailes[i] = im; }))),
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
  plusTard(1500, () => { if (clics === 0 && rangCadeau === 0) classe(invite, 'vu', true); });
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
  if (boite.visible) { bougeBoite(dt); dessineBoite(); dessineOrbe(dt); }
  if (etat === 'fin') pluie(dt);
  bougeMot(dt);
  fond.avance(dt); fond.dessine(); fx.avance(dt); fx.dessine();
}
mesure(); requestAnimationFrame(boucle);

/* ---------- Raccourcis pour tester : #quiz1  #quiz2  #quiz3  #grece  #secoue  #grasse ---------- */
const raccourci = location.hash.slice(1);
if (['quiz1', 'quiz2', 'quiz3', 'grece', 'secoue', 'grasse'].includes(raccourci)) {
  commence = true; classe(racine, 'verrou', true); mesure(); accueil.remove();
  etat = 'raccourci';
  toutPret.then(() => {
    if (/^quiz/.test(raccourci)) { rangCadeau = raccourci[4] - 1; clics = APPUIS_PAR_CADEAU; Object.assign(boite, { visible: true, montre: 1, o: 1 }); aRedimensionner = true; passe('ouverture'); plusTard(300, decapsule); }
    if (raccourci === 'grece') partir();
    if (raccourci === 'secoue') { classe(scene, 'parti', true); classe(scene, 'sombre', true); classe(placeBouton, 'vu', true); appuisBouton = 1; passe('voyage'); }
    if (raccourci === 'grasse') { classe(scene, 'parti', true); finale(); }
  });
}
})();
