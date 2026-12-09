/* Event Engagement Kit · DEMO MODE storage
   Used only when API_URL in config.js is empty. Keeps a full fake "spreadsheet"
   in this browser (localStorage) so every page can be tried without a backend.
   Everything here is fictional sample data. */
(function () {
  'use strict';
  var KEY = 'kit-demo:v1';
  var state = null;

  var NAMES = ['Aisha Rahman', 'Bima Santoso', 'Clara Gomez', 'Dewi Anggraini', 'Ethan Brooks', 'Farah Nabila', 'Gilang Ramadhan', 'Hannah Lee',
    'Indra Kusuma', 'Jasmine Putri', 'Kevin Tan', 'Laila Hasan', 'Marco Silva', 'Nadia Safitri', 'Omar Haddad', 'Putri Ayu', 'Qila Maharani',
    'Rafi Hidayat', 'Sarah Lim', 'Tomas Novak', 'Umi Kalsum', 'Vina Oktaviani', 'Wulan Sari', 'Yusuf Akbar', 'Zahra Amalia', 'Adit Prasetyo',
    'Bella Chandra', 'Citra Lestari', 'Dimas Saputra', 'Elena Rossi', 'Fikri Maulana', 'Grace Wong', 'Hafiz Rahim', 'Intan Permata',
    'Joko Pranoto', 'Kirana Dewi', 'Lukas Meyer', 'Maya Sari', 'Nina Kartika', 'Oscar Reyes', 'Prita Handayani', 'Rina Marlina',
    'Sinta Wijaya', 'Tari Susanti', 'Utari Puspita', 'Vino Bastian', 'Winda Lestari', 'Yasmin Aulia'];
  var ROLES_ = ['Virtual Assistant', 'Executive Assistant', 'Social Media Manager', 'Freelance Designer', 'Customer Support Lead',
    'Bookkeeper', 'Project Coordinator', 'Content Writer', 'Online Business Manager', 'Data Entry Specialist'];
  var CITIES = ['Jakarta', 'Bogor', 'Depok', 'Tangerang', 'Bekasi', 'Bandung'];

  function rnd(seed) { return function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }; }

  function face(r, name) {
    // a simple hand-drawn looking portrait, made on a canvas (fictional, no real photos)
    var cv = document.createElement('canvas'); cv.width = cv.height = 240;
    var c = cv.getContext('2d');
    var bgs = ['#1f2a5c', '#2b1f5c', '#123c4a', '#3a1f4f', '#1c3550', '#40214a'];
    var skins = ['#f5d0b5', '#e8b48f', '#c98d63', '#a8693f', '#7a4a2a', '#f1c9a5'];
    var hairs = ['#1b1b1b', '#3b2416', '#6b3e1f', '#b07a3c', '#22d3ee', '#7c5cff', '#d9467a'];
    var shirts = ['#22d3ee', '#7c5cff', '#5eead4', '#f59e0b', '#ec4899', '#60a5fa'];
    c.fillStyle = bgs[Math.floor(r() * bgs.length)]; c.fillRect(0, 0, 240, 240);
    c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#0b1026';
    c.fillStyle = shirts[Math.floor(r() * shirts.length)];
    c.beginPath(); c.ellipse(120, 250, 95, 70, 0, Math.PI, 0); c.fill(); c.stroke();
    var skin = skins[Math.floor(r() * skins.length)], hair = hairs[Math.floor(r() * hairs.length)];
    c.fillStyle = skin; c.fillRect(104, 150, 32, 34);
    c.beginPath(); c.ellipse(120, 115, 58, 66, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = hair; c.beginPath();
    var style = Math.floor(r() * 3);
    if (style === 0) { c.ellipse(120, 78, 62, 36, 0, Math.PI, 0); c.fill(); }
    else if (style === 1) { c.ellipse(120, 92, 66, 62, 0, Math.PI * 1.02, Math.PI * 1.98); c.fill(); c.fillRect(56, 90, 18, 90); c.fillRect(166, 90, 18, 90); }
    else { c.ellipse(120, 70, 58, 26, 0, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#0b1026';
    c.beginPath(); c.arc(98, 118, 6, 0, 7); c.arc(142, 118, 6, 0, 7); c.fill();
    c.beginPath(); c.arc(120, 138, 22, .15 * Math.PI, .85 * Math.PI); c.stroke();
    if (r() > .6) { c.lineWidth = 3; c.strokeRect(82, 106, 30, 24); c.strokeRect(128, 106, 30, 24); c.beginPath(); c.moveTo(112, 116); c.lineTo(128, 116); c.stroke(); }
    c.fillStyle = 'rgba(255,120,140,.35)'; c.beginPath(); c.arc(86, 140, 9, 0, 7); c.arc(154, 140, 9, 0, 7); c.fill();
    return cv.toDataURL('image/jpeg', .8);
  }

  function seed() {
    var r = rnd(42), now = Date.now(), H = 3600e3, D = 24 * H;
    var t = function (ago) { return new Date(now - ago).toISOString(); };
    var s = { Settings: [], People: [], Points: [], Challenges: [], Submissions: [], Questions: [], FaceWall: [], Categories: [], Staff: [] };
    KitCore.DEFAULT_SETTINGS.forEach(function (x) { s.Settings.push({ key: x[0], value: x[1], note: x[2] }); });
    KitCore.DEFAULT_CATEGORIES.forEach(function (x) { s.Categories.push({ code: x[0], name: x[1], points: x[2], note: x[3] }); });
    KitCore.DEFAULT_CHALLENGES.forEach(function (x) { s.Challenges.push({ code: x[0], title: x[1], desc: x[2], points: x[3], proof: x[4], open: x[5], auto: x[6] }); });
    s.Staff = [
      { name: 'Demo Admin', email: 'admin@nexus-summit.example', role: 'ADMIN', pin: '1234' },
      { name: 'Check-in Desk', email: 'desk@nexus-summit.example', role: 'CHECKIN', pin: '2222' },
      { name: 'Q&A Moderator', email: 'moderator@nexus-summit.example', role: 'MODERATOR', pin: '3333' }
    ];
    var id = 0;
    var L = function (p, cat, pts, note, by, ago, ref) {
      s.Points.push({ id: 'L' + (++id), time: t(ago), pid: p.id, name: p.name, group: p.group, cat: cat, points: pts, note: note, by: by || 'System', ref: ref || '' });
    };
    NAMES.forEach(function (n, i) {
      var first = n.split(' ')[0].toLowerCase();
      var p = { id: 'NX-' + String(i + 1).padStart(3, '0'), name: n, email: first + (i + 1) + '@example.com', phone: '',
        org: ROLES_[Math.floor(r() * ROLES_.length)], city: CITIES[Math.floor(r() * CITIES.length)], group: 'Table ' + (i % 12 + 1),
        regAt: t((20 - i * .3) * D), checkinAt: '', checkinBy: '' };
      s.People.push(p);
      if (i < 20) { p.checkinAt = t((4 - i * .05) * H); p.checkinBy = 'Check-in Desk'; L(p, 'CHECKIN', 10, 'Checked in', 'Check-in Desk', (4 - i * .05) * H); L(p, 'EARLY', 10, 'Check-in #' + (i + 1), 'Check-in Desk', (4 - i * .05) * H); }
      else if (i < 32) { p.checkinAt = t((3 - (i - 20) * .05) * H); p.checkinBy = 'Check-in Desk'; L(p, 'CHECKIN', 10, 'Checked in', 'Check-in Desk', (3 - (i - 20) * .05) * H); }
      if (r() > .3) { s.Submissions.push({ id: 'S' + i + 'a', time: t((12 - i * .2) * D), pid: p.id, name: n, code: 'C1', proof: 'https://www.linkedin.com/posts/example-' + (i + 1), status: 'APPROVED', by: 'Demo Admin', at: t(10 * D), note: '' }); L(p, 'CHALLENGE', 30, 'C1 · Introduce yourself online', 'Demo Admin', 10 * D, 'S' + i + 'a'); }
      if (r() > .55) { s.Submissions.push({ id: 'S' + i + 'c', time: t((9 - i * .1) * D), pid: p.id, name: n, code: 'C3', proof: 'Meet three people who work with international clients.', status: 'APPROVED', by: 'Auto', at: t(9 * D), note: '' }); L(p, 'CHALLENGE', 15, 'C3 · Set your goal for the day', 'Auto', 9 * D, 'S' + i + 'c'); }
    });
    // waiting for review
    [3, 8, 15, 27].forEach(function (i, k) {
      var p = s.People[i];
      s.Submissions.push({ id: 'SP' + k, time: t((k + 1) * 2 * H), pid: p.id, name: p.name, code: k % 2 ? 'C2' : 'C1',
        proof: k % 2 ? 'Invited ' + NAMES[(i + 9) % NAMES.length] + ' (' + 'NX-0' + (10 + i) + ')' : 'https://www.instagram.com/p/example' + i, status: 'PENDING', by: '', at: '', note: '' });
    });
    // event-day points
    [[5, 'QUIZ', 30], [11, 'QUIZ', 30], [22, 'QUIZ', 30], [2, 'QUIZ', 10], [17, 'BINGO', 20], [9, 'BINGO', 20], [30, 'BINGO', 20]].forEach(function (x) {
      var p = s.People[x[0]]; L(p, x[1], x[2], x[1] === 'QUIZ' ? 'Quiz round 1' : 'Full card', 'Demo Admin', H);
    });
    // Face Wall
    for (var f = 0; f < 18; f++) {
      var p = s.People[(f * 7) % 40];
      s.FaceWall.push({ id: 'F' + f, time: t((30 - f) * H), pid: p.id, name: p.name, group: p.group, img: face(r, p.name), hidden: 'NO' });
      L(p, 'FACEWALL', 10, 'Face Wall drawing', 'System', (30 - f) * H, 'F' + f);
    }
    // Q&A
    var Q = [
      ['Keynote', 'How do you set your rates when you are just starting with international clients?', 'FEATURED'],
      ['Panel', 'What is the first thing a client checks on a portfolio?', 'APPROVED'],
      ['Panel', 'Is it better to niche down early or stay general for the first year?', 'APPROVED'],
      ['Clinics', 'Which AI tools save you the most time every week?', 'APPROVED'],
      ['General', 'How do you handle clients in very different time zones?', 'NEW'],
      ['Panel', 'What should a cold pitch message look like?', 'NEW'],
      ['Keynote', 'How do you stay motivated when you get no replies?', 'ANSWERED'],
      ['Clinics', 'Can you share a template for weekly client reports?', 'NEW']
    ];
    Q.forEach(function (q, i) {
      var p = s.People[(i * 5 + 1) % 40];
      s.Questions.push({ id: 'Q' + i, time: t((i + 1) * 9 * 60e3), pid: p.id, name: p.name, topic: q[0], text: q[1], status: q[2], awarded: q[2] === 'ANSWERED' ? 10 : '' });
      if (q[2] === 'ANSWERED') L(p, 'QNA', 10, q[1].slice(0, 60), 'Q&A Moderator', 30 * 60e3, 'Q' + i);
    });
    return s;
  }

  function load() {
    if (state) return state;
    try { state = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { state = null; }
    if (!state || !state.People) { state = seed(); save(); }
    return state;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked: demo still works for this visit */ } }

  window.KitDemo = {
    PINS: { ADMIN: '1234', CHECKIN: '2222', MODERATOR: '3333' },
    PARTICIPANT: { id: 'NX-007', email: 'gilang7@example.com' },
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} state = null; load(); },
    save: save,
    db: function () {
      var s = load();
      return {
        all: function (t) { return s[t] || (s[t] = []); },
        add: function (t, o) { (s[t] || (s[t] = [])).push(o); },
        set: function (t, row, patch) { Object.keys(patch).forEach(function (k) { row[k] = patch[k]; }); },
        del: function (t, row) { var a = s[t], i = a.indexOf(row); if (i >= 0) a.splice(i, 1); },
        settings: function () { var o = {}; s.Settings.forEach(function (r) { o[r.key] = r.value; }); return o; },
        now: function () { return new Date().toISOString(); },
        lock: function (fn) { return fn(); }
      };
    }
  };
})();
