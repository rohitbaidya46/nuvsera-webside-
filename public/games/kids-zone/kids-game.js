/* Nuvsera Kids Zone: shared game flow and 3D stage for Games 2-4. Needs three.js and kids.js.
 *
 * Every Kids Zone game works the same way, so children learn it once:
 *   tap the big green button -> level map (10 levels, a star on each finished one)
 *   -> a level is 3 rounds -> every level ends with a big star. There is no losing and no timer.
 *   A wrong tap gives a gentle "Try again!"; after two, the game shows the answer (hint()).
 *   Nothing happening for 10 s repeats the instruction.
 *
 *   const G = KidsGame.create({
 *     game, title, subtitle, mascot, theme: { bg, accent },
 *     makeRound(level, index) -> round      plain object describing one round
 *     startRound(round)                     build the round's 3D objects
 *     instruct(round)                       speak the instruction and fill the task card (G.card)
 *     tap(x, y, round)                      handle a tap; call G.win(x, y) or G.miss()
 *     hint(round)                           show the answer after two misses
 *     clear()                               remove the round's objects
 *     update(dt, time)                      animate every frame
 *   });
 *   G.stage = { scene, camera, renderer, viewW, viewH, tex, mat, screenOf, pick }
 */
(function () {
  'use strict';
  var CSS = '\
:root{color-scheme:light}\
*{box-sizing:border-box}\
html,body{height:100%;margin:0;overflow:hidden;font-family:Inter,system-ui,sans-serif;color:#1d2a44;-webkit-tap-highlight-color:transparent;touch-action:none;user-select:none;-webkit-user-select:none}\
#kg-stage{position:fixed;inset:0}#kg-stage canvas{display:block;width:100%;height:100%}\
button{font:inherit;cursor:pointer;border:0;padding:0;color:inherit;background:none}\
[hidden]{display:none!important}\
.kg-big{width:88px;height:88px;border-radius:50%;background:#fff;box-shadow:0 6px 0 rgba(0,0,0,.15),0 10px 24px rgba(0,0,0,.18);display:grid;place-items:center;font-size:40px;transition:transform .12s}\
.kg-big:active{transform:scale(.92)}\
#kg-home{position:fixed;left:max(14px,env(safe-area-inset-left));top:max(14px,env(safe-area-inset-top));z-index:20}\
#kg-again{position:fixed;left:max(14px,env(safe-area-inset-left));bottom:max(14px,env(safe-area-inset-bottom));z-index:20}\
#kg-card{position:fixed;left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);z-index:15;background:rgba(255,255,255,.93);border-radius:28px;padding:8px 22px;display:flex;align-items:center;gap:14px;box-shadow:0 8px 24px rgba(0,0,0,.15);min-height:96px;max-width:calc(100vw - 220px)}\
#kg-card .ic{font-size:46px;line-height:1}\
#kg-card svg{width:80px;height:80px;display:block}\
#kg-card .big{font:900 64px/1 "Chakra Petch",Inter,system-ui,sans-serif;min-width:56px;text-align:center}\
#kg-rounds{position:fixed;left:50%;bottom:max(18px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:15;display:flex;gap:12px}\
#kg-rounds i{width:26px;height:26px;border-radius:50%;border:4px solid #fff;display:block;background:rgba(255,255,255,.25)}\
#kg-rounds i.done{background:#ffc93c;border-color:#ffc93c}\
#kg-map{position:fixed;inset:0;z-index:25;display:grid;grid-template-rows:auto 1fr auto;padding:max(18px,env(safe-area-inset-top)) 16px max(18px,env(safe-area-inset-bottom));pointer-events:none}\
#kg-map>*{pointer-events:auto}\
#kg-map .title{justify-self:center;background:rgba(255,255,255,.92);border-radius:24px;padding:10px 26px;font:900 clamp(26px,5vw,46px) "Chakra Petch",Inter,sans-serif;color:var(--kg-accent);box-shadow:0 8px 24px rgba(0,0,0,.15);text-align:center;white-space:nowrap}\
#kg-map .title small{display:block;font:600 14px Inter,sans-serif;color:#4b5a75}\
#kg-play{justify-self:center;align-self:center;width:150px;height:150px;font-size:70px;background:#4cd07d;color:#fff}\
@media (max-height:520px){#kg-play{width:110px;height:110px;font-size:52px}#kg-map .title{padding:6px 20px}}\
#kg-levels{display:flex;gap:12px;max-width:100%;justify-self:center;overflow-x:auto;padding:10px 8px 4px;scrollbar-width:none;touch-action:pan-x}\
#kg-levels::-webkit-scrollbar{display:none}\
.kg-lv{flex:0 0 auto;width:84px;height:84px;border-radius:50%;background:rgba(255,255,255,.92);position:relative;font:900 32px "Chakra Petch",Inter,sans-serif;color:var(--kg-accent);box-shadow:0 5px 0 rgba(0,0,0,.12)}\
.kg-lv.locked{background:rgba(255,255,255,.5);color:rgba(29,42,68,.35)}\
.kg-lv.locked::after{content:"🔸";position:absolute;right:-2px;bottom:-2px;font-size:22px}\
.kg-lv.star::after{content:"⭐";position:absolute;right:-6px;top:-8px;font-size:30px}\
.kg-lv.next{outline:5px solid #ffc93c;outline-offset:2px}\
#kg-reward{position:fixed;inset:0;z-index:30;display:grid;place-items:center;pointer-events:none}\
#kg-reward div{font-size:min(40vw,240px);animation:kgpop .7s cubic-bezier(.2,1.6,.4,1) both;filter:drop-shadow(0 10px 20px rgba(0,0,0,.2))}\
@keyframes kgpop{from{transform:scale(0) rotate(-40deg)}to{transform:scale(1) rotate(0)}}\
.kz-reduced #kg-reward div{animation:none}\
#kg-start{position:fixed;inset:0;z-index:35;display:grid;place-items:center;background:rgba(255,255,255,.2)}\
#kg-start .kg-big{width:170px;height:170px;font-size:84px;background:#4cd07d;color:#fff}\
';
  var HTML = '\
<div id="kg-stage"></div>\
<button class="kg-big" id="kg-home" aria-label="Back to the level map" hidden>🏠</button>\
<button class="kg-big" id="kg-again" aria-label="Say it again" hidden>🔊</button>\
<div id="kg-card" hidden aria-live="polite"></div>\
<div id="kg-rounds" hidden></div>\
<section id="kg-map" hidden><div class="title"><span class="t"></span><small></small></div>\
<button class="kg-big" id="kg-play" aria-label="Play the next level">▶</button><div id="kg-levels" aria-label="Levels"></div></section>\
<div id="kg-reward" hidden><div aria-hidden="true">⭐</div></div>\
<div id="kg-start"><button class="kg-big" id="kg-startBtn" aria-label="Tap to play">▶</button></div>';

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /** A soft, well-lit 3D stage that always shows the same height of world (13 units). */
  function makeStage(opt) {
    var THREE = window.THREE, el = document.getElementById('kg-stage');
    var renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);
    var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    camera.position.set(0, 0, 14);
    var S = { THREE: THREE, scene: scene, camera: camera, renderer: renderer, viewW: 1, viewH: 1, onResize: null };
    S.tex = function (w, h, draw) { var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
    S.mat = function (c, shine) { return shine ? new THREE.MeshPhongMaterial({ color: c, shininess: 50, specular: '#333' }) : new THREE.MeshLambertMaterial({ color: c }); };
    scene.background = S.tex(4, 256, function (g, w, h) { var gr = g.createLinearGradient(0, 0, 0, h); opt.sky.forEach(function (c, i) { gr.addColorStop(i / (opt.sky.length - 1), c); }); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    scene.add(new THREE.HemisphereLight('#ffffff', opt.ground || '#8fb07a', 0.55));
    var sun = new THREE.DirectionalLight('#fff4dc', 0.6); sun.position.set(4, 12, 9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 11, bottom: -11, near: 1, far: 40 }); scene.add(sun);
    S.screenOf = function (v) { var p = v.clone().project(camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight }; };
    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    /** Returns the item under (x, y), or the nearest one within its generous tap radius (px). */
    S.pick = function (x, y, items, radiusOf) {
      ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
      var hits = ray.intersectObjects(items.map(function (i) { return i.obj; }), true);
      if (hits.length) { for (var h = 0; h < hits.length; h++) { var o = hits[h].object; while (o) { for (var k = 0; k < items.length; k++) if (items[k].obj === o) return items[k]; o = o.parent; } } }
      var best = null, bd = 1e9;
      items.forEach(function (it) { var w = new THREE.Vector3(); it.obj.getWorldPosition(w); var c = S.screenOf(w), d = Math.hypot(c.x - x, c.y - y), r = radiusOf ? radiusOf(it) : 70; if (d < r && d < bd) { bd = d; best = it; } });
      return best;
    };
    /** World units per screen pixel, for keeping every target at least ~80 px wide. */
    S.unitsPerPx = function () { return S.viewH / innerHeight; };
    S.px = function (n) { return n * S.viewH / innerHeight; };
    /** The open play area in world units: right of the mascot (which sits beside the corner
     *  buttons), below the instruction card. mascotX is where the mascot stands. */
    S.lane = function () {
      var u = S.viewH / innerHeight, left = -S.viewW / 2 + 110 * u;
      return { mascotX: left + 1.3, left: left + 2.7, right: S.viewW / 2 - 0.6, top: S.viewH / 2 - 125 * u, bottom: -S.viewH / 2 + 24 * u };
    };
    /** Evenly spaced x positions for n items of width w in the lane (w shrinks to fit, but the
     *  caller keeps a minimum size in pixels). */
    S.row = function (n, w) {
      // items stand a little in front of the stage, so perspective pushes the outer ones outwards: keep a margin
      var L = S.lane(), a = L.left + w * 0.2, b = L.right - w * 1.25, gap = n > 1 ? Math.min((b - a) / (n - 1), w * 2.3) : 0, x0 = (a + b) / 2 - gap * (n - 1) / 2, xs = [];
      for (var i = 0; i < n; i++) xs.push(x0 + i * gap); return xs;
    };
    S.fitW = function (n, factor) { var L = S.lane(); return (L.right - L.left) / (n + 0.4) / factor; };
    function resize() {
      renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
      S.viewH = 2 * camera.position.z * Math.tan(camera.fov * Math.PI / 360); S.viewW = S.viewH * camera.aspect;
      if (S.onResize) S.onResize();
    }
    addEventListener('resize', resize); S.resize = resize;
    return S;
  }

  function create(o) {
    var K = window.Kids, paused = false;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    document.documentElement.style.setProperty('--kg-accent', (o.theme && o.theme.accent) || '#2f6fe0');
    var wrap = document.createElement('div'); wrap.innerHTML = HTML; while (wrap.firstChild) document.body.appendChild(wrap.firstChild);
    var $ = function (id) { return document.getElementById(id); };
    K.init({ game: o.game, title: o.title, mascot: o.mascot, onPause: function () { paused = true; }, onResume: function () { paused = false; }, onReset: function () { renderMap(); } });
    $('kg-map').querySelector('.t').textContent = o.title; $('kg-map').querySelector('small').textContent = o.subtitle;
    var G = { K: K, rand: rand, pick: pick, shuffle: shuffle, app: 'start', level: 1, round: null, rounds: [], roundIdx: 0, talk: 0, reduced: function () { return K.settings.reduced; } };
    G.stage = makeStage(o.theme || { sky: ['#bfe9ff', '#e9f8ff'] });
    G.card = $('kg-card');
    function progress() { K.progress.stars = K.progress.stars || {}; K.progress.unlocked = Math.max(1, K.progress.unlocked || 1); return K.progress; }
    function renderMap() {
      var pr = progress(), box = $('kg-levels'); box.innerHTML = '';
      for (var L = 1; L <= 10; L++) (function (L) {
        var b = document.createElement('button'); b.className = 'kg-lv' + (L > pr.unlocked ? ' locked' : '') + (pr.stars[L] ? ' star' : '') + (L === Math.min(10, pr.unlocked) ? ' next' : '');
        b.textContent = L; b.setAttribute('aria-label', (L > pr.unlocked ? 'Locked level ' : 'Level ') + L);
        b.onclick = function () { if (L <= pr.unlocked) { K.sfx.tap(); startLevel(L); } else { K.sfx.soft(); G.talk = 1; } };
        box.appendChild(b);
      })(L);
    }
    function showUI(play) { $('kg-map').hidden = play; ['kg-card', 'kg-rounds', 'kg-home', 'kg-again'].forEach(function (i) { $(i).hidden = !play; }); }
    function showMap() { G.app = 'map'; if (G.round) o.clear(G.round); G.round = null; showUI(false); renderMap(); G.talk = 1; if (o.onMap) o.onMap(); K.say(o.hello || 'tapPlay'); }
    function drawRounds() { var e = $('kg-rounds'); e.innerHTML = ''; G.rounds.forEach(function (r, i) { var d = document.createElement('i'); if (i < G.roundIdx) d.className = 'done'; e.appendChild(d); }); }
    function startLevel(L) { G.level = L; G.roundIdx = 0; G.rounds = [0, 1, 2].map(function (i) { return o.makeRound(L, i); }); showUI(true); drawRounds(); startRound(); }
    function startRound() {
      if (G.round) o.clear(G.round);
      G.round = Object.assign({ misses: 0, done: false, idle: 0 }, G.rounds[G.roundIdx]); G.app = 'play'; drawRounds();
      o.startRound(G.round); setTimeout(G.instruct, 400);
    }
    G.instruct = function () { if (!G.round) return; G.round.idle = 0; G.talk = 1; o.instruct(G.round); };
    /** The child got it right: cheer, then the next round (or the star). */
    G.win = function (x, y) {
      var r = G.round; if (!r || r.done) return; r.done = true; K.sfx.yay(); K.confetti(x, y); K.say('great'); G.talk = 1;
      G.roundIdx++; drawRounds();
      setTimeout(function () { if (G.round !== r) return; if (G.roundIdx >= G.rounds.length) levelWon(); else startRound(); }, 1800);
    };
    /** A wrong tap: never a fail, just a gentle nudge; after two, show the answer. */
    G.miss = function () {
      var r = G.round; if (!r || r.done) return; r.misses++; K.sfx.soft(); K.say('tryAgain');
      if (r.misses === 2 && o.hint) setTimeout(function () { if (G.round === r && !r.done) o.hint(r); }, 900);
    };
    function levelWon() {
      var pr = progress(); pr.stars[G.level] = true; pr.unlocked = Math.max(pr.unlocked, Math.min(10, G.level + 1)); K.saveProgress();
      o.clear(G.round); G.round = null; G.app = 'reward'; $('kg-reward').hidden = false; K.sfx.twinkle(); K.confetti(null, null, 120); K.say('star');
      setTimeout(function () { $('kg-reward').hidden = true; showMap(); }, 3000);
    }
    G.stage.renderer.domElement.addEventListener('pointerdown', function (e) {
      if (G.app !== 'play' || paused || !G.round || G.round.done) return;
      G.round.idle = 0; o.tap(e.clientX, e.clientY, G.round);
    });
    $('kg-home').onclick = function () { K.sfx.tap(); K.stopVoice(); showMap(); };
    $('kg-again').onclick = function () { K.sfx.tap(); G.instruct(); };
    $('kg-play').onclick = function () { K.sfx.tap(); startLevel(Math.min(10, progress().unlocked)); };
    $('kg-startBtn').onclick = function () { $('kg-start').hidden = true; K.start(); showMap(); };
    var last = performance.now(), time = 0;
    function frame(t) {
      requestAnimationFrame(frame); var dt = Math.min(0.05, (t - last) / 1000); last = t; if (paused) return; time += dt;
      G.talk = Math.max(0, G.talk - dt * 1.2);
      if (G.app === 'play' && G.round && !G.round.done) { G.round.idle += dt; if (G.round.idle > 10) { G.instruct(); if (o.hint && G.round.misses >= 2) o.hint(G.round); } }
      o.update(dt, time, G.reduced() ? 0.4 : 1);
      G.stage.renderer.render(G.stage.scene, G.stage.camera);
    }
    G.begin = function () { G.stage.resize(); requestAnimationFrame(frame); };
    G.startLevel = startLevel; G.showMap = showMap;
    return G;
  }

  /** Inline SVG icons for the task card, so instructions never need reading. */
  var SHAPE_PATHS = {
    circle: '<circle cx="50" cy="50" r="40"/>',
    square: '<rect x="12" y="12" width="76" height="76" rx="6"/>',
    triangle: '<path d="M50 8 92 88H8Z"/>',
    star: '<path d="M50 6l12.9 28.3 30.9 3.4-23 21 6.4 30.4L50 73.8 22.8 89.1l6.4-30.4-23-21 30.9-3.4z"/>',
    heart: '<path d="M50 88 14 52C2 40 6 18 24 14c11-2 20 4 26 13 6-9 15-15 26-13 18 4 22 26 10 38z"/>',
    diamond: '<path d="M50 6 90 50 50 94 10 50Z"/>',
    oval: '<ellipse cx="50" cy="50" rx="44" ry="30"/>',
    rectangle: '<rect x="6" y="26" width="88" height="48" rx="6"/>',
  };
  function shapeSVG(name, fill, stroke) {
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="' + (fill || 'none') + '" stroke="' + (stroke || '#1d2a44') + '" stroke-width="6" stroke-linejoin="round" stroke-dasharray="' + (fill ? '0' : '10 7') + '">' + SHAPE_PATHS[name] + '</g></svg>';
  }
  /** 2D outline of a shape for three.js (unit size about 1). */
  function shape2D(name) {
    var T = window.THREE, s = new T.Shape(), i, a;
    switch (name) {
      case 'circle': s.absarc(0, 0, 0.5, 0, Math.PI * 2, false); break;
      case 'oval': s.absellipse(0, 0, 0.6, 0.4, 0, Math.PI * 2, false); break;
      case 'square': s.moveTo(-0.45, -0.45); s.lineTo(0.45, -0.45); s.lineTo(0.45, 0.45); s.lineTo(-0.45, 0.45); break;
      case 'rectangle': s.moveTo(-0.62, -0.32); s.lineTo(0.62, -0.32); s.lineTo(0.62, 0.32); s.lineTo(-0.62, 0.32); break;
      case 'triangle': s.moveTo(0, 0.55); s.lineTo(0.55, -0.42); s.lineTo(-0.55, -0.42); break;
      case 'diamond': s.moveTo(0, 0.6); s.lineTo(0.45, 0); s.lineTo(0, -0.6); s.lineTo(-0.45, 0); break;
      case 'star': for (i = 0; i < 10; i++) { a = Math.PI / 2 + i * Math.PI / 5; var r = i % 2 ? 0.24 : 0.58; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } break;
      case 'heart': s.moveTo(0, -0.5); s.bezierCurveTo(-0.15, -0.35, -0.62, -0.05, -0.55, 0.22); s.bezierCurveTo(-0.5, 0.5, -0.12, 0.58, 0, 0.32); s.bezierCurveTo(0.12, 0.58, 0.5, 0.5, 0.55, 0.22); s.bezierCurveTo(0.62, -0.05, 0.15, -0.35, 0, -0.5); break;
    }
    return s;
  }
  function shapeMesh(name, color, depth) {
    var T = window.THREE, geo = new T.ExtrudeGeometry(shape2D(name), { depth: depth || 0.3, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 24 });
    geo.center(); var m = new T.Mesh(geo, new T.MeshPhongMaterial({ color: color, shininess: 60, specular: '#444' })); m.castShadow = true; return m;
  }
  window.KidsGame = { create: create, SHAPE_PATHS: SHAPE_PATHS, shapeSVG: shapeSVG, shape2D: shape2D, shapeMesh: shapeMesh, rand: rand, pick: pick, shuffle: shuffle };
})();
