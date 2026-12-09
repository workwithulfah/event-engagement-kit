/* =====================================================================
   EVENT ENGAGEMENT KIT · core logic
   ---------------------------------------------------------------------
   The SAME file runs in two places:
   • Google Apps Script (backend/Core.gs), with a Google Sheets adapter
   • The browser (assets/core.js), with a localStorage adapter = demo mode
   Every rule (registration, points, check-in, challenges, Q&A, Face Wall)
   lives here once, so the demo behaves exactly like the real system.
   An adapter ("db") must provide:
     all(table) · add(table, obj) · set(table, row, patch) · del(table, row)
     settings() · now() · lock(fn) · [mail(to, subject, html)]
   ===================================================================== */
var KitCore = (function () {
  'use strict';

  var SCHEMA = {
    Settings: [['key', 'Key'], ['value', 'Value'], ['note', 'Note']],
    People: [['id', 'Ticket ID'], ['name', 'Name'], ['email', 'Email'], ['phone', 'WhatsApp'], ['org', 'Role / Organization'],
      ['city', 'City'], ['group', 'Group'], ['regAt', 'Registered At'], ['checkinAt', 'Checked In At'], ['checkinBy', 'Checked In By']],
    Points: [['id', 'Log ID'], ['time', 'Time'], ['pid', 'Ticket ID'], ['name', 'Name'], ['group', 'Group'], ['cat', 'Category'],
      ['points', 'Points'], ['note', 'Note'], ['by', 'Added By'], ['ref', 'Reference']],
    Challenges: [['code', 'Code'], ['title', 'Title'], ['desc', 'Description'], ['points', 'Points'],
      ['proof', 'Proof (LINK / TEXT / NONE)'], ['open', 'Open (YES / NO)'], ['auto', 'Auto Approve (YES / NO)']],
    Submissions: [['id', 'Submission ID'], ['time', 'Time'], ['pid', 'Ticket ID'], ['name', 'Name'], ['code', 'Challenge'],
      ['proof', 'Proof'], ['status', 'Status'], ['by', 'Reviewed By'], ['at', 'Reviewed At'], ['note', 'Reviewer Note']],
    Questions: [['id', 'Question ID'], ['time', 'Time'], ['pid', 'Ticket ID'], ['name', 'Name'], ['topic', 'Topic'],
      ['text', 'Question'], ['status', 'Status'], ['awarded', 'Points Given']],
    FaceWall: [['id', 'Drawing ID'], ['time', 'Time'], ['pid', 'Ticket ID'], ['name', 'Name'], ['group', 'Group'],
      ['img', 'Image'], ['hidden', 'Hidden (YES / NO)']],
    Categories: [['code', 'Code'], ['name', 'Name'], ['points', 'Default Points'], ['note', 'Note']],
    Staff: [['name', 'Name'], ['email', 'Email'], ['role', 'Role (ADMIN / CHECKIN / MODERATOR)'], ['pin', 'PIN']]
  };

  var DEFAULT_SETTINGS = [
    ['ID_PREFIX', 'NX', 'Ticket ID prefix. NX gives NX-001, NX-002, ...'],
    ['GROUP_COUNT', '12', 'Number of table groups. New registrants are spread evenly'],
    ['GROUP_LABEL', 'Table', 'What a group is called: Table, Team, Squad, ...'],
    ['REG_OPEN', 'YES', 'YES = registration form is open'],
    ['MAX_PARTICIPANTS', '200', 'Registration closes automatically at this number'],
    ['CHECKIN_POINTS', '10', 'Points for checking in on event day'],
    ['EARLY_N', '20', 'The first N people to check in get a bonus'],
    ['EARLY_BONUS', '10', 'Bonus points for the first N check-ins'],
    ['FW_OPEN', 'YES', 'YES = Face Wall drawing is open'],
    ['FW_POINTS', '10', 'Points for the first Face Wall drawing'],
    ['QNA_OPEN', 'YES', 'YES = participants can send questions'],
    ['QNA_AUTO_APPROVE', 'NO', 'YES = new questions appear on the big screen right away'],
    ['QNA_SESSION', 'Panel: Landing International Clients', 'Session title shown on the Q&A screen'],
    ['QNA_TOPICS', 'Keynote|Panel|Clinics|General', 'Question topics, separated by |'],
    ['QNA_POINTS', '10', 'Points when the moderator rewards a question'],
    ['QNA_MAX_AWARDS', '2', 'Max rewarded questions per person'],
    ['QNA_MAX_PER_PERSON', '5', 'Max questions one person can send (spam guard)'],
    ['SHOW_LEADERBOARD', 'YES', 'YES = participants can see the leaderboard'],
    ['LEADERBOARD_SIZE', '10', 'How many people the public leaderboard shows'],
    ['SEND_TICKET_EMAIL', 'NO', 'YES = email the ticket ID to new registrants (uses your Gmail quota)'],
    ['SITE_URL', '', 'Your website address, used in the ticket email']
  ];

  var DEFAULT_CATEGORIES = [
    ['CHECKIN', 'Event-day check-in', 10, 'Added automatically when the QR is scanned'],
    ['EARLY', 'Early check-in bonus', 10, 'Added automatically for the first N check-ins'],
    ['CHALLENGE', 'Pre-event challenge', 0, 'Added automatically when a challenge is approved'],
    ['FACEWALL', 'Face Wall drawing', 10, 'Added automatically for the first drawing'],
    ['QNA', 'Question rewarded in Q&A', 10, 'Added by the moderator'],
    ['QUIZ', 'Quiz winner', 30, 'Rank 1-3 = 30, rank 4-10 = 10'],
    ['BINGO', 'Human Bingo complete', 20, 'Show your full 9/9 card to the committee'],
    ['PITCH', 'Group Pitch Battle', 30, 'Use "group" so every member gets the points'],
    ['BEST_GROUP', 'Best table group', 30, ''],
    ['ADJUST', 'Manual adjustment', 0, 'Can be negative']
  ];

  var DEFAULT_CHALLENGES = [
    ['C1', 'Introduce yourself online', 'Post a short intro on LinkedIn or Instagram with #NexusSummit2026 and tell people why you are coming. Paste the post link.', 30, 'LINK', 'YES', 'NO'],
    ['C2', 'Bring a friend', 'Invite a friend to register. Type their name and ticket ID.', 20, 'TEXT', 'YES', 'NO'],
    ['C3', 'Set your goal for the day', 'In one or two sentences: what do you want to walk away with? (approved automatically)', 15, 'TEXT', 'YES', 'YES']
  ];

  var ROLES = {
    ADMIN: { checkin: 1, review: 1, award: 1, people: 1, qna: 1, wall: 1, undoAll: 1 },
    CHECKIN: { checkin: 1, award: 1, people: 1 },
    MODERATOR: { qna: 1, wall: 1 }
  };

  /* ---------------- helpers ---------------- */
  function fail(msg) { throw new Error(msg); }
  function str(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function yes(v) { return /^(yes|ya|y|true|1)$/i.test(str(v)); }
  function ms(v) { if (!v) return 0; if (v instanceof Date) return v.getTime(); var t = Date.parse(v); return isNaN(t) ? 0 : t; }
  function iso(v) { var t = ms(v); return t ? new Date(t).toISOString() : ''; }
  function normId(v) { return str(v).toUpperCase().replace(/\s+/g, ''); }
  function normEmail(v) { return str(v).toLowerCase(); }
  function clean(v, max) { return str(v).replace(/\s+/g, ' ').slice(0, max || 200); }
  function uid(p) { return p + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase(); }
  function byTimeDesc(a, b) { return ms(b.time) - ms(a.time); }

  function settings(db) {
    var s = {}, raw = db.settings() || {};
    DEFAULT_SETTINGS.forEach(function (d) { s[d[0]] = d[1]; });
    Object.keys(raw).forEach(function (k) { if (str(raw[k]) !== '') s[k] = str(raw[k]); });
    return s;
  }

  function person(db, auth) {
    auth = auth || {};
    var id = normId(auth.id), email = normEmail(auth.email);
    if (!id || !email) fail('Enter your ticket ID and email.');
    var p = db.all('People').filter(function (r) { return normId(r.id) === id; })[0];
    if (!p || normEmail(p.email) !== email) fail('Ticket ID and email do not match. Check your ticket.');
    return p;
  }

  function staff(db, pin, perm) {
    pin = str(pin);
    if (!/^\d{4,8}$/.test(pin)) fail('Enter your committee PIN.');
    var s = db.all('Staff').filter(function (r) { return str(r.pin) === pin; })[0];
    if (!s) fail('PIN not recognised.');
    var role = str(s.role).toUpperCase(), perms = ROLES[role];
    if (!perms) fail('Your role "' + role + '" is not valid. Use ADMIN, CHECKIN or MODERATOR.');
    if (perm && !perms[perm]) fail('Your role (' + role + ') cannot do this.');
    return { name: str(s.name) || 'Committee', role: role, perms: perms };
  }

  function totals(db) {
    var t = {};
    db.all('Points').forEach(function (r) { var k = normId(r.pid); t[k] = (t[k] || 0) + num(r.points); });
    return t;
  }

  function ranking(db) {
    var t = totals(db);
    return db.all('People').map(function (p) {
      return { id: normId(p.id), name: str(p.name), group: str(p.group), points: t[normId(p.id)] || 0 };
    }).sort(function (a, b) { return b.points - a.points || a.name.localeCompare(b.name); });
  }

  function addPoints(db, p, cat, points, note, by, ref) {
    var row = { id: uid('L'), time: db.now(), pid: normId(p.id), name: str(p.name), group: str(p.group), cat: cat,
      points: num(points), note: clean(note, 200), by: by || 'System', ref: ref || '' };
    db.add('Points', row);
    return row;
  }

  function catName(db, code) {
    var c = db.all('Categories').filter(function (r) { return str(r.code).toUpperCase() === code; })[0];
    return c ? str(c.name) : code;
  }

  function challenges(db) {
    return db.all('Challenges').filter(function (c) { return str(c.code); }).map(function (c) {
      return { code: str(c.code).toUpperCase(), title: str(c.title), desc: str(c.desc), points: num(c.points),
        proof: (str(c.proof).toUpperCase() || 'TEXT'), open: yes(c.open), auto: yes(c.auto) };
    });
  }

  function ticketOf(p) {
    return { id: normId(p.id), name: str(p.name), email: normEmail(p.email), group: str(p.group), regAt: iso(p.regAt), checkinAt: iso(p.checkinAt) };
  }

  /* ---------------- public API ---------------- */
  var api = {};

  api.info = function (db) {
    var s = settings(db), n = db.all('People').length;
    return {
      regOpen: yes(s.REG_OPEN) && n < num(s.MAX_PARTICIPANTS), registered: n, max: num(s.MAX_PARTICIPANTS),
      groupLabel: s.GROUP_LABEL, groupCount: num(s.GROUP_COUNT),
      challenges: challenges(db).filter(function (c) { return c.open; }),
      qnaOpen: yes(s.QNA_OPEN), qnaTopics: s.QNA_TOPICS.split('|').map(str).filter(String), qnaSession: s.QNA_SESSION,
      fwOpen: yes(s.FW_OPEN), showBoard: yes(s.SHOW_LEADERBOARD),
      points: { checkin: num(s.CHECKIN_POINTS), early: num(s.EARLY_BONUS), earlyN: num(s.EARLY_N), fw: num(s.FW_POINTS), qna: num(s.QNA_POINTS) }
    };
  };

  api.register = function (db, f) {
    f = f || {};
    var s = settings(db);
    var name = clean(f.name, 60), email = normEmail(f.email);
    if (name.length < 2) fail('Please enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fail('Please enter a valid email address.');
    var people = db.all('People');
    var same = people.filter(function (r) { return normEmail(r.email) === email; })[0];
    if (same) { var t = ticketOf(same); t.existing = true; return t; }
    if (!yes(s.REG_OPEN)) fail('Registration is closed.');
    if (people.length >= num(s.MAX_PARTICIPANTS)) fail('Sorry, all seats are taken.');

    var prefix = str(s.ID_PREFIX).toUpperCase() || 'EV', max = 0;
    people.forEach(function (r) { var m = /-(\d+)$/.exec(normId(r.id)); if (m) max = Math.max(max, Number(m[1])); });
    var id = prefix + '-' + String(max + 1).padStart(3, '0');

    var G = Math.max(1, num(s.GROUP_COUNT)), counts = [];
    for (var i = 0; i < G; i++) counts.push(0);
    people.forEach(function (r) { var m = /(\d+)$/.exec(str(r.group)); if (m && m[1] <= G) counts[m[1] - 1]++; });
    var g = counts.indexOf(Math.min.apply(null, counts));

    var row = { id: id, name: name, email: email, phone: clean(f.phone, 30), org: clean(f.org, 80), city: clean(f.city, 40),
      group: s.GROUP_LABEL + ' ' + (g + 1), regAt: db.now(), checkinAt: '', checkinBy: '' };
    db.add('People', row);

    if (yes(s.SEND_TICKET_EMAIL) && db.mail) {
      try {
        db.mail(email, 'Your ticket: ' + id, '<p>Hi ' + name + ',</p><p>You are registered! Your ticket ID is <b style="font-size:20px">' + id +
          '</b> (' + row.group + ').</p><p>Open the Participant Hub with this ID and your email to collect points' +
          (s.SITE_URL ? ': <a href="' + s.SITE_URL + '/hub.html">' + s.SITE_URL + '/hub.html</a>' : '.') + '</p><p>See you there!</p>');
      } catch (e) { /* email is optional: never block a registration */ }
    }
    return ticketOf(row);
  };

  api.ticket = function (db, email) {
    email = normEmail(email);
    var p = db.all('People').filter(function (r) { return normEmail(r.email) === email; })[0];
    if (!p) fail('No ticket found for this email.');
    return ticketOf(p);
  };

  api.me = function (db, auth) {
    var p = person(db, auth), id = normId(p.id), s = settings(db);
    var rank = ranking(db), pos = 0, total = 0;
    rank.forEach(function (r, i) { if (r.id === id) { pos = i + 1; total = r.points; } });
    var subs = db.all('Submissions').filter(function (r) { return normId(r.pid) === id; }).sort(byTimeDesc);
    var cats = {};
    db.all('Categories').forEach(function (c) { cats[str(c.code).toUpperCase()] = str(c.name); });
    var history = db.all('Points').filter(function (r) { return normId(r.pid) === id; }).sort(byTimeDesc).map(function (r) {
      return { time: iso(r.time), label: cats[str(r.cat).toUpperCase()] || str(r.cat), note: str(r.note), points: num(r.points) };
    });
    var list = challenges(db).filter(function (c) { return c.open; }).map(function (c) {
      var mine = subs.filter(function (x) { return str(x.code).toUpperCase() === c.code; })[0];
      c.status = mine ? str(mine.status) : ''; c.reviewNote = mine ? str(mine.note) : '';
      return c;
    });
    var drew = db.all('FaceWall').some(function (r) { return normId(r.pid) === id; });
    var qs = db.all('Questions').filter(function (r) { return normId(r.pid) === id; }).length;
    return { p: ticketOf(p), total: total, rank: pos, of: rank.length, history: history, challenges: list,
      drew: drew, questions: qs, showBoard: yes(s.SHOW_LEADERBOARD), fwOpen: yes(s.FW_OPEN), qnaOpen: yes(s.QNA_OPEN) };
  };

  api.submit = function (db, auth, code, proof) {
    var p = person(db, auth), id = normId(p.id);
    code = str(code).toUpperCase();
    var c = challenges(db).filter(function (x) { return x.code === code; })[0];
    if (!c || !c.open) fail('This challenge is not open.');
    proof = clean(proof, 1000);
    if (c.proof === 'LINK' && !/^https?:\/\/\S+\.\S+/.test(proof)) fail('Please paste a full link that starts with https://');
    if (c.proof === 'TEXT' && proof.length < 3) fail('Please write your answer.');
    var prev = db.all('Submissions').filter(function (r) {
      return normId(r.pid) === id && str(r.code).toUpperCase() === code && str(r.status) !== 'REJECTED';
    })[0];
    if (prev) fail('You already sent this challenge.');
    var row = { id: uid('S'), time: db.now(), pid: id, name: str(p.name), code: code, proof: proof,
      status: c.auto ? 'APPROVED' : 'PENDING', by: c.auto ? 'Auto' : '', at: c.auto ? db.now() : '', note: '' };
    db.add('Submissions', row);
    if (c.auto) addPoints(db, p, 'CHALLENGE', c.points, c.code + ' · ' + c.title, 'Auto', row.id);
    return { status: row.status, points: c.auto ? c.points : 0 };
  };

  api.board = function (db, pin) {
    var s = settings(db), full = false;
    if (pin) { staff(db, pin); full = true; }
    if (!full && !yes(s.SHOW_LEADERBOARD)) return { hidden: true };
    var rank = ranking(db), groups = {};
    rank.forEach(function (r) {
      if (!r.group) return;
      var g = groups[r.group] || (groups[r.group] = { group: r.group, points: 0, members: 0 });
      g.points += r.points; g.members++;
    });
    var gl = Object.keys(groups).map(function (k) { return groups[k]; }).sort(function (a, b) { return b.points - a.points; });
    var people = full ? rank : rank.slice(0, num(s.LEADERBOARD_SIZE) || 10).map(function (r) { return { name: r.name, group: r.group, points: r.points }; });
    return { people: people, groups: gl, total: rank.length, at: new Date().toISOString() };
  };

  /* ---------------- Q&A ---------------- */
  api.ask = function (db, auth, topic, text) {
    var p = person(db, auth), s = settings(db), id = normId(p.id);
    if (!yes(s.QNA_OPEN)) fail('Questions are closed for now.');
    text = clean(text, 300);
    if (text.length < 8) fail('Your question is too short.');
    var mine = db.all('Questions').filter(function (r) { return normId(r.pid) === id; });
    if (mine.length >= num(s.QNA_MAX_PER_PERSON)) fail('You have reached the question limit.');
    if (mine.some(function (r) { return str(r.text).toLowerCase() === text.toLowerCase(); })) fail('You already sent this question.');
    var row = { id: uid('Q'), time: db.now(), pid: id, name: str(p.name), topic: clean(topic, 60) || 'General', text: text,
      status: yes(s.QNA_AUTO_APPROVE) ? 'APPROVED' : 'NEW', awarded: '' };
    db.add('Questions', row);
    return { id: row.id, status: row.status };
  };

  api.myQs = function (db, auth) {
    var id = normId(person(db, auth).id);
    return db.all('Questions').filter(function (r) { return normId(r.pid) === id; }).sort(byTimeDesc).map(function (r) {
      return { text: str(r.text), topic: str(r.topic), status: str(r.status), awarded: num(r.awarded), time: iso(r.time) };
    });
  };

  api.qnaLive = function (db) {
    var s = settings(db), qs = db.all('Questions').slice().sort(byTimeDesc), featured = null, approved = [];
    qs.forEach(function (r) {
      var q = { id: str(r.id), name: str(r.name), topic: str(r.topic), text: str(r.text) };
      if (str(r.status) === 'FEATURED') featured = q;
      else if (str(r.status) === 'APPROVED' && approved.length < 20) approved.push(q);
    });
    return { open: yes(s.QNA_OPEN), session: s.QNA_SESSION, featured: featured, approved: approved, count: qs.length };
  };

  api.qnaBoard = function (db, pin) {
    staff(db, pin, 'qna');
    var s = settings(db);
    return { max: num(s.QNA_MAX_AWARDS), pts: num(s.QNA_POINTS), items: db.all('Questions').slice().sort(byTimeDesc).map(function (r) {
      return { id: str(r.id), time: iso(r.time), pid: normId(r.pid), name: str(r.name), topic: str(r.topic), text: str(r.text),
        status: str(r.status), awarded: num(r.awarded) };
    }) };
  };

  api.qnaSet = function (db, pin, qid, status) {
    staff(db, pin, 'qna');
    status = str(status).toUpperCase();
    if (['NEW', 'APPROVED', 'FEATURED', 'ANSWERED', 'HIDDEN'].indexOf(status) < 0) fail('Unknown status.');
    var qs = db.all('Questions'), q = qs.filter(function (r) { return str(r.id) === qid; })[0];
    if (!q) fail('Question not found.');
    if (status === 'FEATURED') qs.forEach(function (r) { if (r !== q && str(r.status) === 'FEATURED') db.set('Questions', r, { status: 'ANSWERED' }); });
    db.set('Questions', q, { status: status });
    return { id: qid, status: status };
  };

  api.qnaAward = function (db, pin, qid) {
    var st = staff(db, pin, 'qna'), s = settings(db);
    var q = db.all('Questions').filter(function (r) { return str(r.id) === qid; })[0];
    if (!q) fail('Question not found.');
    if (num(q.awarded)) fail('Points were already given for this question.');
    var pid = normId(q.pid);
    var given = db.all('Questions').filter(function (r) { return normId(r.pid) === pid && num(r.awarded); }).length;
    if (given >= num(s.QNA_MAX_AWARDS)) fail(str(q.name) + ' already reached the max of ' + s.QNA_MAX_AWARDS + ' rewarded questions.');
    var p = db.all('People').filter(function (r) { return normId(r.id) === pid; })[0];
    if (!p) fail('Participant not found.');
    addPoints(db, p, 'QNA', num(s.QNA_POINTS), clean(q.text, 80), st.name, str(q.id));
    db.set('Questions', q, { awarded: num(s.QNA_POINTS) });
    return { points: num(s.QNA_POINTS) };
  };

  /* ---------------- Face Wall ---------------- */
  api.fwSave = function (db, auth, img) {
    var p = person(db, auth), s = settings(db), id = normId(p.id);
    if (!yes(s.FW_OPEN)) fail('The Face Wall is closed.');
    img = String(img || '');
    if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(img)) fail('Drawing could not be read. Please try again.');
    if (img.length > 48000) fail('Drawing is too large. Please try again.');
    var old = db.all('FaceWall').filter(function (r) { return normId(r.pid) === id; })[0];
    if (old) { db.set('FaceWall', old, { img: img, time: db.now() }); return { id: str(old.id), points: 0, updated: true }; }
    var row = { id: uid('F'), time: db.now(), pid: id, name: str(p.name), group: str(p.group), img: img, hidden: 'NO' };
    db.add('FaceWall', row);
    var pts = num(s.FW_POINTS);
    if (pts) addPoints(db, p, 'FACEWALL', pts, 'Face Wall drawing', 'System', row.id);
    return { id: row.id, points: pts };
  };

  api.fwMine = function (db, auth) {
    var id = normId(person(db, auth).id);
    var r = db.all('FaceWall').filter(function (x) { return normId(x.pid) === id; })[0];
    return r ? { id: str(r.id), img: str(r.img) } : null;
  };

  api.fwWall = function (db) {
    return db.all('FaceWall').filter(function (r) { return !yes(r.hidden); }).sort(byTimeDesc).map(function (r) {
      return { id: str(r.id), name: str(r.name), group: str(r.group), v: ms(r.time) };
    });
  };

  api.fwImgs = function (db, ids) {
    var want = {}, out = {};
    (ids || []).slice(0, 24).forEach(function (i) { want[str(i)] = 1; });
    db.all('FaceWall').forEach(function (r) { if (want[str(r.id)] && !yes(r.hidden)) out[str(r.id)] = str(r.img); });
    return out;
  };

  api.fwAdmin = function (db, pin) {
    staff(db, pin, 'wall');
    return db.all('FaceWall').slice().sort(byTimeDesc).map(function (r) {
      return { id: str(r.id), name: str(r.name), group: str(r.group), hidden: yes(r.hidden), img: str(r.img) };
    });
  };

  api.fwHide = function (db, pin, fid, hide) {
    staff(db, pin, 'wall');
    var r = db.all('FaceWall').filter(function (x) { return str(x.id) === fid; })[0];
    if (!r) fail('Drawing not found.');
    db.set('FaceWall', r, { hidden: hide ? 'YES' : 'NO' });
    return { id: fid, hidden: !!hide };
  };

  /* ---------------- committee ---------------- */
  api.staffLogin = function (db, pin) {
    var st = staff(db, pin);
    var cats = db.all('Categories').filter(function (c) { return str(c.code); }).map(function (c) {
      return { code: str(c.code).toUpperCase(), name: str(c.name), points: num(c.points) };
    });
    return { name: st.name, role: st.role, perms: st.perms, cats: cats, groupLabel: settings(db).GROUP_LABEL };
  };

  api.stats = function (db, pin) {
    staff(db, pin);
    var people = db.all('People');
    return {
      registered: people.length, checkedIn: people.filter(function (r) { return ms(r.checkinAt); }).length,
      pending: db.all('Submissions').filter(function (r) { return str(r.status) === 'PENDING'; }).length,
      questions: db.all('Questions').filter(function (r) { return str(r.status) === 'NEW'; }).length,
      drawings: db.all('FaceWall').length,
      points: db.all('Points').reduce(function (a, r) { return a + num(r.points); }, 0)
    };
  };

  api.people = function (db, pin) {
    staff(db, pin, 'people');
    var t = totals(db);
    return db.all('People').map(function (p) {
      var x = ticketOf(p); x.points = t[x.id] || 0; x.org = str(p.org); return x;
    });
  };

  api.checkin = function (db, pin, code) {
    var st = staff(db, pin, 'checkin'), s = settings(db);
    var raw = str(code), id = normId(raw);
    var m = /([A-Z]{1,6}-\d{1,5})/.exec(id); if (m) id = m[1];   // QR may carry extra text
    var p = db.all('People').filter(function (r) { return normId(r.id) === id; })[0];
    if (!p) fail('Ticket "' + raw + '" not found.');
    if (ms(p.checkinAt)) return { p: ticketOf(p), already: true, points: 0 };
    var before = db.all('People').filter(function (r) { return ms(r.checkinAt); }).length;
    db.set('People', p, { checkinAt: db.now(), checkinBy: st.name });
    var pts = 0;
    if (num(s.CHECKIN_POINTS)) { addPoints(db, p, 'CHECKIN', num(s.CHECKIN_POINTS), 'Checked in', st.name); pts += num(s.CHECKIN_POINTS); }
    if (before < num(s.EARLY_N) && num(s.EARLY_BONUS)) {
      addPoints(db, p, 'EARLY', num(s.EARLY_BONUS), 'Check-in #' + (before + 1), st.name); pts += num(s.EARLY_BONUS);
    }
    return { p: ticketOf(p), already: false, points: pts, order: before + 1 };
  };

  api.subs = function (db, pin) {
    staff(db, pin, 'review');
    var titles = {};
    challenges(db).forEach(function (c) { titles[c.code] = c.title; });
    return db.all('Submissions').slice().sort(byTimeDesc).map(function (r) {
      return { id: str(r.id), time: iso(r.time), pid: normId(r.pid), name: str(r.name), code: str(r.code),
        title: titles[str(r.code).toUpperCase()] || str(r.code), proof: str(r.proof), status: str(r.status), by: str(r.by), note: str(r.note) };
    });
  };

  api.review = function (db, pin, sid, approve, note) {
    var st = staff(db, pin, 'review');
    var r = db.all('Submissions').filter(function (x) { return str(x.id) === sid; })[0];
    if (!r) fail('Submission not found.');
    if (str(r.status) !== 'PENDING') fail('This submission was already reviewed (' + str(r.status) + ').');
    var c = challenges(db).filter(function (x) { return x.code === str(r.code).toUpperCase(); })[0];
    db.set('Submissions', r, { status: approve ? 'APPROVED' : 'REJECTED', by: st.name, at: db.now(), note: clean(note, 200) });
    if (approve) {
      var p = db.all('People').filter(function (x) { return normId(x.id) === normId(r.pid); })[0];
      if (p && c) addPoints(db, p, 'CHALLENGE', c.points, c.code + ' · ' + c.title, st.name, str(r.id));
    }
    return { id: sid, status: approve ? 'APPROVED' : 'REJECTED' };
  };

  api.award = function (db, pin, targets, cat, points, note) {
    var st = staff(db, pin, 'award');
    cat = str(cat).toUpperCase();
    if (!db.all('Categories').some(function (c) { return str(c.code).toUpperCase() === cat; })) fail('Pick a category.');
    points = num(points);
    if (!points) fail('Points cannot be 0.');
    var people = db.all('People'), hit = {}, list = [];
    (targets || []).forEach(function (t) {
      t = str(t);
      if (/^GROUP:/i.test(t)) {
        var g = t.slice(6).toLowerCase();
        people.forEach(function (p) { if (str(p.group).toLowerCase() === g) hit[normId(p.id)] = p; });
      } else {
        var p = people.filter(function (x) { return normId(x.id) === normId(t); })[0];
        if (!p) fail('Ticket "' + t + '" not found.');
        hit[normId(p.id)] = p;
      }
    });
    Object.keys(hit).forEach(function (k) { list.push(addPoints(db, hit[k], cat, points, note || catName(db, cat), st.name)); });
    if (!list.length) fail('Choose at least one participant or group.');
    return { count: list.length, points: points };
  };

  api.logs = function (db, pin) {
    staff(db, pin, 'award');
    return db.all('Points').slice().sort(byTimeDesc).slice(0, 150).map(function (r) {
      return { id: str(r.id), time: iso(r.time), pid: normId(r.pid), name: str(r.name), cat: str(r.cat), points: num(r.points), note: str(r.note), by: str(r.by) };
    });
  };

  api.undo = function (db, pin, lid) {
    var st = staff(db, pin, 'award');
    var r = db.all('Points').filter(function (x) { return str(x.id) === lid; })[0];
    if (!r) fail('Log not found.');
    if (!st.perms.undoAll && str(r.by) !== st.name) fail('You can only remove points you added yourself.');
    db.del('Points', r);
    return { id: lid };
  };

  /* ---------------- router ---------------- */
  var WRITES = { register: 1, submit: 1, ask: 1, qnaSet: 1, qnaAward: 1, fwSave: 1, fwHide: 1, checkin: 1, review: 1, award: 1, undo: 1 };

  function handle(db, fn, args) {
    var f = api[fn];
    if (!f || fn.charAt(0) === '_') fail('Unknown action: ' + fn);
    var call = function () { return f.apply(null, [db].concat(args || [])); };
    return WRITES[fn] ? db.lock(call) : call();
  }

  return {
    SCHEMA: SCHEMA, DEFAULT_SETTINGS: DEFAULT_SETTINGS, DEFAULT_CATEGORIES: DEFAULT_CATEGORIES,
    DEFAULT_CHALLENGES: DEFAULT_CHALLENGES, ROLES: ROLES, WRITES: WRITES, api: api, handle: handle
  };
})();
if (typeof module !== 'undefined') module.exports = KitCore;
