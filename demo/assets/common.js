/* Event Engagement Kit · shared page helpers (theme, header, login, toast) */
(function () {
  'use strict';
  var K = window.Kit = window.Kit || {}, C = window.KIT;

  // theme colours from config.js
  var map = { ink: '--ink', deep: '--deep', primary: '--primary', secondary: '--secondary', highlight: '--highlight', text: '--text' };
  Object.keys(map).forEach(function (k) { if (C.THEME && C.THEME[k]) document.documentElement.style.setProperty(map[k], C.THEME[k]); });

  K.$ = function (s, el) { return (el || document).querySelector(s); };
  K.$$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  K.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  K.initials = function (n) { return String(n || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase(); };
  K.when = function (iso) {
    if (!iso) return '';
    var d = new Date(iso), diff = (Date.now() - d) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return Math.floor(diff / 60) + ' min ago';
    if (diff < 86400) return Math.floor(diff / 3600) + ' h ago';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  };
  K.store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem('kit:' + k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem('kit:' + k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem('kit:' + k); } catch (e) {} }
  };
  K.auth = function () { return K.store.get('auth'); };

  var toastT;
  K.toast = function (msg, ms) {
    var t = K.$('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, ms || 3200);
  };
  K.busy = function (btn, on, label) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin" style="width:16px;height:16px;border-width:2px"></span> ' + (label || 'Please wait'); }
    else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
  };

  // header + demo banner
  K.header = function (active, opts) {
    opts = opts || {};
    var links = [
      ['index.html', 'Event', 'home'], ['register.html', 'Register', 'register'], ['hub.html', 'My Hub', 'hub'],
      ['wall.html', 'Face Wall', 'wall', 'hide-sm'], ['leaderboard.html', 'Leaderboard', 'board', 'hide-sm'], ['staff.html', 'Committee', 'staff', 'hide-sm']
    ];
    var nav = opts.minimal ? '' : links.map(function (l) {
      return '<a href="' + l[0] + '" class="' + (l[2] === active ? 'on ' : '') + (l[3] || '') + '">' + l[1] + '</a>';
    }).join('');
    var html = '';
    if (K.demo && !opts.noDemoBar) {
      html += '<div class="demo-bar">Demo mode · sample data, saved only in your browser · committee PIN <b>1234</b>' +
        '<button type="button" id="demoReset">Reset demo</button></div>';
    }
    html += '<header class="topbar"><div class="wrap"><a class="brand" href="index.html"><span class="logo">' + K.esc(C.EVENT.short.charAt(0)) +
      '</span><span class="full">' + K.esc(C.EVENT.name) + '</span><span class="short">' + K.esc(C.EVENT.short) + '</span></a><nav class="nav">' + nav + '</nav></div></header>';
    document.body.insertAdjacentHTML('afterbegin', '<div class="bg" aria-hidden="true"></div>' + html);
    var r = K.$('#demoReset');
    if (r) r.onclick = function () {
      if (!confirm('Reset the demo? Sample data comes back and your test entries are removed.')) return;
      window.KitDemo.reset(); K.store.del('auth'); K.store.del('staff'); location.reload();
    };
  };

  K.footer = function () {
    var e = C.EVENT;
    document.body.insertAdjacentHTML('beforeend', '<footer class="site"><div class="wrap row between"><span>© ' + new Date().getFullYear() + ' ' +
      K.esc(e.organizer) + ' · ' + K.esc(e.name) + '</span><span>Built with the Event Engagement Kit</span></div></footer>');
  };

  // fill [data-event="name"] etc. from config
  K.fill = function () {
    K.$$('[data-event]').forEach(function (el) { el.textContent = C.EVENT[el.dataset.event] || ''; });
    document.title = document.title.replace('{event}', C.EVENT.name);
  };

  document.addEventListener('DOMContentLoaded', K.fill);
})();
