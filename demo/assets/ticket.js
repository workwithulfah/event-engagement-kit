/* Event Engagement Kit · QR ticket (screen + downloadable PNG). Needs qrcode-generator (loaded from cdnjs). */
(function () {
  'use strict';
  var K = window.Kit, C = window.KIT;

  function qr(text) { var q = window.qrcode(0, 'M'); q.addData(String(text)); q.make(); return q; }

  K.qrSvg = function (text) {
    if (!window.qrcode) return '<p style="padding:30px 10px;color:#0b1026;font-weight:700;font-size:1.4rem;text-align:center">' + K.esc(text) + '</p>';
    var q = qr(text), n = q.getModuleCount(), d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + c + ' ' + r + 'h1v1h-1z';
    return '<svg viewBox="-2 -2 ' + (n + 4) + ' ' + (n + 4) + '" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="QR code ' +
      K.esc(text) + '"><rect x="-2" y="-2" width="' + (n + 4) + '" height="' + (n + 4) + '" fill="#fff"/><path d="' + d + '" fill="#0b1026"/></svg>';
  };

  K.ticketHTML = function (t) {
    return '<div class="ticket" id="ticketCard">' +
      '<div class="t-top"><span class="chip">' + K.esc(C.EVENT.short) + '</span><span class="small muted">' + K.esc(t.group) + '</span></div>' +
      '<div class="t-qr">' + K.qrSvg(t.id) + '</div>' +
      '<p class="t-id">' + K.esc(t.id) + '</p>' +
      '<p class="t-name">' + K.esc(t.name) + '</p>' +
      '<div class="t-perf"></div>' +
      '<p class="small muted">' + K.esc(C.EVENT.name) + '<br>' + K.esc(C.EVENT.date) + ' · ' + K.esc(C.EVENT.time) + '<br>' + K.esc(C.EVENT.venue) + '</p>' +
      '</div>';
  };

  K.ticketPNG = function (t) {
    var W = 1080, H = 1500, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var x = cv.getContext('2d'), css = getComputedStyle(document.documentElement);
    var col = function (v, d) { return (css.getPropertyValue(v) || d).trim(); };
    var ink = col('--ink', '#070b1f'), pri = col('--primary', '#22d3ee'), sec = col('--secondary', '#7c5cff'), txt = col('--text', '#eef2ff');
    x.fillStyle = ink; x.fillRect(0, 0, W, H);
    var g = x.createRadialGradient(W, 0, 0, W, 0, 900); g.addColorStop(0, sec); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    var g2 = x.createRadialGradient(0, H, 0, 0, H, 800); g2.addColorStop(0, pri); g2.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = .55; x.fillStyle = g2; x.fillRect(0, 0, W, H); x.globalAlpha = 1;
    var font = '"Clash Display","Space Grotesk",sans-serif', body = '"Space Grotesk",sans-serif';
    x.fillStyle = txt; x.font = '600 40px ' + body; x.fillText(C.EVENT.short, 80, 120);
    x.textAlign = 'right'; x.fillText(t.group, W - 80, 120); x.textAlign = 'left';
    // QR
    var q = qr(t.id), n = q.getModuleCount(), size = 640, cell = Math.floor(size / (n + 4)), qs = cell * (n + 4), qx = (W - qs) / 2, qy = 190;
    x.fillStyle = '#fff'; x.beginPath(); if (x.roundRect) x.roundRect(qx - 20, qy - 20, qs + 40, qs + 40, 40); else x.rect(qx - 20, qy - 20, qs + 40, qs + 40); x.fill();
    x.fillStyle = '#0b1026';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect(qx + (c + 2) * cell, qy + (r + 2) * cell, cell, cell);
    x.textAlign = 'center'; x.fillStyle = pri; x.font = '600 110px ' + font; x.fillText(t.id, W / 2, qy + qs + 150);
    x.fillStyle = txt; x.font = '600 60px ' + font; x.fillText(t.name.slice(0, 26), W / 2, qy + qs + 240);
    x.setLineDash([14, 14]); x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 4;
    x.beginPath(); x.moveTo(80, qy + qs + 300); x.lineTo(W - 80, qy + qs + 300); x.stroke(); x.setLineDash([]);
    x.globalAlpha = .8; x.font = '500 38px ' + body;
    x.fillText(C.EVENT.name, W / 2, qy + qs + 380);
    x.fillText(C.EVENT.date + ' · ' + C.EVENT.time, W / 2, qy + qs + 440);
    x.fillText(C.EVENT.venue, W / 2, qy + qs + 500);
    x.globalAlpha = 1;
    var a = document.createElement('a'); a.download = 'ticket-' + t.id + '.png'; a.href = cv.toDataURL('image/png'); a.click();
  };
})();
