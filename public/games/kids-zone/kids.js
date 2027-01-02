/* Nuvsera Kids Zone: shared helpers for the games for ages 3-6. Exposes window.Kids.
 *
 * Child-safety rules this file enforces for every Kids Zone game:
 *  - No network requests except the game's own files from this website (no ads, trackers,
 *    analytics, chat, logins or outside links). Settings and stars live only in localStorage.
 *  - Everything a parent controls (sound, music, language, break reminder, reduced motion,
 *    reset progress, leaving the game) sits behind a parent gate: press and hold for
 *    3 seconds, then answer a simple sum.
 *  - Speech uses the browser's built-in voices (Web Speech API). We prefer voices that run
 *    on the device (voice.localService) so the spoken words are not sent anywhere.
 *  - Sounds and music are made in code with the Web Audio API.
 *
 *   Kids.init({ game: 'bubblo', title: 'Bubblo', mount: document.body, onPause, onResume })
 *   Kids.say('great')          speak a phrase in the chosen language (and return the text)
 *   Kids.sfx.pop()             gentle sound effects: pop, yay, tap, soft, twinkle
 *   Kids.music.start()/stop()  calm background music (only when the parent left it on)
 *   Kids.confetti(x, y)        confetti and stars from a screen point
 *   Kids.progress / Kids.saveProgress()   this game's stars and unlocked levels
 */
