/* Event Engagement Kit · connection to the backend.
   API_URL set   → talks to your Google Apps Script Web App (with automatic retry when Google is busy).
   API_URL empty → DEMO MODE: the same core logic (core.js) runs in the browser with sample data (demo.js). */
(function () {
  'use strict';
  var K = window.Kit = window.Kit || {};
  var URL_ = (window.KIT && window.KIT.API_URL || '').trim();
  K.demo = !/^https:\/\/script\.google(usercontent)?\.com\//.test(URL_);
  var BUSY = /too many|busy|simultaneous|timed out|unavailable|service|try again|quota|rate|simultan|sibuk/i;

  function rid() {
    var a = new Uint8Array(12); (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }

  K.call = function (fn) {
    var args = [].slice.call(arguments, 1);
    if (K.demo) {
      return new Promise(function (resolve, reject) {
        setTimeout(function () {
          try {
            var db = window.KitDemo.db();
            var out = KitCore.handle(db, fn, args);
            if (KitCore.WRITES[fn]) window.KitDemo.save();
            resolve(JSON.parse(JSON.stringify(out === undefined ? null : out)));
          } catch (e) { reject(new Error(e.message || String(e))); }
        }, 120 + Math.random() * 220);
      });
    }
    var write = !!KitCore.WRITES[fn];
    var body = JSON.stringify({ fn: fn, args: args, rid: write ? rid() : undefined });
    return new Promise(function (resolve, reject) {
      var tries = 0;
      function retry(msg) {
        if (tries < 5) { tries++; setTimeout(go, 700 * tries + Math.random() * 1200); }
        else reject(new Error(msg || 'The server is busy. Please try again in a moment.'));
      }
      function go() {
        var ctl = !write && window.AbortController ? new AbortController() : null;
        var tm = ctl ? setTimeout(function () { ctl.abort(); }, 20000) : null;
        fetch(URL_, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body, signal: ctl ? ctl.signal : undefined })
          .then(function (r) { clearTimeout(tm); return r.text(); }, function (e) { clearTimeout(tm); throw e; })
          .then(function (t) {
            var j; try { j = JSON.parse(t); } catch (e) { return retry(); }
            if (j.ok) return resolve(j.data);
            var m = String(j.error || 'Something went wrong.');
            if (BUSY.test(m)) retry('The server is busy. Please try again in a moment.'); else reject(new Error(m));
          })
          .catch(function () { retry('Connection lost or the server is busy. Please try again.'); });
      }
      go();
    });
  };
})();
