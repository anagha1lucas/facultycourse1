/* =========================================================
   Faculty Academic Portal - application logic
   Pure vanilla JavaScript. All content comes from JSON files.
   You normally never need to edit this file.
   ========================================================= */
(function () {
  'use strict';

  const CFG = window.SITE_CONFIG || {};
  const F = CFG.faculty || {};
  const C = CFG.college || {};
  const CURRENT_YEAR = normYear(CFG.currentAcademicYear || '');
  const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
  const INDEX_URL = 'materials/academic-index.json';

  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()) : []);

  /* ---------- helpers: years, paths, urls ---------- */
  function normYear(y) {
    return String(y == null ? '' : y).replace(/[–—]/g, '-').trim();
  }
  function startYear(y) {
    const m = normYear(y).match(/^(\d{4})/);
    return m ? parseInt(m[1], 10) : NaN;
  }
  function isArchivedYear(y) {
    const a = startYear(y), b = startYear(CURRENT_YEAR);
    return !isNaN(a) && !isNaN(b) && a < b;
  }
  function isSafeRelPath(p) {
    if (typeof p !== 'string' || !p || p.length > 500) return false;
    let d;
    try { d = decodeURIComponent(p); } catch (e) { return false; }
    for (const s of [p, d]) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return false; // URL scheme
      if (s.startsWith('/') || s.includes('\\')) return false;
      if (/[\u0000-\u001f]/.test(s)) return false;
      if (s.split('/').some((seg) => seg === '..' || seg === '.')) return false;
    }
    return true;
  }
  function subjectBase(path) {
    if (!isSafeRelPath(path) || !path.startsWith('materials/')) return null;
    return path.endsWith('/') ? path : path + '/';
  }
  function fileURL(base, file) {
    if (!isSafeRelPath(file)) return null;
    return base + file.split('/').filter(Boolean).map(encodeURIComponent).join('/');
  }
  function extOf(file) {
    const m = String(file || '').toLowerCase().match(/\.([a-z0-9+]+)$/);
    return m ? m[1] : '';
  }
  function natural(a, b) { return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' }); }
  function prettyCat(slug) {
    const map = {
      'syllabus': 'Syllabus', 'lecture-notes': 'Lecture Notes', 'presentations': 'Presentations',
      'assignments': 'Assignments', 'lab-manuals': 'Lab Manuals', 'lab-materials': 'Lab Materials',
      'sample-programs': 'Sample Programs', 'question-papers': 'Question Papers',
      'references': 'References', 'additional-resources': 'Additional Resources'
    };
    return map[slug] || String(slug).replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }
  const slug = (s) => String(s || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  /* ---------- data loading ---------- */
  async function fetchJSON(url) {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + url);
    return res.json();
  }

  async function loadIndex() {
    try {
      const data = await fetchJSON(INDEX_URL);
      const raw = Array.isArray(data && data.subjects) ? data.subjects : [];
      const subjects = [];
      let skipped = 0;
      raw.forEach((s) => {
        const base = s && typeof s.path === 'string' ? subjectBase(s.path) : null;
        if (!s || !SAFE_ID.test(String(s.id || '')) || !base || !s.subjectName || !s.academicYear || !s.branch || !s.semester) {
          skipped++;
          return;
        }
        subjects.push({
          id: String(s.id),
          academicYear: normYear(s.academicYear),
          branch: String(s.branch),
          semester: String(s.semester),
          subjectName: String(s.subjectName),
          subjectCode: String(s.subjectCode || ''),
          _base: base
        });
      });
      return { subjects, skipped, error: null };
    } catch (err) {
      return { subjects: [], skipped: 0, error: err };
    }
  }

  const bundleCache = new Map();
  function loadBundle(entry) {
    if (bundleCache.has(entry.id)) return bundleCache.get(entry.id);
    const p = (async () => {
      const out = { subject: null, materials: [], skipped: 0, errors: [] };
      try {
        const s = await fetchJSON(entry._base + 'subject.json');
        const modules = (Array.isArray(s.modules) ? s.modules : [])
          .filter((m) => m && m.id != null && m.name)
          .map((m) => ({ id: String(m.id), name: String(m.name) }));
        out.subject = {
          subjectName: String(s.subjectName || entry.subjectName),
          subjectCode: String(s.subjectCode || entry.subjectCode),
          academicYear: normYear(s.academicYear || entry.academicYear),
          branch: String(s.branch || entry.branch),
          semester: String(s.semester || entry.semester),
          scheme: String(s.scheme || ''),
          description: String(s.description || ''),
          syllabus: Array.isArray(s.syllabus) ? s.syllabus.map(String) : (typeof s.syllabus === 'string' ? [s.syllabus] : []),
          demo: s.demo === true,
          modules
        };
      } catch (e) { out.errors.push('subject.json could not be loaded (' + e.message + ')'); }
      try {
        const m = await fetchJSON(entry._base + 'materials.json');
        (Array.isArray(m && m.materials) ? m.materials : []).forEach((x) => {
          if (!x || !x.title || !isSafeRelPath(x.file) || !fileURL(entry._base, x.file)) { out.skipped++; return; }
          out.materials.push({
            title: String(x.title),
            category: slug(x.category) || 'additional-resources',
            module: x.module == null ? '' : String(x.module),
            file: String(x.file),
            ext: extOf(x.file) || slug(x.type),
            description: String(x.description || ''),
            date: String(x.date || ''),
            demo: x.demo === true
          });
        });
      } catch (e) { out.errors.push('materials.json could not be loaded (' + e.message + ')'); }
      return out;
    })();
    bundleCache.set(entry.id, p);
    return p;
  }

  /* ---------- shared UI pieces ---------- */
  function stateBox(title, msg, cls, extra) {
    return `<div class="state ${cls || ''}" role="${cls === 'error' ? 'alert' : 'status'}"><h3>${esc(title)}</h3><p>${esc(msg)}</p>${extra || ''}</div>`;
  }
  const loadingBox = (t) => `<div class="state" role="status" aria-live="polite"><div class="spinner"></div><p>${esc(t || 'Loading…')}</p></div>`;

  const EXAMPLE_INDEX = JSON.stringify({
    subjects: [{
      id: '2026-2027-cse-s5-example-subject', academicYear: '2026-2027', branch: 'CSE', semester: 'S5',
      subjectName: 'Your Subject Name', subjectCode: 'YOUR-CODE', path: 'materials/2026-2027/cse/s5/example-subject/'
    }]
  }, null, 2);

  function emptyIndexState(idx) {
    if (idx.error) {
      return stateBox('Could not load the academic index',
        'The file materials/academic-index.json could not be read. Make sure the site is opened through a local web server (for example VS Code Live Server) and not by double-clicking the HTML file.',
        'error');
    }
    return stateBox('No subjects added yet',
      'This portal is ready for content. To add a subject, create its folder, add subject.json and materials.json, then list it in materials/academic-index.json like this:',
      '', `<pre>${esc(EXAMPLE_INDEX)}</pre>`);
  }

  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('portal-theme', t); } catch (e) { /* ignore */ }
  }
  function initTheme() {
    let t = null;
    try { t = localStorage.getItem('portal-theme'); } catch (e) { /* ignore */ }
    if (!t) t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    const th = CFG.theme || {};
    if (/^#[0-9a-f]{6}$/i.test(th.primary || '')) document.documentElement.style.setProperty('--primary', th.primary);
    if (/^#[0-9a-f]{6}$/i.test(th.accent || '')) document.documentElement.style.setProperty('--secondary', th.accent);
  }

  function hasContact() {
    const c = F.contact || {};
    return !!(c.email || c.phone || c.office);
  }
  const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '');

  function initials(name) {
    return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  }
  function avatarHTML(cls) {
    return F.photo
      ? `<img class="${cls || 'avatar'}" src="${esc(F.photo)}" alt="Photograph of ${esc(F.name)}" data-fb="avatar">`
      : `<div class="avatar-ph" aria-hidden="true">${esc(initials(F.name))}</div>`;
  }
  // Replace missing images with neat placeholders
  document.addEventListener('error', (e) => {
    const el = e.target;
    if (!el || el.tagName !== 'IMG' || !el.dataset.fb) return;
    const ph = document.createElement('div');
    if (el.dataset.fb === 'avatar') {
      ph.className = 'avatar-ph'; ph.textContent = initials(F.name); ph.setAttribute('aria-label', 'Photo placeholder');
    } else {
      ph.className = 'logo-ph'; ph.style.cssText = 'width:38px;height:38px;border-radius:8px;background:#fff;color:#142B4A;display:grid;place-items:center;font-weight:800;font-size:.7rem';
      ph.textContent = (C.shortName || 'LOGO').slice(0, 5);
    }
    el.replaceWith(ph);
  }, true);

  function renderChrome(page) {
    const nav = [
      ['index.html', 'Home', 'home'], ['subjects.html', 'Subjects', 'subjects'],
      ['archive.html', 'Academic Archive', 'archive'], ['profile.html', 'Faculty Profile', 'profile']
    ];
    if (hasContact()) nav.push(['profile.html#contact', 'Contact', 'contact']);
    const active = page === 'subject' ? 'subjects' : page;
    const header = $('#site-header');
    if (header) {
      header.className = 'site-header';
      header.innerHTML = `<div class="container nav">
        <a class="brand" href="index.html">
          ${C.logo ? `<img src="${esc(C.logo)}" alt="${esc(C.shortName || 'College')} logo" data-fb="logo">` : ''}
          <span>${esc(F.name)}<small>Faculty Academic Portal</small></span>
        </a>
        <ul class="nav-links" id="nav-links">${nav.map((n) => `<li><a href="${n[0]}" ${n[2] === active ? 'class="active" aria-current="page"' : ''}>${n[1]}</a></li>`).join('')}</ul>
        <div class="nav-actions">
          <button class="icon-btn" id="theme-btn" aria-label="Toggle light and dark mode" title="Toggle theme">◐</button>
          <button class="icon-btn hamburger" id="menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="nav-links">☰</button>
        </div></div>`;
      $('#theme-btn').addEventListener('click', () =>
        setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'));
      const mb = $('#menu-btn'), nl = $('#nav-links');
      mb.addEventListener('click', () => { const o = nl.classList.toggle('open'); mb.setAttribute('aria-expanded', String(o)); });
    }
    const footer = $('#site-footer');
    if (footer) {
      footer.className = 'site-footer';
      footer.innerHTML = `<div class="container"><div class="footer-grid">
        <div><strong>${esc(F.name)}</strong><br>${esc(F.designation)}<br>${esc(C.name)}${C.location ? ', ' + esc(C.location) : ''}</div>
        <div>${safeUrl(C.website) ? `<a href="${esc(C.website)}" target="_blank" rel="noopener noreferrer">Official ${esc(C.shortName || 'college')} website ↗</a><br>` : ''}
        Academic year ${esc(CURRENT_YEAR)}</div></div>
        <p class="notice">This is an individual faculty academic resource portal. It is not the official website of ${esc(C.shortName || 'the college')}.</p></div>`;
    }
    document.title = (page === 'home' ? '' : (document.body.dataset.title || '') + ' | ') + (CFG.websiteTitle || 'Faculty Academic Portal');
  }

  /* ---------- subject cards ---------- */
  function subjectCard(e, b) {
    const mods = b && b.subject ? b.subject.modules.length : '–';
    const res = b && b.subject ? b.materials.length : '–';
    const arch = isArchivedYear(e.academicYear);
    return `<article class="card">
      <div class="tags"><span class="chip">${esc(e.academicYear)}</span>${arch ? '<span class="chip">Archived</span>' : ''}${b && b.subject && b.subject.demo ? '<span class="demo-badge">Demo</span>' : ''}</div>
      <h3>${esc(e.subjectName)}</h3>
      ${e.subjectCode ? `<div class="code">${esc(e.subjectCode)}</div>` : ''}
      <div class="tags"><span class="tag-ext">${esc(e.branch)}</span><span class="tag-ext">${esc(e.semester)}</span></div>
      <div class="stat-row"><span>${mods} module${mods === 1 ? '' : 's'}</span><span>${res} resource${res === 1 ? '' : 's'}</span></div>
      <div class="spacer"></div>
      <a class="btn btn-primary btn-sm" href="subject.html?id=${encodeURIComponent(e.id)}">View Subject</a>
    </article>`;
  }

  /* ---------- HOME ---------- */
  async function homePage() {
    const hero = $('#hero');
    const exp = F.teachingExperience ? `<p class="meta">Teaching experience: ${esc(F.teachingExperience)}</p>` : '';
    hero.innerHTML = `<div class="container hero-grid">
      <div>
        <span class="eyebrow">${C.logo ? `<img src="${esc(C.logo)}" alt="" data-fb="logo">` : ''}${esc(C.name)}</span>
        <h1>${esc(F.name)}</h1>
        <p><strong>${esc(F.designation)}</strong> · ${esc(F.department)}</p>
        <p>${esc(CFG.welcomeMessage)}</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="subjects.html">Browse Subjects</a>
          <a class="btn btn-ghost" href="archive.html">Academic Archive</a>
          <a class="btn btn-ghost" href="profile.html">Faculty Profile</a>
          ${safeUrl(C.website) ? `<a class="btn btn-ghost" href="${esc(C.website)}" target="_blank" rel="noopener noreferrer">${esc(C.shortName)} Website ↗</a>` : ''}
        </div>
      </div>
      <aside class="profile-card" aria-label="Faculty profile">
        ${avatarHTML('avatar')}
        <h2>${esc(F.name)}</h2>
        <p class="role">${esc(F.designation)}</p>
        <p class="meta">${esc(F.department)}</p>
        ${F.qualification ? `<p class="meta">Qualification: <strong>${esc(F.qualification)}</strong></p>` : ''}
        ${exp}
        <span class="chip">Academic Year ${esc(CURRENT_YEAR)}</span>
      </aside></div>`;

    const exps = list(F.expertise);
    if (exps.length) {
      $('#expertise-block').classList.remove('hidden');
      $('#expertise-list').innerHTML = exps.map((x) => `<span class="chip">${esc(x)}</span>`).join('');
    }

    const idx = await loadIndex();
    const cur = $('#current-subjects'), latest = $('#latest');
    if (idx.error || !idx.subjects.length) {
      cur.innerHTML = emptyIndexState(idx);
      $('#latest-block').classList.add('hidden');
      return;
    }
    const current = idx.subjects.filter((s) => s.academicYear === CURRENT_YEAR).sort((a, b) => natural(a.subjectName, b.subjectName));
    if (!current.length) {
      cur.innerHTML = stateBox('No subjects for ' + CURRENT_YEAR + ' yet', 'Subjects from earlier years are available in the Academic Archive.');
      $('#latest-block').classList.add('hidden');
      return;
    }
    const bundles = await Promise.all(current.map(loadBundle));
    cur.innerHTML = current.map((e, i) => subjectCard(e, bundles[i])).join('');

    const items = [];
    current.forEach((e, i) => bundles[i].materials.forEach((m, k) => items.push({ e, m, k })));
    items.sort((a, b) => (b.m.date || '').localeCompare(a.m.date || '') || b.k - a.k);
    const top = items.slice(0, 6);
    if (!top.length) { $('#latest-block').classList.add('hidden'); return; }
    latest.innerHTML = top.map(({ e, m }) => `<article class="card">
        <div class="tags"><span class="tag-cat">${esc(prettyCat(m.category))}</span><span class="tag-ext">${esc(m.ext || 'file')}</span></div>
        <h3>${esc(m.title)}</h3>
        <div class="code">${esc(e.subjectName)}</div>
        ${m.description ? `<p style="margin:0;color:var(--muted);font-size:.88rem">${esc(m.description)}</p>` : ''}
        <div class="spacer"></div>
        <a class="btn btn-outline btn-sm" href="subject.html?id=${encodeURIComponent(e.id)}">Open subject</a>
      </article>`).join('');
  }

  /* ---------- CATALOGUE (subjects + archive) ---------- */
  async function cataloguePage(mode) {
    const grid = $('#grid'), count = $('#count');
    grid.innerHTML = loadingBox('Loading subjects…');
    const idx = await loadIndex();
    let all = idx.subjects;
    if (mode === 'archive') all = all.filter((s) => isArchivedYear(s.academicYear));
    if (idx.error || !idx.subjects.length) {
      $('#filters').classList.add('hidden');
      grid.innerHTML = emptyIndexState(idx);
      return;
    }
    if (!all.length) {
      $('#filters').classList.add('hidden');
      grid.innerHTML = stateBox('Nothing archived yet',
        'Subjects from academic years before ' + CURRENT_YEAR + ' will appear here automatically.');
      return;
    }
    const bundles = new Map();
    await Promise.all(all.map(async (e) => bundles.set(e.id, await loadBundle(e))));

    const q = $('#q'), fy = $('#f-year'), fb = $('#f-branch'), fs = $('#f-sem');
    if (mode !== 'archive' && all.some((s) => s.academicYear === CURRENT_YEAR)) fy.dataset.default = CURRENT_YEAR;

    const match = (s, skip) =>
      (skip === 'year' || !fy.value || s.academicYear === fy.value) &&
      (skip === 'branch' || !fb.value || s.branch === fb.value) &&
      (skip === 'sem' || !fs.value || s.semester === fs.value);

    function fill(sel, label, values, sorter) {
      const cur = sel.value;
      const vals = [...new Set(values)].sort(sorter);
      sel.innerHTML = `<option value="">${label}</option>` + vals.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
      sel.value = vals.includes(cur) ? cur : '';
    }
    function refreshOptions() {
      fill(fy, 'All years', all.filter((s) => match(s, 'year')).map((s) => s.academicYear), (a, b) => natural(b, a));
      fill(fb, 'All branches', all.filter((s) => match(s, 'branch')).map((s) => s.branch), natural);
      fill(fs, 'All semesters', all.filter((s) => match(s, 'sem')).map((s) => s.semester), natural);
    }
    function render() {
      refreshOptions();
      const term = q.value.trim().toLowerCase();
      const res = all.filter((s) => match(s) && (!term || s.subjectName.toLowerCase().includes(term) || s.subjectCode.toLowerCase().includes(term)))
        .sort((a, b) => natural(b.academicYear, a.academicYear) || natural(a.semester, b.semester) || natural(a.subjectName, b.subjectName));
      count.textContent = res.length + ' subject' + (res.length === 1 ? '' : 's') + ' found';
      grid.innerHTML = res.length
        ? res.map((e) => subjectCard(e, bundles.get(e.id))).join('')
        : stateBox('No matching subjects', 'Try clearing the search or changing the filters.');
    }
    refreshOptions();
    if (fy.dataset.default) fy.value = fy.dataset.default;
    render();
    [fy, fb, fs].forEach((el) => el.addEventListener('change', render));
    q.addEventListener('input', render);
    $('#reset').addEventListener('click', () => { q.value = ''; fy.value = ''; fb.value = ''; fs.value = ''; render(); });
  }

  /* ---------- file types & preview ---------- */
  const CODE = ['py', 'c', 'cpp', 'h', 'hpp', 'java', 'js', 'sql', 'json', 'html', 'css', 'cs', 'sh'];
  const TEXT = ['txt', 'csv', 'log'];
  const IMG = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'];
  function previewKind(ext) {
    if (ext === 'pdf') return 'pdf';
    if (IMG.includes(ext)) return 'image';
    if (ext === 'md' || ext === 'markdown') return 'md';
    if (CODE.includes(ext) || TEXT.includes(ext)) return 'text';
    return null;
  }
  function iconColor(ext) {
    if (ext === 'pdf') return '#c0392b';
    if (['doc', 'docx'].includes(ext)) return '#2b579a';
    if (['ppt', 'pptx'].includes(ext)) return '#c4501b';
    if (['xls', 'xlsx', 'csv'].includes(ext)) return '#1e7145';
    if (IMG.includes(ext)) return '#8e44ad';
    if (ext === 'zip') return '#7f8c8d';
    if (ext === 'md' || ext === 'markdown' || ext === 'txt') return '#34495e';
    if (CODE.includes(ext)) return '#0f9d9a';
    return '#5b6b7e';
  }

  function mdToHtml(src) {
    const inline = (t) => esc(t)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    let out = '', inCode = false, inList = false, para = [];
    const flush = () => { if (para.length) { out += '<p>' + inline(para.join(' ')) + '</p>'; para = []; } };
    const closeList = () => { if (inList) { out += '</ul>'; inList = false; } };
    for (const line of src.replace(/\r\n?/g, '\n').split('\n')) {
      if (/^```/.test(line)) {
        flush(); closeList();
        out += inCode ? '</code></pre>' : '<pre><code>';
        inCode = !inCode; continue;
      }
      if (inCode) { out += esc(line) + '\n'; continue; }
      let m;
      if ((m = line.match(/^(#{1,4})\s+(.*)$/))) { flush(); closeList(); out += `<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`; continue; }
      if ((m = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/))) { flush(); if (!inList) { out += '<ul>'; inList = true; } out += '<li>' + inline(m[1]) + '</li>'; continue; }
      if (!line.trim()) { flush(); closeList(); continue; }
      closeList(); para.push(line.trim());
    }
    flush(); closeList();
    if (inCode) out += '</code></pre>';
    return out;
  }

  let dlg = null;
  function ensureDialog() {
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.className = 'preview';
    dlg.setAttribute('aria-labelledby', 'dlg-title');
    dlg.innerHTML = `<div class="dlg-head"><h3 id="dlg-title"></h3><div>
      <a class="btn btn-outline btn-sm" id="dlg-dl" download>Download</a>
      <button class="btn btn-primary btn-sm" id="dlg-close" type="button">Close</button></div></div>
      <div class="dlg-body" id="dlg-body"></div>`;
    document.body.appendChild(dlg);
    $('#dlg-close', dlg).addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => { $('#dlg-body', dlg).innerHTML = ''; });
    return dlg;
  }

  async function openPreview(m, url) {
    const d = ensureDialog();
    const body = $('#dlg-body', d);
    $('#dlg-title', d).textContent = m.title;
    const dl = $('#dlg-dl', d);
    dl.href = url; dl.setAttribute('download', m.file.split('/').pop());
    body.innerHTML = loadingBox('Loading preview…');
    if (!d.open) d.showModal();
    const kind = previewKind(m.ext);
    try {
      if (kind === 'pdf') {
        body.innerHTML = `<iframe title="${esc(m.title)}" src="${esc(url)}"></iframe>`;
      } else if (kind === 'image') {
        body.innerHTML = `<img src="${esc(url)}" alt="${esc(m.title)}">`;
      } else if (kind === 'md' || kind === 'text') {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        let txt = await res.text();
        let note = '';
        if (txt.length > 300000) { txt = txt.slice(0, 300000); note = '<p><em>Preview truncated. Download the file to see everything.</em></p>'; }
        if (kind === 'md') body.innerHTML = `<div class="md">${mdToHtml(txt)}</div>${note}`;
        else { const pre = document.createElement('pre'); pre.textContent = txt; body.innerHTML = ''; body.appendChild(pre); body.insertAdjacentHTML('beforeend', note); }
      } else {
        body.innerHTML = stateBox('Preview not available', 'This file type cannot be previewed in the browser. Please use the Download button.');
      }
    } catch (err) {
      body.innerHTML = stateBox('Could not load the file', 'The file may be missing or renamed. Check the "file" path in materials.json. (' + err.message + ')', 'error');
    }
  }

  /* ---------- SUBJECT DETAIL ---------- */
  async function subjectPage() {
    const root = $('#app');
    root.innerHTML = `<div class="container" style="padding:2rem 0">${loadingBox('Loading subject…')}</div>`;
    const fail = (t, m, extra) => {
      root.innerHTML = `<div class="container" style="padding:2rem 0">${stateBox(t, m, 'error', extra || '<p><a class="btn btn-primary" href="subjects.html">Back to subjects</a></p>')}</div>`;
    };
    const id = new URLSearchParams(location.search).get('id');
    if (!id || !SAFE_ID.test(id)) return fail('No subject selected', 'The link is missing a valid subject id.');
    const idx = await loadIndex();
    if (idx.error) return fail('Could not load the academic index', 'Open the site through a local web server such as VS Code Live Server. (' + idx.error.message + ')');
    const entry = idx.subjects.find((s) => s.id === id);
    if (!entry) return fail('Subject not found', 'No subject with this id is listed in materials/academic-index.json.');
    const b = await loadBundle(entry);
    if (!b.subject) return fail('Subject data missing', b.errors.join(' '));
    const S = b.subject;
    document.title = S.subjectName + ' | ' + (CFG.websiteTitle || '');
    const archived = isArchivedYear(S.academicYear);

    const cats = [...new Set(b.materials.map((m) => m.category))].sort(natural);
    root.innerHTML = `
      <div class="page-title"><div class="container">
        <ol class="breadcrumb" aria-label="Breadcrumb">
          <li><a href="index.html">Home</a></li>
          <li><a href="${archived ? 'archive.html' : 'subjects.html'}">${archived ? 'Academic Archive' : 'Subjects'}</a></li>
          <li aria-current="page">${esc(S.subjectName)}</li></ol>
        <h1>${esc(S.subjectName)}</h1>
        <p>${esc(S.subjectCode)}${archived ? ' · Archived' : ''}</p>
      </div></div>
      <div class="container" style="padding:1.5rem 0 2rem">
        ${S.demo ? '<p><span class="demo-badge">DEMONSTRATION MATERIAL – NOT AN OFFICIAL UNIVERSITY OR COLLEGE RESOURCE.</span></p>' : ''}
        ${S.description ? `<p>${esc(S.description)}</p>` : ''}
        <div class="meta-grid">
          <div class="meta-item"><span>Academic year</span><strong>${esc(S.academicYear)}</strong></div>
          <div class="meta-item"><span>Branch</span><strong>${esc(S.branch)}</strong></div>
          <div class="meta-item"><span>Semester</span><strong>${esc(S.semester)}</strong></div>
          ${S.scheme ? `<div class="meta-item"><span>Curriculum scheme</span><strong>${esc(S.scheme)}</strong></div>` : ''}
          <div class="meta-item"><span>Modules</span><strong>${S.modules.length}</strong></div>
          <div class="meta-item"><span>Resources</span><strong>${b.materials.length}</strong></div>
        </div>
        ${b.errors.length ? stateBox('Some data could not be loaded', b.errors.join(' '), 'error') : ''}
        ${b.skipped ? `<p class="result-count">${b.skipped} material entr${b.skipped === 1 ? 'y was' : 'ies were'} skipped because of a missing title or an invalid file path.</p>` : ''}
        <div class="filters cols-3" role="search">
          <div class="field"><label for="ms">Search materials</label><input id="ms" type="search" placeholder="Search by title, description or type"></div>
          <div class="field"><label for="mc">Category</label><select id="mc"><option value="">All categories</option>${cats.map((c) => `<option value="${esc(c)}">${esc(prettyCat(c))}</option>`).join('')}</select></div>
          <div class="field"><label for="mm">Module</label><select id="mm"><option value="">All modules</option>${S.modules.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}</select></div>
          <button class="btn btn-outline" id="mr" type="button">Reset</button>
        </div>
        <div id="groups" aria-live="polite"></div>
      </div>`;

    const open = new Set();
    let firstRender = true;
    const groupsEl = $('#groups');

    function row(m) {
      const i = b.materials.indexOf(m);
      const url = fileURL(entry._base, m.file);
      const pv = previewKind(m.ext);
      return `<div class="mat">
        <div class="ficon" style="background:${iconColor(m.ext)}" aria-hidden="true">${esc((m.ext || 'file').slice(0, 4).toUpperCase())}</div>
        <div><h4>${esc(m.title)}</h4>${m.description ? `<p>${esc(m.description)}</p>` : ''}
          <div class="tags"><span class="tag-cat">${esc(prettyCat(m.category))}</span><span class="tag-ext">.${esc(m.ext || 'file')}</span>${m.demo ? '<span class="demo-badge">Demo</span>' : ''}</div></div>
        <div class="mat-actions">
          ${pv ? `<button class="btn btn-outline btn-sm" type="button" data-preview="${i}">Preview</button>` : ''}
          <a class="btn btn-primary btn-sm" href="${esc(url)}" download="${esc(m.file.split('/').pop())}">Download</a>
          ${pv ? '' : `<a class="btn btn-outline btn-sm" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open</a>`}
        </div></div>`;
    }
    function acc(key, title, count, inner, forceOpen) {
      const isOpen = forceOpen || open.has(key);
      return `<div class="acc"><button class="acc-head" type="button" data-key="${esc(key)}" aria-expanded="${isOpen}">
        <span>${esc(title)} <span class="count">(${count})</span></span><span class="chev" aria-hidden="true">›</span></button>
        <div class="acc-body">${inner}</div></div>`;
    }

    function render() {
      const q = $('#ms').value.trim().toLowerCase(), cat = $('#mc').value, mod = $('#mm').value;
      const filtering = !!(q || cat || mod);
      const pass = (m) =>
        (!cat || m.category === cat) && (!mod || m.module === mod) &&
        (!q || [m.title, m.description, m.category, m.ext, m.file].join(' ').toLowerCase().includes(q));
      const visible = b.materials.filter(pass);
      const modIds = new Set(S.modules.map((m) => m.id));
      let html = '';
      const order = [];

      // Syllabus
      const sylMats = visible.filter((m) => m.category === 'syllabus');
      const showSylText = S.syllabus.length && !q && !mod && (!cat || cat === 'syllabus');
      if (sylMats.length || showSylText) {
        const inner = (showSylText ? `<div class="syllabus-box">${S.syllabus.map((p) => `<p>${esc(p)}</p>`).join('')}</div>` : '') + sylMats.map(row).join('');
        html += acc('syllabus', 'Syllabus', sylMats.length + (showSylText ? 1 : 0), inner, filtering);
        order.push('syllabus');
      }
      // Modules
      S.modules.forEach((mo) => {
        const ms = visible.filter((m) => m.module === mo.id && m.category !== 'syllabus');
        if (filtering && !ms.length) return;
        html += acc('mod:' + mo.id, mo.name, ms.length, ms.length ? ms.map(row).join('') : '<p class="result-count">No materials have been added to this module yet.</p>', filtering);
        order.push('mod:' + mo.id);
      });
      // Other categories (not tied to a listed module)
      const rest = visible.filter((m) => m.category !== 'syllabus' && !modIds.has(m.module));
      [...new Set(rest.map((m) => m.category))].sort(natural).forEach((c) => {
        const ms = rest.filter((m) => m.category === c);
        html += acc('cat:' + c, prettyCat(c), ms.length, ms.map(row).join(''), filtering);
        order.push('cat:' + c);
      });

      if (firstRender && order.length) { open.add(order[0]); firstRender = false; html = ''; return render(); }
      firstRender = false;
      groupsEl.innerHTML = html || stateBox(
        b.materials.length ? 'No matching materials' : 'No learning materials yet',
        b.materials.length ? 'Try a different search or clear the filters.' : 'Add entries to this subject\'s materials.json file and they will appear here.');
    }

    root.addEventListener('click', (ev) => {
      const head = ev.target.closest('.acc-head');
      if (head) {
        const k = head.dataset.key, o = head.getAttribute('aria-expanded') !== 'true';
        head.setAttribute('aria-expanded', String(o));
        if (o) open.add(k); else open.delete(k);
        return;
      }
      const pv = ev.target.closest('[data-preview]');
      if (pv) {
        const m = b.materials[parseInt(pv.dataset.preview, 10)];
        if (m) openPreview(m, fileURL(entry._base, m.file));
      }
    });
    ['ms', 'mc', 'mm'].forEach((i) => $('#' + i).addEventListener(i === 'ms' ? 'input' : 'change', render));
    $('#mr').addEventListener('click', () => { $('#ms').value = ''; $('#mc').value = ''; $('#mm').value = ''; render(); });
    render();
  }

  /* ---------- PROFILE ---------- */
  function profilePage() {
    const root = $('#profile-root');
    const c = F.contact || {}, l = F.links || {};
    const ul = (arr) => `<ul>${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
    const panels = [];
    if (F.biography) panels.push(`<section class="panel" id="about"><h2>About</h2><p>${esc(F.biography)}</p></section>`);
    if (F.teachingExperience) panels.push(`<section class="panel" id="experience"><h2>Teaching Experience</h2><p>${esc(F.teachingExperience)}</p></section>`);
    if (list(F.expertise).length) panels.push(`<section class="panel" id="expertise"><h2>Areas of Expertise</h2><div>${list(F.expertise).map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div></section>`);
    if (list(F.researchInterests).length) panels.push(`<section class="panel" id="research"><h2>Research Interests</h2>${ul(list(F.researchInterests))}</section>`);
    if (list(F.publications).length) panels.push(`<section class="panel" id="publications"><h2>Publications</h2>${ul(list(F.publications))}</section>`);
    if (list(F.achievements).length) panels.push(`<section class="panel" id="achievements"><h2>Achievements</h2>${ul(list(F.achievements))}</section>`);
    const links = [];
    if (safeUrl(l.linkedin)) links.push(`<a class="btn btn-outline btn-sm" href="${esc(l.linkedin)}" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>`);
    if (safeUrl(l.googleScholar)) links.push(`<a class="btn btn-outline btn-sm" href="${esc(l.googleScholar)}" target="_blank" rel="noopener noreferrer">Google Scholar ↗</a>`);
    if (links.length) panels.push(`<section class="panel" id="links"><h2>Professional Profiles</h2><div class="hero-actions" style="margin:0">${links.join('')}</div></section>`);
    if (hasContact()) {
      panels.push(`<section class="panel" id="contact"><h2>Contact</h2><ul style="list-style:none;padding:0">
        ${c.email ? `<li>Email: <a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>` : ''}
        ${c.phone ? `<li>Phone: ${esc(c.phone)}</li>` : ''}
        ${c.office ? `<li>Office: ${esc(c.office)}</li>` : ''}</ul></section>`);
    }
    root.innerHTML = `<div class="profile-layout">
      <aside class="profile-card">${avatarHTML('avatar')}
        <h2>${esc(F.name)}</h2><p class="role">${esc(F.designation)}</p>
        <p class="meta">${esc(F.department)}</p>
        ${F.qualification ? `<p class="meta">Qualification: <strong>${esc(F.qualification)}</strong></p>` : ''}
        ${safeUrl(C.website) ? `<p><a href="${esc(C.website)}" target="_blank" rel="noopener noreferrer">${esc(C.shortName)} website ↗</a></p>` : ''}</aside>
      <div>
        <section class="panel"><h2>Overview</h2>
          <p>${esc(F.name)} is ${/^[aeiou]/i.test(F.designation) ? 'an' : 'a'} ${esc(F.designation)} at ${esc(C.name)}${C.location ? ', ' + esc(C.location) : ''}${F.qualification ? ` and holds a qualification in ${esc(F.qualification)}` : ''}.</p></section>
        ${panels.join('')}
        ${panels.length ? '' : '<p class="result-count">More profile details will appear here once they are added to js/config.js.</p>'}
      </div></div>`;
  }

  /* ---------- boot ---------- */
  function boot() {
    initTheme();
    const page = document.body.dataset.page;
    renderChrome(page);
    if (page === 'home') homePage();
    else if (page === 'subjects') cataloguePage('subjects');
    else if (page === 'archive') cataloguePage('archive');
    else if (page === 'subject') subjectPage();
    else if (page === 'profile') profilePage();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