(function () {
  'use strict';
  var LANGS = { en: 'English', hi: 'हिन्दी', bn: 'বাংলা' };
  var VOICE_LANG = { en: ['en-IN', 'en-GB', 'en-US', 'en'], hi: ['hi-IN', 'hi'], bn: ['bn-IN', 'bn-BD', 'bn'] };
  // Short phrases in each language. {n} is a number, spoken as a word.
  var PHRASES = {
    en: {
      hello: 'Hi! I am Bubblo!', tapPlay: 'Tap to play!', pop: 'Pop {n} bubbles!', pop1: 'Pop one bubble!', find: 'Find the bubble with {n} friends!', find1: 'Find the bubble with one friend!',
      great: ['Great job!', 'Well done!', 'You did it!', 'Super!', 'Yay!'], star: 'You got a star!', tryAgain: 'Try again!', countWithMe: 'Count with me!', thisOne: 'This one!',
      breakTime: 'Time for a break! Let\u2019s rest our eyes.', bye: 'Bye bye!', next: 'Here we go!', choose: 'Pick a bubble!',
      nums: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'],
    },
    hi: {
      hello: 'नमस्ते! मैं बबलो हूँ!', tapPlay: 'खेलने के लिए छुओ!', pop: '{n} बुलबुले फोड़ो!', pop1: 'एक बुलबुला फोड़ो!', find: '{n} दोस्तों वाला बुलबुला ढूँढो!', find1: 'एक दोस्त वाला बुलबुला ढूँढो!',
      great: ['शाबाश!', 'बहुत बढ़िया!', 'तुमने कर दिखाया!', 'वाह!'], star: 'तुम्हें एक तारा मिला!', tryAgain: 'फिर से कोशिश करो!', countWithMe: 'मेरे साथ गिनो!', thisOne: 'यह वाला!',
      breakTime: 'अब थोड़ा आराम करो!', bye: 'फिर मिलेंगे!', next: 'चलो!', choose: 'एक बुलबुला चुनो!',
      nums: ['शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस'],
    },
    bn: {
      hello: 'হ্যালো! আমি বাবলো!', tapPlay: 'খেলতে ছোঁও!', pop: '{n}টা বুদবুদ ফাটাও!', pop1: 'একটা বুদবুদ ফাটাও!', find: '{n}জন বন্ধুর বুদবুদটা খোঁজো!', find1: 'একজন বন্ধুর বুদবুদটা খোঁজো!',
      great: ['দারুণ!', 'খুব ভালো!', 'তুমি পেরেছ!', 'বাহ!'], star: 'তুমি একটা তারা পেয়েছ!', tryAgain: 'আবার চেষ্টা করো!', countWithMe: 'আমার সাথে গোনো!', thisOne: 'এইটা!',
      breakTime: 'এবার একটু বিশ্রাম নাও!', bye: 'আবার দেখা হবে!', next: 'চলো!', choose: 'একটা বুদবুদ বেছে নাও!',
      nums: ['শূন্য', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়', 'দশ'],
    },
  };

  var DEF = { sound: true, music: true, voice: true, lang: 'en', breakMin: 0, reduced: false };
  var K = { settings: {}, progress: {}, game: 'kids', playMs: 0 };
  function load(key, d) { try { var v = JSON.parse(localStorage.getItem(key) || 'null'); return v && typeof v === 'object' ? v : d; } catch (e) { return d; } }
  function store(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }
  K.settings = Object.assign({}, DEF, load('kids.settings', {}));
  if (!LANGS[K.settings.lang]) K.settings.lang = 'en';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches && load('kids.settings', null) === null) K.settings.reduced = true;
  K.saveSettings = function () { store('kids.settings', K.settings); };
  K.saveProgress = function () { store('kids.progress.' + K.game, K.progress); };

  // ------------------------------------------------------------ speech
  var voices = [];
  function pickVoices() { voices = window.speechSynthesis ? speechSynthesis.getVoices() : []; }
  if (window.speechSynthesis) { pickVoices(); speechSynthesis.onvoiceschanged = pickVoices; }
  function voiceFor(lang) {
    var want = VOICE_LANG[lang] || VOICE_LANG.en, best = null;
    for (var i = 0; i < want.length && !best; i++) {
      var w = want[i].toLowerCase();
      var list = voices.filter(function (v) { return v.lang && v.lang.toLowerCase().replace('_', '-').indexOf(w) === 0; });
      // Prefer on-device voices so the words are not sent to an online speech service.
      best = list.filter(function (v) { return v.localService; })[0] || null;
    }
    return best;
  }
  K.hasVoice = function (lang) { return !!voiceFor(lang || K.settings.lang); };
  K.phrase = function (key, n) {
    var P = PHRASES[K.settings.lang] || PHRASES.en, t = P[key];
    if (t === undefined) t = PHRASES.en[key];
    if (Array.isArray(t)) t = t[Math.floor(Math.random() * t.length)];
    if (key === 'pop' && n === 1) t = P.pop1;
    if (key === 'find' && n === 1) t = P.find1;
    return String(t || '').replace('{n}', n == null ? '' : typeof n === 'number' ? K.num(n) : String(n));
  };
  /** Adds a game's own phrases: { en: {key: text}, hi: {...}, bn: {...} }. English is the fallback. */
  K.addPhrases = function (more) { Object.keys(more).forEach(function (l) { PHRASES[l] = PHRASES[l] || {}; Object.assign(PHRASES[l], more[l]); }); };
  K.lang = function () { return K.settings.lang; };
  K.num = function (n) { var P = PHRASES[K.settings.lang] || PHRASES.en; return P.nums[n] || String(n); };
  /** Speaks a phrase (or plain text) and returns the text. Calls done() when finished. */
  K.say = function (keyOrText, n, done) {
    var text = PHRASES.en[keyOrText] !== undefined ? K.phrase(keyOrText, n) : String(keyOrText);
    if (!K.settings.voice || !window.speechSynthesis) { if (done) setTimeout(done, 600); return text; }
    var v = voiceFor(K.settings.lang);
    if (!v) { if (done) setTimeout(done, 600); return text; }
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.voice = v; u.lang = v.lang; u.rate = 0.9; u.pitch = 1.15; u.volume = 1;
      if (done) { var called = false; var fin = function () { if (!called) { called = true; done(); } }; u.onend = fin; u.onerror = fin; setTimeout(fin, 4000); }
      speechSynthesis.speak(u);
    } catch (e) { if (done) setTimeout(done, 600); }
    return text;
  };
  K.stopVoice = function () { try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} };

  // ------------------------------------------------------------ sound (soft, never scary)
  var AC = null, master = null, musicGain = null;
  function audio() {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return AC; }
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    master = AC.createGain(); master.gain.value = 0.6; master.connect(AC.destination);
    musicGain = AC.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
    return AC;
  }
  K.audio = audio;
  function note(f, t, dur, vol, type, dest) {
    var a = AC, o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  function sfxOn() { return K.settings.sound && audio(); }
  K.sfx = {
    pop: function () { if (!sfxOn()) return; var t = AC.currentTime, o = note(520 + Math.random() * 200, t, 0.12, 0.35); o.frequency.exponentialRampToValueAtTime(1400, t + 0.08); },
    tap: function () { if (!sfxOn()) return; note(660, AC.currentTime, 0.08, 0.15, 'triangle'); },
    soft: function () { if (!sfxOn()) return; var t = AC.currentTime; note(392, t, 0.25, 0.15, 'triangle'); note(330, t + 0.15, 0.3, 0.12, 'triangle'); },
    yay: function () { if (!sfxOn()) return; var t = AC.currentTime; [523, 659, 784, 1047].forEach(function (f, i) { note(f, t + i * 0.09, 0.35, 0.18, 'triangle'); }); },
    twinkle: function () { if (!sfxOn()) return; var t = AC.currentTime; [1319, 1568, 2093].forEach(function (f, i) { note(f, t + i * 0.06, 0.25, 0.07); }); },
    count: function (i) { if (!sfxOn()) return; var scale = [523, 587, 659, 698, 784, 880, 988, 1047, 1175, 1319]; note(scale[Math.min(9, Math.max(0, i - 1))], AC.currentTime, 0.2, 0.18, 'triangle'); },
  };
  // Calm music: a slow pentatonic tune over soft chords, quiet, always in a major key.
  var musicTimer = null;
  K.music = {
    start: function () {
      if (!K.settings.music || !audio() || musicTimer) return;
      musicGain.gain.setTargetAtTime(0.35, AC.currentTime, 1);
      var scale = [262, 294, 330, 392, 440, 523, 587, 659], chords = [[131, 196, 262], [147, 220, 294], [110, 165, 220], [131, 196, 247]], bar = 0;
      var play = function () {
        var t = AC.currentTime + 0.05, ch = chords[bar % chords.length];
        ch.forEach(function (f) { note(f, t, 3.6, 0.03, 'sine', musicGain); });
        for (var i = 0; i < 4; i++) if (Math.random() < 0.8) note(scale[Math.floor(Math.random() * scale.length)], t + i * 0.9, 0.9, 0.05, 'triangle', musicGain);
        bar++;
      };
      play(); musicTimer = setInterval(play, 3600);
    },
    stop: function () { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } if (musicGain) musicGain.gain.setTargetAtTime(0, AC.currentTime, 0.3); },
  };

  // ------------------------------------------------------------ confetti and stars
  var cv, cx, parts = [], raf = 0;
  function confettiLoop() {
    cx.clearRect(0, 0, cv.width, cv.height);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.t += 1 / 60; p.vy += 0.25; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      if (p.t > 2.2 || p.y > cv.height + 40) { parts.splice(i, 1); continue; }
      cx.save(); cx.globalAlpha = Math.max(0, 1 - p.t / 2.2); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c;
      if (p.star) starPath(cx, 0, 0, p.s, p.s * 0.45); else cx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      cx.restore();
    }
    raf = parts.length ? requestAnimationFrame(confettiLoop) : 0;
  }
  function starPath(g, x, y, R, r) { g.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
  K.starPath = starPath;
  K.confetti = function (x, y, n) {
    if (!cv) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== innerWidth * dpr) { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }
    cx.setTransform(1, 0, 0, 1, 0, 0);
    var cols = ['#ffd84d', '#ff8fb1', '#7fd3ff', '#9be58a', '#c7a2ff', '#ffb26b'];
    x = (x == null ? innerWidth / 2 : x) * dpr; y = (y == null ? innerHeight / 2 : y) * dpr;
    n = K.settings.reduced ? 12 : n || 70;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, s = (K.settings.reduced ? 2 : 6 + Math.random() * 8) * dpr;
      parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 6 * dpr, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, s: (8 + Math.random() * 10) * dpr, c: cols[i % cols.length], star: i % 3 === 0, t: 0 });
    }
    if (!raf) raf = requestAnimationFrame(confettiLoop);
  };

  // ------------------------------------------------------------ parent gate and parent panel
  var ui = {};
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var CSS = '\
.kz-parent{position:fixed;right:max(12px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));z-index:40;width:64px;height:64px;border-radius:50%;border:3px solid rgba(255,255,255,.85);background:rgba(40,70,120,.35);color:#fff;font-size:26px;display:grid;place-items:center;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none;padding:0}\
.kz-parent svg{position:absolute;inset:-3px;width:70px;height:70px;transform:rotate(-90deg)}\
.kz-parent circle{fill:none;stroke:#ffd84d;stroke-width:6;stroke-dasharray:201;stroke-dashoffset:201}\
.kz-hold{position:fixed;right:84px;top:26px;z-index:40;background:rgba(0,0,0,.55);color:#fff;border-radius:10px;padding:6px 12px;font:600 14px Inter,system-ui,sans-serif;pointer-events:none;opacity:0;transition:opacity .2s}\
.kz-dim{position:fixed;inset:0;z-index:50;background:rgba(20,30,60,.72);display:grid;place-items:center;padding:16px;overflow:auto}\
.kz-card{width:min(520px,100%);background:#fff;color:#1d2a44;border-radius:22px;padding:22px;font:16px/1.45 Inter,system-ui,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.35)}\
.kz-card h2{font:700 24px Inter,system-ui,sans-serif;margin:0 0 6px}\
.kz-card p{margin:6px 0;color:#4b5a75}\
.kz-card button,.kz-card select{font:600 16px Inter,system-ui,sans-serif;min-height:52px;border-radius:14px;border:2px solid #cfd8ea;background:#f3f6fc;color:#1d2a44;padding:0 16px;cursor:pointer}\
.kz-card button[aria-pressed=true]{background:#2f6fe0;border-color:#2f6fe0;color:#fff}\
.kz-card .kz-main{background:#2f6fe0;border-color:#2f6fe0;color:#fff}\
.kz-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px;align-items:center}\
.kz-ans{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:14px}\
.kz-ans button{min-height:80px;font-size:30px}\
.kz-set{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #e6ebf4}\
.kz-break{position:fixed;inset:0;z-index:45;display:grid;place-items:center;text-align:center;background:linear-gradient(#bfe6ff,#ffe9f2);color:#1d2a44;font:700 34px Inter,system-ui,sans-serif}\
.kz-break .kz-wave{font-size:120px;display:inline-block;animation:kzwave 1.6s ease-in-out infinite;transform-origin:70% 80%}\
@keyframes kzwave{0%,100%{transform:rotate(0)}50%{transform:rotate(-14deg)}}\
.kz-reduced .kz-break .kz-wave{animation:none}\
.kz-confetti{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:44}\
';

  /** Press-and-hold for 3 seconds on the lock button, then answer a sum. Calls pass() on success. */
  K.parentGate = function (pass) {
    var a = 3 + Math.floor(Math.random() * 7), b = 2 + Math.floor(Math.random() * 7), sum = a + b;
    var opts = [sum, sum + 1 + Math.floor(Math.random() * 3), Math.max(1, sum - 1 - Math.floor(Math.random() * 3))];
    opts.sort(function () { return Math.random() - 0.5; });
    var dim = el('div', 'kz-dim'), card = el('div', 'kz-card'); dim.setAttribute('role', 'dialog'); dim.setAttribute('aria-label', 'Grown-ups only');
    card.appendChild(el('h2', '', 'Grown-ups only'));
    card.appendChild(el('p', '', 'To open the settings, tap the answer:'));
    card.appendChild(el('p', '', a + ' + ' + b + ' = ?')).style.cssText = 'font:700 40px Inter,system-ui,sans-serif;color:#1d2a44;text-align:center;margin:12px 0';
    var ans = el('div', 'kz-ans');
    opts.forEach(function (v) { var bt = el('button', '', String(v)); bt.onclick = function () { close(); if (v === sum) pass(); else K.sfx.soft(); }; ans.appendChild(bt); });
    card.appendChild(ans);
    var row = el('div', 'kz-row'), cancel = el('button', '', 'Cancel'); cancel.onclick = close; row.appendChild(cancel); card.appendChild(row);
    dim.appendChild(card); document.body.appendChild(dim);
    function close() { dim.remove(); }
  };

  function openPanel() {
    if (K.onPause) K.onPause();
    var s = K.settings, dim = el('div', 'kz-dim'), card = el('div', 'kz-card');
    dim.setAttribute('role', 'dialog'); dim.setAttribute('aria-label', 'Parent settings');
    card.appendChild(el('h2', '', 'Parent settings'));
    card.appendChild(el('p', '', K.title + ' is free, has no ads, purchases, chat or logins, and collects no personal data. Stars are saved only on this device.'));
    function toggle(label, key, after) {
      var r = el('div', 'kz-set'); r.appendChild(el('span', '', label));
      var b = el('button', '', s[key] ? 'On' : 'Off'); b.setAttribute('aria-pressed', !!s[key]);
      b.onclick = function () { s[key] = !s[key]; b.textContent = s[key] ? 'On' : 'Off'; b.setAttribute('aria-pressed', s[key]); K.saveSettings(); after && after(); };
      r.appendChild(b); card.appendChild(r);
    }
    toggle('Sound effects', 'sound');
    toggle('Music', 'music', function () { if (s.music) K.music.start(); else K.music.stop(); });
    toggle('Spoken instructions', 'voice');
    toggle('Reduced motion', 'reduced', function () { document.documentElement.classList.toggle('kz-reduced', s.reduced); K.onSettings && K.onSettings(); });
    var lr = el('div', 'kz-set'); lr.appendChild(el('span', '', 'Language'));
    var ls = el('select'); Object.keys(LANGS).forEach(function (k) { var o = el('option', '', LANGS[k]); o.value = k; if (k === s.lang) o.selected = true; ls.appendChild(o); });
    ls.onchange = function () { s.lang = ls.value; K.saveSettings(); note2.textContent = voiceNote(); K.say('hello'); };
    lr.appendChild(ls); card.appendChild(lr);
    var note2 = el('p', '', voiceNote()); note2.style.fontSize = '13px'; card.appendChild(note2);
    var br = el('div', 'kz-set'); br.appendChild(el('span', '', 'Break reminder'));
    var bs = el('select'); [[0, 'Off'], [15, 'After 15 minutes'], [30, 'After 30 minutes']].forEach(function (o) { var op = el('option', '', o[1]); op.value = o[0]; if (+o[0] === +s.breakMin) op.selected = true; bs.appendChild(op); });
    bs.onchange = function () { s.breakMin = +bs.value; K.playMs = 0; K.saveSettings(); };
    br.appendChild(bs); card.appendChild(br);
    var row = el('div', 'kz-row');
    var done = el('button', 'kz-main', 'Back to the game'); done.onclick = close;
    var reset = el('button', '', 'Reset stars');
    reset.onclick = function () { if (reset.dataset.sure) { K.progress = {}; K.saveProgress(); reset.textContent = 'Stars reset'; K.onReset && K.onReset(); } else { reset.dataset.sure = '1'; reset.textContent = 'Tap again to reset'; } };
    var exit = el('button', '', K.game === 'hub' ? 'Leave the Kids Zone' : 'Back to the Kids Zone');
    exit.onclick = function () {
      if (K.game !== 'hub') { location.href = '/games/kids-zone'; return; }
      // On the portal's game page the Kids Zone sits in a frame: leave the whole page, not just the frame.
      var top = window; try { if (window.top && window.top.location.origin === location.origin) top = window.top; } catch (e) {}
      top.location.href = '/games';
    };
    row.appendChild(done); if (K.game !== 'hub') row.appendChild(reset); row.appendChild(exit); card.appendChild(row);
    dim.appendChild(card); document.body.appendChild(dim);
    function close() { dim.remove(); if (K.onResume) K.onResume(); }
  }
  function voiceNote() {
    if (!window.speechSynthesis) return 'This browser cannot speak; the games still show big pictures for every step.';
    return K.hasVoice() ? 'Spoken instructions use a voice built into this device.' : 'This device has no ' + LANGS[K.settings.lang] + ' voice built in, so instructions are shown as pictures only. You can add a voice in the phone or computer language settings.';
  }

  function makeParentButton() {
    var b = el('button', 'kz-parent'); b.setAttribute('aria-label', 'Grown-ups: press and hold for 3 seconds');
    b.innerHTML = '<svg viewBox="0 0 70 70" aria-hidden="true"><circle cx="35" cy="35" r="32"/></svg><span aria-hidden="true">🔒</span>';
    var hint = el('div', 'kz-hold', 'Grown-ups: hold for 3 seconds');
    var ring = b.querySelector('circle'), t0 = 0, timer = 0;
    function down(e) { e.preventDefault(); t0 = performance.now(); hint.style.opacity = 1; tick(); }
    function tick() { var k = Math.min(1, (performance.now() - t0) / 3000); ring.style.strokeDashoffset = 201 * (1 - k); if (k >= 1) { up(); K.parentGate(openPanel); return; } timer = requestAnimationFrame(tick); }
    function up() { cancelAnimationFrame(timer); ring.style.strokeDashoffset = 201; hint.style.opacity = 0; }
    b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    document.body.appendChild(b); document.body.appendChild(hint);
  }

  // ------------------------------------------------------------ break reminder
  var lastTick = performance.now(), breakShown = false;
  function breakLoop() {
    var t = performance.now(), dt = Math.min(1000, t - lastTick); lastTick = t;
    if (!document.hidden && !breakShown && K.settings.breakMin > 0) {
      K.playMs += dt;
      if (K.playMs >= K.settings.breakMin * 60000) showBreak();
    }
    setTimeout(breakLoop, 1000);
  }
  function showBreak() {
    breakShown = true; if (K.onPause) K.onPause(); K.music.stop();
    var d = el('div', 'kz-break'); d.setAttribute('role', 'dialog');
    var inner = el('div'); inner.innerHTML = '<div class="kz-wave" aria-hidden="true">' + (K.mascot || '🐳') + '</div>';
    inner.appendChild(el('div', '', K.phrase('breakTime')));
    var p = el('p', '', 'Grown-ups: hold the lock button to keep playing.'); p.style.cssText = 'font:500 16px Inter,system-ui,sans-serif;color:#4b5a75'; inner.appendChild(p);
    d.appendChild(inner); document.body.appendChild(d);
    K.say('breakTime');
    K._breakEl = d;
  }
  var _open = openPanel;
  openPanel = function () { if (K._breakEl) { K._breakEl.remove(); K._breakEl = null; breakShown = false; K.playMs = 0; } _open(); };

  // ------------------------------------------------------------ start-up
  K.init = function (opt) {
    K.game = opt.game || 'kids'; K.title = opt.title || 'This game'; K.mascot = opt.mascot;
    K.onPause = opt.onPause; K.onResume = opt.onResume; K.onReset = opt.onReset; K.onSettings = opt.onSettings;
    K.progress = load('kids.progress.' + K.game, {});
    var st = el('style'); st.textContent = CSS; document.head.appendChild(st);
    document.documentElement.classList.toggle('kz-reduced', !!K.settings.reduced);
    cv = el('canvas', 'kz-confetti'); cx = cv.getContext('2d'); document.body.appendChild(cv);
    makeParentButton();
    // No links out: a game page never navigates away except from the parent panel.
    document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href]'); if (a && !a.dataset.kzAllowed) e.preventDefault(); }, true);
    document.addEventListener('visibilitychange', function () { if (document.hidden) { K.music.stop(); K.stopVoice(); } else if (!breakShown && K.started) K.music.start(); });
    breakLoop();
    // Works offline after the first visit.
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('/games/kids-zone/sw.js', { scope: '/games/kids-zone' }).catch(function () {});
    return K;
  };
  /** Call on the child's first tap: browsers only allow sound after a tap. */
  K.start = function () { K.started = true; audio(); K.music.start(); };
  window.Kids = K;
})();
