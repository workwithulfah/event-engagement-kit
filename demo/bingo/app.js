/* Human Bingo · Event Engagement Kit
   Everything runs on the participant's phone. Photos are kept in the phone's
   browser storage (IndexedDB) and are never uploaded.
   Later upgrade (live TV screen): add an upload call inside saveSquare(). */
(() => {
  'use strict';
  const C = window.BINGO;
  const P = C.PROMPTS;
  const MID = 4;
  const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const $ = id => document.getElementById(id);
  const ME_KEY = `hb:${C.CARD_ID}:me`;

  const state = { me: '', squares: Array(9).fill(null), urls: Array(9).fill(null) };

  /* ---------------- storage ---------------- */
  const mem = new Map();
  let dbP = null;
  function db() {
    if (!dbP) dbP = new Promise((res, rej) => {
      if (!('indexedDB' in window)) return rej(new Error('no idb'));
      const r = indexedDB.open('human-bingo', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('sq');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }).catch(() => null);
    return dbP;
  }
  async function idbDo(mode, fn) {
    const d = await db();
    if (!d) return fn(null);
    return new Promise((res, rej) => {
      const tx = d.transaction('sq', mode);
      const out = fn(tx.objectStore('sq'));
      tx.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
      tx.onerror = () => rej(tx.error);
    });
  }
  const key = i => `${C.CARD_ID}:${i}`;
  async function putSq(i, rec) {
    mem.set(key(i), rec);
    try { await idbDo('readwrite', s => s && s.put(rec, key(i))); } catch (e) { console.warn(e); }
  }
  async function getSq(i) {
    try {
      const v = await idbDo('readonly', s => s && s.get(key(i)));
      if (v) return v;
    } catch (e) { console.warn(e); }
    return mem.get(key(i)) || null;
  }
  async function delSq(i) {
    mem.delete(key(i));
    try { await idbDo('readwrite', s => s && s.delete(key(i))); } catch (e) { console.warn(e); }
  }
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} }
  };

  /* ---------------- helpers ---------------- */
  const norm = s => s.trim().replace(/\s+/g, ' ').toLowerCase();
  const clean = s => s.trim().replace(/\s+/g, ' ');
  const count = () => state.squares.filter(Boolean).length;
  const doneLines = () => LINES.filter(l => l.every(i => state.squares[i])).map(l => l.join());
  function show(id) { $(id).hidden = false; }
  function hide(id) { $(id).hidden = true; }
  let toastT;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 3200);
  }
  const toBlob = (cv, q = .88) => new Promise(r => cv.toBlob(r, 'image/jpeg', q));
  const DISPLAY = '"Clash Display", "Space Grotesk", sans-serif';
  const BODY = '"Space Grotesk", sans-serif';
  const fontsReady = (async () => {
    try {
      await Promise.all([
        document.fonts.load(`600 40px ${DISPLAY}`), document.fonts.load(`700 40px ${DISPLAY}`),
        document.fonts.load(`500 40px ${BODY}`), document.fonts.load(`600 40px ${BODY}`), document.fonts.load(`700 40px ${BODY}`)
      ]);
    } catch {}
  })();
  document.querySelectorAll('[data-text]').forEach(el => (el.textContent = C[el.dataset.text] || ''));

  /* ---------------- canvas drawing ("Dark Glow") ---------------- */
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function cover(ctx, src, x, y, w, h) {
    const sw = src.width, sh = src.height, k = Math.max(w / sw, h / sh);
    const cw = w / k, ch = h / k;
    ctx.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, x, y, w, h);
  }
  function blob(ctx, x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(7,11,31,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  /** Dark background with glowing maroon / orange / gold light + fine grain. */
  function glowBg(ctx, W, H) {
    ctx.fillStyle = '#070b1f'; ctx.fillRect(0, 0, W, H);
    blob(ctx, W * .08, H * .02, W * .75, 'rgba(34,211,238,.62)');
    blob(ctx, W * 1.02, H * .30, W * .78, 'rgba(124,92,255,.92)');
    blob(ctx, W * .18, H * 1.0, W * .62, 'rgba(94,234,212,.34)');
    blob(ctx, W * .9, H * .95, W * .7, 'rgba(76,59,207,.85)');
    ctx.fillStyle = 'rgba(255,255,255,.035)';
    for (let k = 0; k < 5000; k++) ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }
  function gradFill(ctx, x0, x1) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, '#CFFAFE'); g.addColorStop(.35, '#5EEAD4'); g.addColorStop(.75, '#22D3EE'); g.addColorStop(1, '#A78BFA');
    return g;
  }
  function borderGrad(ctx, x, y, w, h) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#5EEAD4'); g.addColorStop(.55, '#22D3EE'); g.addColorStop(1, '#7C5CFF');
    return g;
  }
  function glassBox(ctx, x, y, w, h, r, fill = 'rgba(255,255,255,.08)') {
    rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 2; ctx.stroke();
  }
  function chip(ctx, text, x, y, align = 'left', size = 22) {
    ctx.font = `600 ${size}px ${BODY}`;
    const sp = text.split('').join(' ');           // a little letter-spacing
    const w = ctx.measureText(sp).width + size * 1.6, h = size * 2;
    const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    glassBox(ctx, left, y, w, h, h / 2, 'rgba(7,11,31,.35)');
    ctx.fillStyle = '#EEF2FF'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(sp, left + size * .8, y + h / 2 + 1);
  }
  function fitText(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > maxW) text = text.slice(0, -1);
    return text + '…';
  }
  function wrap(ctx, text, maxW) {
    const words = text.split(' '), lines = [];
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }
  const pad2 = i => String(i + 1).padStart(2, '0');

  /** The framed photo people download (1080×1350, Instagram portrait size). */
  function drawFrame(src, i, name) {
    const W = 1080, H = 1350, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    glowBg(ctx, W, H);

    // header
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.font = `600 58px ${DISPLAY}`; ctx.fillStyle = gradFill(ctx, 60, 440);
    ctx.fillText('Human Bingo', 60, 104);
    chip(ctx, C.EVENT_SHORT, 1020, 52, 'right', 20);

    // photo with glowing gradient border
    const px = 60, py = 140, pw = 960, ph = 900, r = 44;
    ctx.save(); ctx.shadowColor = 'rgba(34,211,238,.55)'; ctx.shadowBlur = 60;
    rr(ctx, px, py, pw, ph, r); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
    ctx.save(); rr(ctx, px, py, pw, ph, r); ctx.clip();
    cover(ctx, src, px, py, pw, ph);
    const sh = ctx.createLinearGradient(0, py + ph * .7, 0, py + ph);
    sh.addColorStop(0, 'rgba(7,11,31,0)'); sh.addColorStop(1, 'rgba(7,11,31,.35)');
    ctx.fillStyle = sh; ctx.fillRect(px, py, pw, ph);
    ctx.restore();
    rr(ctx, px, py, pw, ph, r); ctx.strokeStyle = borderGrad(ctx, px, py, pw, ph); ctx.lineWidth = 7; ctx.stroke();
    chip(ctx, `SQUARE ${pad2(i)}`, px + 28, py + 28, 'left', 20);

    // prompt (auto-shrinks to fit 2 lines)
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#EEF2FF';
    let size = 52, lines;
    do { ctx.font = `600 ${size}px ${DISPLAY}`; lines = wrap(ctx, P[i].text, 960); size -= 2; } while (lines.length > 2 && size > 30);
    size += 2;
    lines.slice(0, 2).forEach((l, k) => ctx.fillText(l, 60, 1112 + k * Math.round(size * 1.08)));

    // with who + date
    const who = clean(name || '') || '…';
    const label = P[i].type === 'group' ? who : `with ${who}`;
    ctx.font = `600 42px ${DISPLAY}`; ctx.fillStyle = gradFill(ctx, 60, 700);
    ctx.fillText(fitText(ctx, label, 640), 60, 1262);
    ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(238,242,255,.75)'; ctx.font = `500 26px ${BODY}`;
    ctx.fillText(C.EVENT_DATE, 1020, 1258);
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(238,242,255,.45)'; ctx.font = `600 18px ${BODY}`;
    ctx.fillText(`${C.TAGLINE}  ·  ${C.ORGANIZER.toUpperCase()}`.split('').join(' '), 60, 1312);
    return cv;
  }

  /** Square thumbnail of the raw photo for the grid and collage. */
  function drawThumb(src) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 360;
    cover(cv.getContext('2d'), src, 0, 0, 360, 360);
    return cv;
  }

  /** Card collage (1080×1440): photos found so far + glass tiles for the rest. */
  async function drawCollage() {
    await fontsReady;
    const W = 1080, H = 1440, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    glowBg(ctx, W, H);
    const n = count();

    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.font = `600 92px ${DISPLAY}`; ctx.fillStyle = gradFill(ctx, 260, 820);
    ctx.fillText('Human Bingo', W / 2, 128);
    ctx.fillStyle = 'rgba(238,242,255,.85)'; ctx.font = `600 30px ${BODY}`;
    ctx.fillText(fitText(ctx, `${state.me} · ${n === 9 ? 'Full house 9/9 🎉' : `${n}/9 found`}`, 960), W / 2, 182);

    const imgs = await Promise.all(state.squares.map(s => s && blobImg(s.thumb)));
    const cell = 320, gap = 20, x0 = 40, y0 = 226, rad = 30;
    for (let i = 0; i < 9; i++) {
      const x = x0 + (i % 3) * (cell + gap), y = y0 + Math.floor(i / 3) * (cell + gap);
      if (imgs[i]) {
        ctx.save(); rr(ctx, x, y, cell, cell, rad); ctx.clip(); ctx.drawImage(imgs[i], x, y, cell, cell); ctx.restore();
        rr(ctx, x, y, cell, cell, rad); ctx.strokeStyle = borderGrad(ctx, x, y, cell, cell); ctx.lineWidth = 6; ctx.stroke();
        // name pill
        ctx.font = `700 22px ${BODY}`;
        const nm = fitText(ctx, state.squares[i].name, cell - 56);
        const pw = ctx.measureText(nm).width + 28;
        rr(ctx, x + 12, y + cell - 54, pw, 42, 12); ctx.fillStyle = 'rgba(7,11,31,.62)'; ctx.fill();
        ctx.fillStyle = '#EEF2FF'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(nm, x + 26, y + cell - 32);
      } else {
        if (i === MID) {
          const g = ctx.createLinearGradient(x, y, x + cell, y + cell);
          g.addColorStop(0, '#7C5CFF'); g.addColorStop(1, '#22D3EE');
          rr(ctx, x, y, cell, cell, rad); ctx.fillStyle = g; ctx.fill();
        } else glassBox(ctx, x, y, cell, cell, rad);
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = i === MID ? 'rgba(255,255,255,.7)' : 'rgba(238,242,255,.45)'; ctx.font = `600 34px ${DISPLAY}`;
        ctx.fillText(pad2(i), x + 24, y + 56);
        ctx.fillStyle = '#EEF2FF'; ctx.font = `600 30px ${BODY}`;
        const ls = wrap(ctx, P[i].short, cell - 48).slice(0, 3);
        ls.forEach((l, k) => ctx.fillText(l, x + 24, y + cell - 26 - (ls.length - 1 - k) * 36));
      }
      ctx.textBaseline = 'alphabetic';
    }
    chip(ctx, C.TAGLINE, W / 2, 1268, 'center', 22);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(238,242,255,.7)'; ctx.font = `500 26px ${BODY}`;
    ctx.fillText(`${C.EVENT_NAME} · ${C.EVENT_DATE}`, W / 2, 1384);
    return cv;
  }

  function blobImg(blob) {
    return new Promise((res) => {
      const u = URL.createObjectURL(blob), im = new Image();
      im.onload = () => { res(im); setTimeout(() => URL.revokeObjectURL(u), 1000); };
      im.onerror = () => res(null);
      im.src = u;
    });
  }

  /* ---------------- grid ---------------- */
  function renderGrid(popIdx) {
    const lines = new Set(LINES.filter(l => l.every(i => state.squares[i])).flat());
    const g = $('grid'); g.innerHTML = '';
    P.forEach((p, i) => {
      const s = state.squares[i];
      const b = document.createElement('button');
      b.className = 'sq' + (i === MID ? ' mid' : '') + (s ? ' done' : '') + (lines.has(i) ? ' line' : '') + (i === popIdx ? ' pop' : '');
      b.setAttribute('role', 'gridcell');
      if (s) {
        b.setAttribute('aria-label', `${p.short}: done with ${s.name}`);
        const img = document.createElement('img'); img.src = state.urls[i]; img.alt = '';
        const who = document.createElement('span'); who.className = 'who'; who.textContent = s.name;
        b.append(img, who);
      } else {
        b.setAttribute('aria-label', `${p.short}: not found yet`);
        b.innerHTML = `<span class="n">${pad2(i)}</span>`;
        const q = document.createElement('span'); q.className = 'q'; q.textContent = p.short;
        b.append(q);
      }
      b.onclick = () => (s ? openView(i) : openCam(i));
      g.append(b);
    });
    const n = count();
    $('count').textContent = n;
    $('bar').style.width = (n / 9 * 100) + '%';
    $('hint').textContent = n === 0 ? 'Tap a square, find someone who fits it, and take a selfie together.'
      : n === 9 ? 'Full house! You met so many new friends 💛'
      : `Nice! ${9 - n} more to find. Each square needs a different person.`;
    $('finishBtn').hidden = n === 0;
    $('finishBtn').textContent = n === 9 ? 'See my full card 🎉' : `Save my card (${n}/9)`;
  }

  /* ---------------- camera ---------------- */
  let cur = -1, stream = null, facing = 'user', shot = null;
  async function startStream() {
    stopStream();
    const v = $('video'), msg = $('camMsg');
    msg.hidden = true; $('shutter').disabled = true;
    if (!navigator.mediaDevices?.getUserMedia) return camFallback('This browser cannot open the camera here.');
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1920 } }
      });
      v.srcObject = stream;
      v.classList.toggle('mirror', facing === 'user');
      await v.play().catch(() => {});
      $('shutter').disabled = false;
    } catch (e) {
      console.warn(e);
      camFallback(e && e.name === 'NotAllowedError'
        ? 'Camera access was blocked. Allow the camera in your browser settings, or use your camera app instead.'
        : 'Could not open the camera here.');
    }
  }
  function camFallback(text) {
    const msg = $('camMsg');
    msg.innerHTML = '';
    const p = document.createElement('p'); p.textContent = text;
    const b = document.createElement('button'); b.className = 'btn btn-yellow'; b.textContent = 'USE CAMERA APP';
    b.onclick = () => $('fileInput').click();
    const d = document.createElement('div'); d.append(p, b);
    msg.append(d); msg.hidden = false;
  }
  function stopStream() {
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null; $('video').srcObject = null;
  }
  function openCam(i) {
    cur = i;
    $('camPrompt').textContent = P[i].text;
    show('cam');
    startStream();
  }
  function closeCam() { stopStream(); hide('cam'); }

  function snap() {
    const v = $('video');
    if (!v.videoWidth) return;
    const cv = document.createElement('canvas');
    cv.width = v.videoWidth; cv.height = v.videoHeight;
    const ctx = cv.getContext('2d');
    if (facing === 'user') { ctx.translate(cv.width, 0); ctx.scale(-1, 1); } // save it as seen
    ctx.drawImage(v, 0, 0);
    $('viewfinder').classList.remove('flash'); void $('viewfinder').offsetWidth; $('viewfinder').classList.add('flash');
    shot = cv;
    setTimeout(() => { closeCam(); openSave(); }, 250);
  }
  async function fromFile(file) {
    if (!file) return;
    let img = null;
    try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch { img = await blobImg(file); }
    if (!img) return toast('Could not read that photo. Try another one.');
    const k = Math.min(1, 1920 / Math.max(img.width, img.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    shot = cv;
    closeCam(); openSave();
  }

  /* ---------------- save one square ---------------- */
  let prevT;
  async function preview() {
    await fontsReady;
    $('savePreview').src = drawFrame(shot, cur, $('friendName').value).toDataURL('image/jpeg', .8);
  }
  function openSave() {
    const g = P[cur].type === 'group';
    $('friendLabel').textContent = g ? 'Table / group name' : 'Their name';
    $('friendName').placeholder = g ? 'e.g. Table A1' : 'Type their name';
    $('friendName').value = '';
    $('saveErr').hidden = true;
    show('save');
    preview();
    setTimeout(() => $('friendName').focus(), 300);
  }
  function checkName(name) {
    if (!name) return 'Please type a name first.';
    if (P[cur].type === 'group') return '';
    if (norm(name) === norm(state.me)) return 'That is you 😄 Find someone else!';
    const used = state.squares.findIndex((s, i) => s && i !== cur && P[i].type === 'person' && norm(s.name) === norm(name));
    if (used >= 0) return `You already have ${state.squares[used].name} in “${P[used].short}”. Each square needs a different person!`;
    return '';
  }
  async function saveSquare(e) {
    e.preventDefault();
    const name = clean($('friendName').value);
    const err = checkName(name);
    if (err) { $('saveErr').textContent = err; $('saveErr').hidden = false; return; }
    if (saving) return;
    saving = true;
    const i = cur, src = shot, btn = $('saveForm').querySelector('[type=submit]');
    btn.disabled = true; btn.textContent = 'SAVING…';
    try {
      await fontsReady;
      const before = new Set(doneLines());
      const framed = await toBlob(drawFrame(src, i, name), .88);
      const thumb = await toBlob(drawThumb(src), .82);
      const rec = { name, framed, thumb, at: Date.now() };
      await putSq(i, rec);
      setSquare(i, rec);
      shot = null;
      hide('save');
      renderGrid(i);
      downloadBlob(framed, photoName(i));
      afterSave(before);
    } finally { saving = false; btn.disabled = false; btn.textContent = 'SAVE ✓'; }
  }
  let saving = false;
  function afterSave(before) {
    const newLines = doneLines().filter(l => !before.has(l));
    if (count() === 9) celebrate('Full House!', 'All 9 squares done. You are amazing!', openFinish);
    else if (newLines.length) celebrate('Bingo!', newLines.length > 1 ? `${newLines.length} lines at once!` : 'You got a line! Keep going for all 9.');
    else toast(`Photo downloaded! ${9 - count()} more to go.`);
  }
  function setSquare(i, rec) {
    if (state.urls[i]) URL.revokeObjectURL(state.urls[i]);
    state.squares[i] = rec;
    state.urls[i] = rec ? URL.createObjectURL(rec.thumb) : null;
  }

  /* ---------------- view / share ---------------- */
  let viewUrl = null;
  function openView(i) {
    cur = i;
    if (viewUrl) URL.revokeObjectURL(viewUrl);
    viewUrl = URL.createObjectURL(state.squares[i].framed);
    $('viewImg').src = viewUrl;
    $('viewImg').alt = `${P[i].text} with ${state.squares[i].name}`;
    show('view');
  }
  /* Direct download (no share sheet). Android/laptop: saved to Downloads.
     iPhone Safari: shows its own "Download" prompt, file goes to Files → Downloads. */
  function downloadBlob(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'friend';
  const photoName = i => `human-bingo-${i + 1}-${slug(state.squares[i].name)}.jpg`;

  /* ---------------- celebrate / finish ---------------- */
  function celebrate(title, msg, then) {
    $('celebrateTitle').textContent = title; $('celebrateMsg').textContent = msg;
    const burst = $('burst'); burst.innerHTML = '';
    for (let k = 0; k < 40; k++) {
      const s = document.createElement('i');
      s.style.left = Math.random() * 100 + '%';
      s.style.animationDuration = (1.6 + Math.random() * 1.6) + 's';
      s.style.animationDelay = Math.random() * .6 + 's';
      burst.append(s);
    }
    show('celebrate');
    navigator.vibrate?.([80, 60, 120]);
    const done = () => { hide('celebrate'); $('celebrate').onclick = null; clearTimeout(t); then && then(); };
    const t = setTimeout(done, 2600);
    $('celebrate').onclick = done;
  }
  let collageBlob = null, collageUrl = null;
  async function openFinish() {
    const n = count();
    $('finishEyebrow').textContent = n === 9 ? 'FULL HOUSE · 9/9' : `${n}/9 FOUND`;
    $('finishTitle').textContent = n === 9 ? 'You did it!' : 'Your card so far';
    $('finishNote').textContent = n === 9 ? 'Show this screen to the committee 💛' : `${9 - n} more to go. Keep meeting new friends!`;
    show('finish');
    $('collageImg').removeAttribute('src');
    collageBlob = await toBlob(await drawCollage(), .9);
    if (collageUrl) URL.revokeObjectURL(collageUrl);
    collageUrl = URL.createObjectURL(collageBlob);
    $('collageImg').src = collageUrl;
  }

  /* ---------------- start ---------------- */
  function showMe() {
    $('hiName').textContent = state.me;
    $('menuBtn').textContent = (state.me[0] || '?').toUpperCase();
  }
  function enterCard() {
    showMe();
    hide('welcome'); show('card');
    renderGrid();
  }
  async function init() {
    for (let i = 0; i < 9; i++) { const r = await getSq(i); if (r) setSquare(i, r); }
    state.me = ls.get(ME_KEY) || '';
    if (state.me) enterCard(); else show('welcome');
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  }

  $('nameForm').onsubmit = e => {
    e.preventDefault();
    const n = clean($('myName').value);
    if (!n) return;
    state.me = n; ls.set(ME_KEY, n); enterCard();
  };
  $('camClose').onclick = closeCam;
  $('shutter').onclick = snap;
  $('flip').onclick = () => { facing = facing === 'user' ? 'environment' : 'user'; startStream(); };
  $('fileInput').onchange = e => { fromFile(e.target.files[0]); e.target.value = ''; };
  $('friendName').oninput = () => { $('saveErr').hidden = true; clearTimeout(prevT); prevT = setTimeout(preview, 180); };
  $('saveForm').onsubmit = saveSquare;
  $('retake').onclick = () => { hide('save'); openCam(cur); };
  $('viewClose').onclick = () => hide('view');
  $('viewShare').onclick = () => downloadBlob(state.squares[cur].framed, photoName(cur));
  $('viewRedo').onclick = async () => {
    if (!confirm('Delete this photo and take a new one?')) return;
    await delSq(cur); setSquare(cur, null); hide('view'); renderGrid(); openCam(cur);
  };
  $('finishBtn').onclick = openFinish;
  $('finishClose').onclick = () => hide('finish');
  $('collageShare').onclick = () => collageBlob && downloadBlob(collageBlob, `human-bingo-${slug(state.me)}-${count()}of9.jpg`);
  $('menuBtn').onclick = () => show('menu');
  $('mClose').onclick = () => hide('menu');
  $('menu').onclick = e => { if (e.target.id === 'menu') hide('menu'); };
  $('mRename').onclick = () => {
    const n = prompt('Your name', state.me);
    if (n && clean(n)) { state.me = clean(n); ls.set(ME_KEY, state.me); showMe(); }
    hide('menu');
  };
  $('mReset').onclick = async () => {
    if (!confirm('Start a new card? All 9 photos on this card will be deleted from this phone.')) return;
    for (let i = 0; i < 9; i++) { await delSq(i); setSquare(i, null); }
    ls.del(ME_KEY); state.me = ''; $('myName').value = '';
    hide('menu'); hide('card'); show('welcome');
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopStream();
    else if (!$('cam').hidden) startStream();
  });

  init();
})();
