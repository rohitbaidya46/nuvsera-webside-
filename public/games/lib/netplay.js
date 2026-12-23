/* Online rooms for the browser games: connection to the game server plus a small lobby UI.
 * Used by /games/neon-rush and /games/indian-fire. Exposes window.NetPlay.
 *
 *   const lobby = NetPlay.lobby({ game: 'neon', mount: el, getName, getCar, onStart, onMessage, onClose });
 *   lobby.open(code?)    show the lobby (optionally joining a room code)
 *   lobby.send(msg)      send a game message ({t:'st',...})
 *   lobby.players        Map id -> {id,name,car,color,score,deaths}
 *   lobby.you            your player id
 *
 * The server address is the same site at /game-ws (Caddy forwards it to the game container).
 * On a local `next dev` (port 3000) it is ws://localhost:8090.
 */
(function () {
  'use strict';
  function serverUrl() {
    var meta = document.querySelector('meta[name="game-server"]');
    if (meta && /^wss?:\/\//.test(meta.content)) return meta.content;
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    if (local && location.port === '3000') return 'ws://' + location.hostname + ':8090';
    return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/game-ws';
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function lobby(opt) {
    var ws = null, you = 0, code = '', host = 0, phase = 'closed', wantCode = '', closedByUs = false;
    var players = new Map();
    var root = el('div', 'np-lobby'); root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Play online with friends');
    var card = el('div', 'np-card'); root.appendChild(card);
    opt.mount.appendChild(root);
    var api = { players: players, get you() { return you; }, get code() { return code; }, get isHost() { return host === you; }, get connected() { return !!ws && ws.readyState === 1; } };

    function render() {
      card.innerHTML = '';
      var h = el('h2', 'np-title', 'Play with friends'); card.appendChild(h);
      if (phase === 'connecting') { card.appendChild(el('p', 'np-msg', 'Connecting to the game server…')); addBack(); return; }
      if (phase === 'offline') {
        card.appendChild(el('p', 'np-msg np-err', 'Could not reach the game server. Online play needs the game server running on this website.'));
        var r = el('div', 'np-row'); var again = el('button', 'np-btn np-main', 'Try again'); again.onclick = connect; r.appendChild(again); card.appendChild(r); addBack(); return;
      }
      if (phase === 'menu') {
        var nameRow = el('label', 'np-field'); nameRow.appendChild(el('span', '', 'Your name'));
        var name = el('input'); name.maxLength = 16; name.value = opt.getName(); name.autocomplete = 'nickname';
        name.onchange = function () { opt.setName && opt.setName(name.value); sendRaw({ t: 'name', name: opt.getName(), car: opt.getCar ? opt.getCar() : 0 }); };
        nameRow.appendChild(name); card.appendChild(nameRow);
        var mk = el('button', 'np-btn np-main', 'Create a room'); mk.onclick = function () { name.onchange(); sendRaw({ t: 'create' }); };
        card.appendChild(mk);
        card.appendChild(el('p', 'np-or', 'or join a friend'));
        var jr = el('form', 'np-row'); var ci = el('input', 'np-code'); ci.placeholder = 'CODE'; ci.maxLength = 5; ci.autocapitalize = 'characters'; ci.setAttribute('aria-label', 'Room code'); ci.value = wantCode;
        var jb = el('button', 'np-btn', 'Join'); jb.type = 'submit';
        jr.onsubmit = function (e) { e.preventDefault(); name.onchange(); var c = ci.value.trim().toUpperCase(); if (c.length === 5) sendRaw({ t: 'join', code: c }); else showErr('Room codes have 5 letters.'); };
        jr.appendChild(ci); jr.appendChild(jb); card.appendChild(jr);
        if (api.err) card.appendChild(el('p', 'np-msg np-err', api.err));
        addBack(); return;
      }
      if (phase === 'room' || phase === 'results') {
        if (phase === 'results' && api.results) {
          card.appendChild(el('h3', 'np-sub', 'Results'));
          var ol = el('ol', 'np-results');
          api.results.forEach(function (r, i) { var li = el('li'); li.appendChild(el('b', '', (i + 1) + '. ' + r.name)); li.appendChild(el('span', '', opt.formatResult ? opt.formatResult(r) : '')); if (r.id === you) li.className = 'np-you'; ol.appendChild(li); });
          card.appendChild(ol);
        }
        var cw = el('div', 'np-codebox'); cw.appendChild(el('span', '', 'Room code')); cw.appendChild(el('strong', '', code));
        var copy = el('button', 'np-btn np-small', 'Copy invite link');
        copy.onclick = function () {
          var link = location.origin + location.pathname + '?room=' + code;
          var done = function () { copy.textContent = 'Link copied'; setTimeout(function () { copy.textContent = 'Copy invite link'; }, 1600); };
          try { navigator.clipboard.writeText(link).then(done, function () { prompt0(link); }); } catch (e) { prompt0(link); }
        };
        cw.appendChild(copy); card.appendChild(cw);
        var ul = el('ul', 'np-players');
        players.forEach(function (p) {
          var li = el('li'); li.appendChild(el('span', 'np-dot')); li.lastChild.style.background = opt.colorOf ? opt.colorOf(p) : '#fff';
          li.appendChild(el('b', '', p.name)); var tags = [];
          if (p.id === host) tags.push('host'); if (p.id === you) tags.push('you'); if (opt.describe) tags.push(opt.describe(p));
          li.appendChild(el('small', '', tags.filter(Boolean).join(' · '))); ul.appendChild(li);
        });
        card.appendChild(ul);
        card.appendChild(el('p', 'np-msg', opt.rules || ''));
        var row = el('div', 'np-row');
        if (host === you) {
          var st = el('button', 'np-btn np-main', players.size < 2 ? 'Start (waiting for friends)' : phase === 'results' ? 'Play again' : 'Start match');
          st.disabled = players.size < 2 && !opt.allowSolo; st.onclick = function () { sendRaw({ t: 'start' }); }; row.appendChild(st);
        } else row.appendChild(el('p', 'np-msg', 'Waiting for the host to start…'));
        var lv = el('button', 'np-btn', 'Leave'); lv.onclick = function () { sendRaw({ t: 'leave' }); }; row.appendChild(lv);
        card.appendChild(row);
        if (api.err) card.appendChild(el('p', 'np-msg np-err', api.err));
      }
    }
    function prompt0(link) { api.err = 'Copy this link: ' + link; render(); }
    function addBack() { var b = el('button', 'np-btn np-back', 'Back'); b.onclick = function () { api.close(); opt.onClose && opt.onClose(); }; card.appendChild(b); }
    function showErr(m) { api.err = m; render(); }
    function sendRaw(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }

    function connect() {
      closedByUs = false; phase = 'connecting'; api.err = ''; render();
      try { ws = new WebSocket(serverUrl()); } catch (e) { phase = 'offline'; render(); return; }
      var opened = false;
      ws.onopen = function () { opened = true; sendRaw({ t: 'hello', game: opt.game, name: opt.getName(), car: opt.getCar ? opt.getCar() : 0 }); };
      ws.onclose = function () {
        var wasPlaying = phase === 'playing';
        ws = null; players.clear(); code = '';
        if (closedByUs) return;
        phase = 'offline'; if (!root.hidden || wasPlaying) { root.hidden = false; render(); }
        if (opened && opt.onDisconnect) opt.onDisconnect();
      };
      ws.onerror = function () {};
      ws.onmessage = function (ev) {
        var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        switch (m.t) {
          case 'welcome': you = m.id; phase = 'menu'; if (wantCode) { sendRaw({ t: 'join', code: wantCode }); wantCode = ''; } render(); return;
          case 'joined': code = m.code; you = m.you; phase = 'room'; api.err = ''; history.replaceState(null, '', location.pathname + '?room=' + code); return;
          case 'room':
            host = m.host; players.clear(); m.players.forEach(function (p) { players.set(p.id, p); });
            if (phase !== 'playing') { if (phase !== 'results') phase = 'room'; render(); }
            opt.onRoom && opt.onRoom(m); return;
          case 'lobbyLeft': code = ''; phase = 'menu'; players.clear(); history.replaceState(null, '', location.pathname); render(); return;
          case 'error': showErr(m.msg); return;
          case 'start': phase = 'playing'; root.hidden = true; api.results = null; opt.onStart(m); return;
          case 'results': api.results = m.list; phase = 'results'; opt.onResults && opt.onResults(m); return;
          case 'left': opt.onMessage && opt.onMessage(m); return;
          default: opt.onMessage && opt.onMessage(m);
        }
      };
    }
    api.open = function (joinCode) {
      root.hidden = false; api.err = '';
      if (joinCode) wantCode = String(joinCode).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
      if (!ws) connect();
      else if (phase === 'menu' && wantCode) { sendRaw({ t: 'join', code: wantCode }); wantCode = ''; }
      else { if (phase === 'playing') phase = code ? 'room' : 'menu'; render(); }
    };
    api.showResults = function () { root.hidden = false; phase = 'results'; render(); };
    api.hide = function () { root.hidden = true; };
    api.close = function () { root.hidden = true; closedByUs = true; if (ws) { try { ws.close(); } catch (e) {} } ws = null; phase = 'closed'; players.clear(); code = ''; history.replaceState(null, '', location.pathname); };
    api.send = function (m) { sendRaw(m); };
    api.toRoom = function () { if (code) { phase = 'room'; root.hidden = false; render(); } };
    return api;
  }

  window.NetPlay = { lobby: lobby, serverUrl: serverUrl, roomFromUrl: function () { var m = /[?&]room=([A-Za-z0-9]{5})/.exec(location.search); return m ? m[1].toUpperCase() : ''; } };
})();
