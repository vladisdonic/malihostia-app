/* @ds-bundle: {"format":4,"namespace":"MaliHostia","components":[{"name":"Zarubna"},{"name":"ZarubnaBadge"},{"name":"HotelCard"},{"name":"ParameterRow"},{"name":"GlassNav"},{"name":"Button"},{"name":"AgeChip"},{"name":"FilterChip"},{"name":"CategoryIcon"}]} */
(function () {
  'use strict';

  var BANDS = [
    { id: '0-2', label: '0–2', name: 'Bábätko', plural: 'bábätká', token: 'pupava' },
    { id: '3-6', label: '3–6', name: 'Škôlkar', plural: 'škôlkarov', token: 'slnko' },
    { id: '7-12', label: '7–12', name: 'Školák', plural: 'školákov', token: 'obloha' },
    { id: '13+', label: '13+', name: 'Tínedžer', plural: 'tínedžerov', token: 'les' }
  ];

  var uid = 0;
  function nextId(prefix) { uid += 1; return prefix + uid; }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function band(id) {
    for (var i = 0; i < BANDS.length; i++) if (BANDS[i].id === id) return BANDS[i];
    return null;
  }

  // A score entry is a number, null (too little data) or { score, cappedBy }.
  function readScore(entry) {
    if (entry == null) return { score: null, cappedBy: null };
    if (typeof entry === 'number') return { score: entry, cappedBy: null };
    return { score: entry.score == null ? null : entry.score, cappedBy: entry.cappedBy || null };
  }

  function verdict(score, b) {
    if (score == null) return 'Málo údajov';
    if (score >= 85) return 'Raj pre ' + b.plural;
    if (score >= 70) return 'Veľmi vhodné';
    if (score >= 50) return 'Dá sa';
    return 'Skôr nie';
  }

  // ---------- Icons (24px grid, 1.75 stroke, round caps) ----------
  var ICONS = {
    postielka: '<path d="M3.5 5v15M20.5 5v15M3.5 9h17M3.5 16.5h17M7.8 9v7.5M12 9v7.5M16.2 9v7.5"/>',
    stolicka: '<path d="M8 3.5h8M9 3.5 8.2 12M15 3.5l.8 8.5M5.5 12h13M8 12l-2 8.5M16 12l2 8.5M7 16.5h10"/>',
    kacicka: '<circle cx="8.6" cy="7.4" r="3.1"/><path d="M5.6 8.1 3.3 8.8l2.4.9"/><path d="M11.4 10.1c.5 1.1 1.3 2 2.3 2.5 1.5.7 3.4.6 4.9-.2 1-.5 1.9.4 1.9 1.9 0 3.6-3.6 5.7-8.5 5.7S4 17.9 4 14.7c0-1.3.6-2.4 1.6-3.1"/><circle class="mh-icon-dot" cx="9.4" cy="6.7" r=".65"/>',
    balon: '<ellipse cx="12" cy="9" rx="5.6" ry="6.4"/><path d="M11 15.6l1 1 1-1M12 16.6c-1 1.4 1 2.6 0 4.4"/>',
    stit: '<path d="M12 3.2 19 6v5.6c0 4.3-2.9 7.5-7 9.2-4.1-1.7-7-4.9-7-9.2V6Z"/><circle cx="12" cy="11.8" r="3.2"/><circle class="mh-icon-dot" cx="10.8" cy="11.8" r=".7"/><circle class="mh-icon-dot" cx="13.2" cy="11.8" r=".7"/>',
    ihrisko: '<path d="M3.5 20.5 7.4 4M20.5 20.5 16.6 4M5.5 4h13M10 4v9M14 4v9M9 13h6"/>',
    salka: '<path d="M5 9.5h11V14a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5Z"/><path d="M16 10.8h1.4a2.4 2.4 0 0 1 0 4.8H16"/><path d="M8.6 3.6c-.8 1 .8 1.8 0 3M12.2 3.6c-.8 1 .8 1.8 0 3"/>',
    kocik: '<path d="M12 3.2A8 8 0 0 0 4 11.2h8Z"/><path d="M4 11.2h13.4c0 2.6-1.4 4.6-4.2 4.6H9.1c-3.2 0-5.1-2-5.1-4.6"/><path d="M17.4 11.2 19 6.4h2"/><circle cx="7.4" cy="19" r="1.8"/><circle cx="15.6" cy="19" r="1.8"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    pozor: '<path d="M12 4.2 21 19.6H3Z"/><path d="M12 10.2v4.3"/><circle class="mh-icon-dot" cx="12" cy="17.2" r=".85"/>',
    zamok: '<rect x="5" y="10.8" width="14" height="9.4" rx="2.2"/><path d="M8.2 10.8V8a3.8 3.8 0 0 1 7.6 0v2.8"/>',
    srdce: '<path d="M12 20s-7.6-4.6-7.6-10.1A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.6 2.7C19.6 15.4 12 20 12 20Z"/>',
    externy: '<path d="M8 16 16 8M9.6 8H16v6.4"/>',
    hladat: '<circle cx="11" cy="11" r="6.4"/><path d="m15.8 15.8 4.4 4.4"/>',
    objavuj: '<circle cx="12" cy="12" r="8.6"/><path d="m15.4 8.6-2.1 4.7-4.7 2.1 2.1-4.7Z"/>',
    zoznamy: '<path d="M7 3.8h10v16.4l-5-3.6-5 3.6Z"/>',
    profil: '<circle cx="12" cy="8.4" r="3.6"/><path d="M5 20c.9-3.8 3.7-5.6 7-5.6s6.1 1.8 7 5.6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    filtre: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'
  };

  function icon(name, size) {
    var s = size || 24;
    var body = ICONS[name] || '';
    return '<svg class="mh-icon" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true" focusable="false">' + body + '</svg>';
  }

  var CATEGORIES = [
    { key: 'room', label: 'Izba', icon: 'postielka' },
    { key: 'food', label: 'Jedlo', icon: 'stolicka' },
    { key: 'water', label: 'Voda a bazén', icon: 'kacicka' },
    { key: 'program', label: 'Program', icon: 'balon' },
    { key: 'safety', label: 'Bezpečnosť', icon: 'stit' },
    { key: 'surroundings', label: 'Okolie', icon: 'ihrisko' },
    { key: 'parents', label: 'Oddych pre rodičov', icon: 'salka' },
    { key: 'access', label: 'Prístupnosť', icon: 'kocik' }
  ];

  // ---------- Photo stand-ins (until real photography exists) ----------
  function scene(kind, label) {
    var id = nextId('mh-sc');
    var alt = label ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true"';
    if (kind === 'bazen') {
      return '<svg class="mh-scene" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"' + alt + '>' +
        '<defs><linearGradient id="' + id + 'w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c6b7a"/><stop offset="1" stop-color="#082f3a"/></linearGradient></defs>' +
        '<rect width="400" height="300" fill="#0d2a31"/>' +
        '<rect y="70" width="400" height="230" fill="url(#' + id + 'w)"/>' +
        '<rect width="400" height="70" fill="#231f1b"/>' +
        '<circle cx="60" cy="34" r="5" fill="#f6c77a"/><circle cx="200" cy="30" r="5" fill="#f6c77a"/><circle cx="340" cy="34" r="5" fill="#f6c77a"/>' +
        '<path d="M50 120c20-6 40 6 60 0M190 110c20-6 40 6 60 0M320 125c15-5 30 5 45 0M90 210c25-7 50 7 75 0M240 240c25-7 50 7 75 0" fill="none" stroke="#9fd6de" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>' +
        '<ellipse cx="60" cy="150" rx="6" ry="22" fill="#f6c77a" opacity=".25"/><ellipse cx="200" cy="140" rx="6" ry="24" fill="#f6c77a" opacity=".25"/>' +
        '<circle cx="140" cy="180" r="24" fill="none" stroke="#ee8f5b" stroke-width="11"/>' +
        '<path d="M140 156v11M140 193v11M116 180h11M153 180h11" stroke="#fbf7f1" stroke-width="11"/>' +
        '<circle cx="290" cy="200" r="15" fill="#f2d25a"/><circle cx="298" cy="190" r="8" fill="#f2d25a"/>' +
        '</svg>';
    }
    return '<svg class="mh-scene" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"' + alt + '>' +
      '<defs><linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9d3e3"/><stop offset=".75" stop-color="#f5dcc6"/></linearGradient></defs>' +
      '<rect width="400" height="300" fill="url(#' + id + 's)"/>' +
      '<circle cx="300" cy="84" r="28" fill="#fdebcc"/>' +
      '<path d="M0 190 42 146l30 16 40-58 30 28 30-42 36 46 34-22 40 32 40-50 38 38 40-22v188H0Z" fill="#a3b6c5"/>' +
      '<path d="m110 104 12 12 8-4 10 18M170 90l10 14 8-3M320 102l12 14 7-3" fill="none" stroke="#f4f1ec" stroke-width="5" stroke-linejoin="round"/>' +
      '<path d="M0 222 50 186l40 16 40-38 44 40 46-30 40 26 50-32 42 26 48-16v122H0Z" fill="#6c8595"/>' +
      '<path d="M0 246c30-10 50 2 80-8s50 4 80-6 60 6 90-4 60 4 90-6 40 2 60-2v80H0Z" fill="#2e4d43"/>' +
      '<path d="M0 276c90-14 240-8 400-18v42H0Z" fill="#9db86f"/>' +
      '</svg>';
  }

  // ---------- Zárubňa (large) ----------
  var ROWS_Y = { '13+': 56, '7-12': 116, '3-6': 176, '0-2': 236 };

  function zarubnaHtml(opts) {
    var o = opts || {};
    var scores = o.scores || {};
    var active = o.active || [];
    var animate = o.animate !== false;
    var fid = nextId('mh-pencil');
    var label = [];
    var rows = '';
    var order = ['13+', '7-12', '3-6', '0-2'];

    order.forEach(function (bid, i) {
      var b = band(bid);
      var y = ROWS_Y[bid];
      var s = readScore(scores[bid]);
      var isActive = active.length === 0 || active.indexOf(bid) !== -1;
      var delay = ' style="animation-delay:' + (120 + (3 - i) * 110) + 'ms"';
      var cls = 'mh-z-row' + (isActive ? '' : ' mh-z-dim');
      var row = '<g class="' + cls + '">';
      row += '<text class="mh-z-age" x="40" y="' + (y - 10) + '" text-anchor="middle">' + b.label + '</text>';

      if (s.score == null) {
        row += '<path class="mh-z-unknown" d="M14 ' + y + 'H132"/>';
        row += '<text class="mh-z-low" x="144" y="' + (y + 5) + '">Málo údajov</text>';
        row += '<text class="mh-z-verdict" x="72" y="' + (y + 26) + '"' + delay + '>Boli ste tam? Pomôžte doplniť údaje.</text>';
        label.push(b.label + ': málo údajov');
      } else {
        var x2 = Math.round(70 + (s.score / 100) * 190);
        var mid = Math.round((14 + x2) / 2);
        var d = 'M14 ' + (y + 0.6) + 'Q' + mid + ' ' + (y - 1.6) + ' ' + x2 + ' ' + (y + 0.4);
        var d2 = 'M18 ' + (y - 1.4) + 'Q' + (mid + 6) + ' ' + (y - 2.8) + ' ' + (x2 - 6) + ' ' + (y - 1);
        row += '<path class="mh-z-tick mh-z-' + b.token + '" d="' + d + '" pathLength="1" filter="url(#' + fid + ')"' + delay + '/>';
        row += '<path class="mh-z-tick mh-z-ghost mh-z-' + b.token + '" d="' + d2 + '" pathLength="1"' + delay + '/>';
        row += '<text class="mh-z-num" x="' + (x2 + 12) + '" y="' + (y + 9) + '"' + delay + '>' + s.score + '</text>';
        var v = s.cappedBy
          ? '<tspan class="mh-z-cap">Zastropené: ' + esc(s.cappedBy) + '</tspan>'
          : esc(verdict(s.score, b));
        var you = (isActive && active.length) ? '<tspan class="mh-z-you"> · vaše deti</tspan>' : '';
        row += '<text class="mh-z-verdict" x="72" y="' + (y + 26) + '"' + delay + '>' + v + you + '</text>';
        label.push(b.label + ': ' + s.score + ', ' + (s.cappedBy ? 'zastropené, ' + s.cappedBy : verdict(s.score, b)));
      }
      row += '</g>';
      rows += row;
    });

    var aria = 'Detský index. ' + label.join('; ') + '.';
    return '<svg class="mh-z' + (animate ? ' mh-z-anim' : '') + '" viewBox="0 0 360 272" role="img" aria-label="' + esc(aria) + '">' +
      '<defs><filter id="' + fid + '" filterUnits="userSpaceOnUse" x="0" y="0" width="360" height="272">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="2.2"/></filter></defs>' +
      '<rect class="mh-z-lath" x="20" y="0" width="40" height="272" rx="3"/>' +
      '<path class="mh-z-grain" d="M29 0c-2 60 3 110 0 170s2 80 0 102M44 0c2 50-2 100 1 150s-3 90-1 122M53 0c-1 40 2 80 0 130s1 100 0 142"/>' +
      rows +
      '</svg>';
  }

  // ---------- Zárubňa badge (on photos, glass) ----------
  function zarubnaBadgeHtml(opts) {
    var o = opts || {};
    var scores = o.scores || {};
    var main = o.band || '0-2';
    var b = band(main);
    var s = readScore(scores[main]);
    var bars = '';
    BANDS.forEach(function (bb, i) {
      var v = readScore(scores[bb.id]).score;
      var h = v == null ? 3 : Math.max(4, Math.round((v / 100) * 22));
      var cls = v == null ? 'mh-f-nezname' : 'mh-f-' + bb.token;
      bars += '<rect class="' + cls + '" x="' + (i * 7) + '" y="' + (22 - h) + '" width="4" height="' + h + '" rx="2"/>';
    });
    var aria = s.score == null
      ? 'Detský index: málo údajov'
      : 'Detský index ' + s.score + ' pre deti ' + b.label + ' rokov';
    return '<span class="mh-badge mh-glass mh-glass-strong" role="img" aria-label="' + esc(aria) + '">' +
      '<svg class="mh-badge-bars" viewBox="0 0 25 22" width="25" height="22" aria-hidden="true">' + bars + '</svg>' +
      (s.score == null
        ? '<span class="mh-badge-low">Málo údajov</span>'
        : '<span class="mh-badge-num">' + s.score + '</span><span class="mh-badge-lbl">pre<br>' + b.label + '</span>') +
      '</span>';
  }

  // ---------- Hotel card ----------
  function hotelCardHtml(h) {
    var pros = (h.pros || []).map(function (p) {
      return '<li>' + icon('check', 18) + '<span>' + esc(p) + '</span></li>';
    }).join('');
    var warn = h.warning
      ? '<p class="mh-card-warn">' + icon('pozor', 18) + '<span>' + esc(h.warning) + '</span></p>'
      : '';
    return '<article class="mh-card">' +
      '<div class="mh-card-photo">' + scene(h.scene || 'tatry', h.photoLabel || ('Fotka: ' + h.name)) +
      '<span class="mh-card-badge">' + zarubnaBadgeHtml({ scores: h.scores, band: h.band }) + '</span>' +
      '<button class="mh-iconbtn mh-glass" type="button" aria-label="Uložiť do zoznamu">' + icon('srdce', 22) + '</button>' +
      '</div>' +
      '<div class="mh-card-body">' +
      '<div><h3 class="mh-card-title">' + esc(h.name) + '</h3><p class="mh-card-meta">' + esc(h.place) + '</p></div>' +
      '<ul class="mh-card-pros">' + pros + '</ul>' + warn +
      '<div class="mh-card-foot"><span class="mh-card-price">od <strong>' + esc(h.price) + '</strong> / noc</span>' +
      '<label class="mh-compare"><input type="checkbox"> Porovnať</label></div>' +
      '</div></article>';
  }

  // ---------- Parameter rows ----------
  var VERIF = {
    overene: 'Overené redakciou',
    hotel: 'Podľa hotela',
    rodicia: 'Hlásia rodičia',
    nezname: 'Neznáme'
  };

  function parameterRowHtml(p) {
    var text = VERIF[p.status] + (p.note ? ' · ' + esc(p.note) : '');
    return '<li class="mh-param">' +
      '<span class="mh-param-name">' + esc(p.name) + '</span>' +
      '<span class="mh-param-val' + (p.status === 'nezname' ? ' mh-param-val-unknown' : '') + '">' + esc(p.value) + '</span>' +
      '<span class="mh-verif"><i class="mh-dot mh-dot-' + p.status + '" aria-hidden="true"></i>' + text + '</span>' +
      '</li>';
  }

  function lockedRowsHtml(count) {
    return '<li class="mh-lock">' +
      '<span class="mh-lock-icon">' + icon('zamok', 22) + '</span>' +
      '<span class="mh-lock-lines" aria-hidden="true"><i></i><i></i><i></i></span>' +
      '<span class="mh-lock-text">+ ' + count + ' ďalších parametrov v Premium</span>' +
      '<button class="mh-btn mh-btn-premium mh-btn-sm" type="button">Odomknúť</button>' +
      '</li>';
  }

  // ---------- Glass navigation ----------
  function searchHtml(v) {
    var o = v || {};
    function seg(k, val) {
      return '<button class="mh-search-seg" type="button"><span class="mh-search-k">' + k + '</span><span class="mh-search-v">' + esc(val) + '</span></button>';
    }
    return '<div class="mh-search mh-glass' + (o.strong ? ' mh-glass-strong' : '') + '" role="search">' +
      seg('Kam', o.kam || 'Liptov') + seg('Kedy', o.kedy || '12.–15. 7.') + seg('Kto', o.kto || 'deti 1 a 4') +
      '<span class="mh-search-go" aria-label="Hľadať">' + icon('hladat', 20) + '</span></div>';
  }

  function tabBarHtml(activeKey, strong) {
    var tabs = [['objavuj', 'Objavuj'], ['hladat', 'Hľadaj'], ['zoznamy', 'Zoznamy'], ['profil', 'Profil']];
    return '<nav class="mh-tabbar mh-glass' + (strong ? ' mh-glass-strong' : '') + '" aria-label="Hlavná navigácia">' +
      tabs.map(function (t) {
        var on = t[0] === (activeKey || 'objavuj');
        return '<a class="mh-tab' + (on ? ' is-active' : '') + '" href="#"' + (on ? ' aria-current="page"' : '') + '>' + icon(t[0], 22) + '<span>' + t[1] + '</span></a>';
      }).join('') + '</nav>';
  }

  function mount(el, html) { if (el) el.innerHTML = html; return el; }

  var api = {
    BANDS: BANDS,
    CATEGORIES: CATEGORIES,
    verdict: verdict,
    icon: icon,
    scene: scene,
    Zarubna: { html: zarubnaHtml, mount: function (el, o) { return mount(el, zarubnaHtml(o)); } },
    ZarubnaBadge: { html: zarubnaBadgeHtml },
    HotelCard: { html: hotelCardHtml },
    ParameterRow: { html: parameterRowHtml, locked: lockedRowsHtml },
    GlassNav: { search: searchHtml, tabBar: tabBarHtml }
  };

  window.MaliHostia = window.MaliHostia || {};
  Object.keys(api).forEach(function (k) { window.MaliHostia[k] = api[k]; });
})();
