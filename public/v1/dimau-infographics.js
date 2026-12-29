/*! Dimau Infographics loader 1.0
 *  One script for every app. Pick a template by name; only that template's code is downloaded.
 *
 *  <script src="https://infographics.dimau-fintech.com/v1/dimau-infographics.js"></script>
 *  DimauInfographics.mount('#where', { template: 'tidepool', data, options, on: { change: e => … } })
 *    .then(instance => …);
 *
 *  The template list below must match catalog.json (tests/smoke.cjs checks this).
 *  Strict style policies (no 'unsafe-inline' in style-src) are detected: each family's CSS is linked from v1/<file>.css
 *  and the style="" values in the markup are applied through the CSSOM. See README, "Strict style policies".
 */
(function (root) {
  'use strict';
  var TEMPLATES = {
    lanternfield: { file: 'lanternfield.js', global: 'Lanternfield' },
    tidepool: { file: 'tidepool.js', global: 'Tidepool' },
    strata: { file: 'strata.js', global: 'Strata' },
    riverline: { file: 'riverline.js', global: 'Riverline' },
    switchback: { file: 'timelines.js', global: 'Switchback' },
    swimlane: { file: 'timelines.js', global: 'Swimlane' },
    roadmap: { file: 'timelines.js', global: 'Roadmap' },
    waypath: { file: 'timelines.js', global: 'Waypath' },
    stagepath: { file: 'stagepath.js', global: 'Stagepath' },
    rankrace: { file: 'charts.js', global: 'Rankrace' },
    peoplegrid: { file: 'charts.js', global: 'Peoplegrid' },
    guessline: { file: 'charts.js', global: 'Guessline' },
    flowbank: { file: 'charts.js', global: 'Flowbank' },
    ledger: { file: 'charts.js', global: 'Ledger' },
    storyscroll: { file: 'charts.js', global: 'Storyscroll' },
    tilemap: { file: 'showcase.js', global: 'Tilemap' },
    mosaic: { file: 'showcase.js', global: 'Mosaic' },
    duel: { file: 'showcase.js', global: 'Duel' },
    almanac: { file: 'showcase.js', global: 'Almanac' },
    goalmeter: { file: 'showcase.js', global: 'Goalmeter' },
    dayclock: { file: 'showcase.js', global: 'Dayclock' },
    dropoff: { file: 'compare.js', global: 'Dropoff' },
    quadrant: { file: 'compare.js', global: 'Quadrant' },
    slope: { file: 'compare.js', global: 'Slope' },
    pathfinder: { file: 'compare.js', global: 'Pathfinder' },
    radar: { file: 'compare.js', global: 'Radar' },
    pyramid: { file: 'compare.js', global: 'Pyramid' },
    factwall: { file: 'insight.js', global: 'Factwall' },
    swarm: { file: 'insight.js', global: 'Swarm' },
    scatter: { file: 'insight.js', global: 'Scatter' },
    heatgrid: { file: 'insight.js', global: 'Heatgrid' },
    bridge: { file: 'insight.js', global: 'Bridge' },
    overlap: { file: 'insight.js', global: 'Overlap' },
    flashdeck: { file: 'learn.js', global: 'Flashdeck' },
    quizline: { file: 'learn.js', global: 'Quizline' },
    hotspot: { file: 'learn.js', global: 'Hotspot' },
    checklist: { file: 'learn.js', global: 'Checklist' },
    scaleup: { file: 'learn.js', global: 'Scaleup' },
    sorter: { file: 'learn.js', global: 'Sorter' },
    loanpath: { file: 'plan.js', global: 'Loanpath' },
    savegrow: { file: 'plan.js', global: 'Savegrow' },
    countdown: { file: 'plan.js', global: 'Countdown' },
    pollbar: { file: 'plan.js', global: 'Pollbar' },
    rankit: { file: 'plan.js', global: 'Rankit' },
    opinion: { file: 'plan.js', global: 'Opinion' },
    dial: { file: 'track.js', global: 'Dial' },
    statusboard: { file: 'track.js', global: 'Statusboard' },
    sparkgrid: { file: 'track.js', global: 'Sparkgrid' },
    treeline: { file: 'track.js', global: 'Treeline' },
    monthview: { file: 'track.js', global: 'Monthview' },
    slotgrid: { file: 'track.js', global: 'Slotgrid' },
    stackbar: { file: 'chartbook.js', global: 'Stackbar' },
    featuregrid: { file: 'chartbook.js', global: 'Featuregrid' },
    ringflow: { file: 'chartbook.js', global: 'Ringflow' },
    bumpline: { file: 'chartbook.js', global: 'Bumpline' },
    spiral: { file: 'chartbook.js', global: 'Spiral' },
    streamgraph: { file: 'chartbook.js', global: 'Streamgraph' },
    weighscore: { file: 'guides.js', global: 'Weighscore' },
    routeline: { file: 'guides.js', global: 'Routeline' },
    levelup: { file: 'guides.js', global: 'Levelup' },
    orgchart: { file: 'guides.js', global: 'Orgchart' },
    numberline: { file: 'guides.js', global: 'Numberline' },
    glossary: { file: 'guides.js', global: 'Glossary' },
    beforeafter: { file: 'stories.js', global: 'Beforeafter' },
    slidestory: { file: 'stories.js', global: 'Slidestory' },
    verdict: { file: 'stories.js', global: 'Verdict' },
    annotline: { file: 'stories.js', global: 'Annotline' },
    liveticker: { file: 'stories.js', global: 'Liveticker' },
    flowchart: { file: 'stories.js', global: 'Flowchart' },
    buildup: { file: 'stories.js', global: 'Buildup' },
    daylight: { file: 'places.js', global: 'Daylight' },
    moonmonth: { file: 'places.js', global: 'Moonmonth' },
    windrose: { file: 'places.js', global: 'Windrose' },
    reachrings: { file: 'places.js', global: 'Reachrings' },
    profileline: { file: 'places.js', global: 'Profileline' },
    floorplan: { file: 'places.js', global: 'Floorplan' },
    histobins: { file: 'stats.js', global: 'Histobins' },
    boxplot: { file: 'stats.js', global: 'Boxplot' },
    dumbbell: { file: 'stats.js', global: 'Dumbbell' },
    bulletbar: { file: 'stats.js', global: 'Bulletbar' },
    ridgeline: { file: 'stats.js', global: 'Ridgeline' },
    marimekko: { file: 'stats.js', global: 'Marimekko' },
    sunburst: { file: 'structure.js', global: 'Sunburst' },
    circlepack: { file: 'structure.js', global: 'Circlepack' },
    icicle: { file: 'structure.js', global: 'Icicle' },
    arcflow: { file: 'structure.js', global: 'Arcflow' },
    linkmatrix: { file: 'structure.js', global: 'Linkmatrix' },
    lifespans: { file: 'structure.js', global: 'Lifespans' },
    bubbletrail: { file: 'analyse.js', global: 'Bubbletrail' },
    fanchart: { file: 'analyse.js', global: 'Fanchart' },
    rangebars: { file: 'analyse.js', global: 'Rangebars' },
    pareto: { file: 'analyse.js', global: 'Pareto' },
    parallelaxes: { file: 'analyse.js', global: 'Parallelaxes' },
    radialbars: { file: 'analyse.js', global: 'Radialbars' },
    wordbars: { file: 'words.js', global: 'Wordbars' },
    tagcloud: { file: 'words.js', global: 'Tagcloud' },
    wordtree: { file: 'words.js', global: 'Wordtree' },
    textdiff: { file: 'words.js', global: 'Textdiff' },
    readscore: { file: 'words.js', global: 'Readscore' },
    keyline: { file: 'words.js', global: 'Keyline' },
    worldclock: { file: 'tools.js', global: 'Worldclock' },
    lifegrid: { file: 'tools.js', global: 'Lifegrid' },
    settleup: { file: 'tools.js', global: 'Settleup' },
    unitprice: { file: 'tools.js', global: 'Unitprice' },
    seatarc: { file: 'tools.js', global: 'Seatarc' },
    leaderboard: { file: 'tools.js', global: 'Leaderboard' },
    cohortgrid: { file: 'metrics.js', global: 'Cohortgrid' },
    burndown: { file: 'metrics.js', global: 'Burndown' },
    controlchart: { file: 'metrics.js', global: 'Controlchart' },
    cumflow: { file: 'metrics.js', global: 'Cumflow' },
    kpitiles: { file: 'metrics.js', global: 'Kpitiles' },
    abtest: { file: 'metrics.js', global: 'Abtest' },
    donut: { file: 'basics.js', global: 'Donut' },
    barchart: { file: 'basics.js', global: 'Barchart' },
    linechart: { file: 'basics.js', global: 'Linechart' },
    areachart: { file: 'basics.js', global: 'Areachart' },
    combochart: { file: 'basics.js', global: 'Combochart' },
    waffle: { file: 'basics.js', global: 'Waffle' },
    matchup: { file: 'practice.js', global: 'Matchup' },
    sequence: { file: 'practice.js', global: 'Sequence' },
    fillgap: { file: 'practice.js', global: 'Fillgap' },
    estimator: { file: 'practice.js', global: 'Estimator' },
    masterygrid: { file: 'practice.js', global: 'Masterygrid' },
    leitner: { file: 'practice.js', global: 'Leitner' },
    paysplit: { file: 'money.js', global: 'Paysplit' },
    budgetplan: { file: 'money.js', global: 'Budgetplan' },
    debtplan: { file: 'money.js', global: 'Debtplan' },
    sendmoney: { file: 'money.js', global: 'Sendmoney' },
    cashcalendar: { file: 'money.js', global: 'Cashcalendar' },
    pricerise: { file: 'money.js', global: 'Pricerise' },
    tidecurve: { file: 'weather.js', global: 'Tidecurve' },
    warmstripes: { file: 'weather.js', global: 'Warmstripes' },
    stormtrack: { file: 'weather.js', global: 'Stormtrack' },
    uvday: { file: 'weather.js', global: 'Uvday' },
    feelslike: { file: 'weather.js', global: 'Feelslike' },
    forecastrow: { file: 'weather.js', global: 'Forecastrow' },
    scoreworm: { file: 'sport.js', global: 'Scoreworm' },
    pitchmap: { file: 'sport.js', global: 'Pitchmap' },
    splitpace: { file: 'sport.js', global: 'Splitpace' },
    bracket: { file: 'sport.js', global: 'Bracket' },
    teamsheet: { file: 'sport.js', global: 'Teamsheet' },
    medaltable: { file: 'sport.js', global: 'Medaltable' },
    recipescale: { file: 'food.js', global: 'Recipescale' },
    seasonwheel: { file: 'food.js', global: 'Seasonwheel' },
    platesplit: { file: 'food.js', global: 'Platesplit' },
    labelcard: { file: 'food.js', global: 'Labelcard' },
    harvestplan: { file: 'food.js', global: 'Harvestplan' },
    servetime: { file: 'food.js', global: 'Servetime' },
    appliancecost: { file: 'energy.js', global: 'Appliancecost' },
    solarday: { file: 'energy.js', global: 'Solarday' },
    backuptime: { file: 'energy.js', global: 'Backuptime' },
    tariffsteps: { file: 'energy.js', global: 'Tariffsteps' },
    meterreading: { file: 'energy.js', global: 'Meterreading' },
    payback: { file: 'energy.js', global: 'Payback' },
    pullapart: { file: 'pullapart.js', global: 'Pullapart' },
    'rbf-sandbox-settlement-flow': { file: 'signal-cards.js', global: 'SettlementFlow' },
    'sota-kece-community-pulse': { file: 'signal-cards.js', global: 'CommunityPulse' },
    'pacific-backhaul-node-map': { file: 'signal-cards.js', global: 'BackhaulMap' },
    'debt-freedom-trajectory': { file: 'signal-cards.js', global: 'DebtTrajectory' },
    'archive-desk': { file: 'archive-desk.js', global: 'ArchiveDesk' }
  };
  // the <style> each file would add; under a strict style policy the loader links <file>.css with this id instead
  var STYLE_IDS = {
    'analyse.js': 'du-style',
    'archive-desk.js': 'ad-style',
    'basics.js': 'db-style',
    'chartbook.js': 'dv-style',
    'charts.js': 'dc-style',
    'compare.js': 'dk-style',
    'energy.js': 'ek-style',
    'food.js': 'fo-style',
    'guides.js': 'dg-style',
    'insight.js': 'dn-style',
    'lanternfield.js': 'lf-style',
    'learn.js': 'dl-style',
    'metrics.js': 'dm-style',
    'money.js': 'df-style',
    'places.js': 'dz-style',
    'pullapart.js': 'pa-style',
    'plan.js': 'dq-style',
    'practice.js': 'de-style',
    'riverline.js': 'rl-style',
    'showcase.js': 'ds-style',
    'signal-cards.js': 'sc-style',
    'sport.js': 'da-style',
    'stagepath.js': 'sp-style',
    'stats.js': 'dw-style',
    'stories.js': 'dy-style',
    'strata.js': 'st-style',
    'structure.js': 'dx-style',
    'tidepool.js': 'tp-style',
    'timelines.js': 'tl-style',
    'tools.js': 'dj-style',
    'track.js': 'dt-style',
    'weather.js': 'dh-style',
    'words.js': 'dr-style'
  };
  var VERSION = '1.32.0';
  var me = document.currentScript && document.currentScript.src;
  var base = me ? me.replace(/[^/]*(\?.*)?$/, '') : '/v1/';
  var loading = {};
  var strict = null;

  /** Styles always go in as linked .css files plus CSSOM copies of style="" text. That works under any
   *  Content-Security-Policy and needs no probe: the old probe wrote an inline style attribute, which a
   *  strict policy reports as a violation in the console of every app that loads this script.
   *  Set window.DIMAU_STRICT_STYLES = false before loading this script to let template files inject inline <style>. */
  function strictStyles() {
    if (strict !== null) return strict;
    return (strict = root.DIMAU_STRICT_STYLES !== false);
  }

  function loadCss(file) {
    var id = STYLE_IDS[file];
    if (!id || document.getElementById(id)) return Promise.resolve();
    return new Promise(function (resolve) {
      var l = document.createElement('link');
      l.id = id; l.rel = 'stylesheet'; l.href = base + file.replace(/\.js$/, '.css');
      l.onload = function () { resolve(); };
      // if the stylesheet cannot load, drop the link so the template file falls back to its own <style>
      l.onerror = function () { if (l.parentNode) l.parentNode.removeChild(l); resolve(); };
      document.head.appendChild(l);
    });
  }

  /* Under a strict policy the style="" text in template markup is ignored by the browser.
   * Setting the same declarations through the CSSOM is allowed, so copy them across as nodes appear or change. */
  var seen = typeof WeakMap === 'function' ? new WeakMap() : null;
  function apply(n) {
    var v = n.getAttribute('style');
    if (v == null || (seen && seen.get(n) === v)) return;
    n.style.cssText = v;
    if (seen) seen.set(n, n.getAttribute('style'));
  }
  function applyAll(n) {
    if (!n || n.nodeType !== 1) return;
    if (n.hasAttribute('style')) apply(n);
    var all = n.querySelectorAll('[style]');
    for (var i = 0; i < all.length; i++) apply(all[i]);
  }
  function watchStyles(el) {
    applyAll(el);
    if (typeof MutationObserver !== 'function') return;
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.type === 'attributes') { if (m.target.nodeType === 1) apply(m.target); }
        else for (var j = 0; j < m.addedNodes.length; j++) applyAll(m.addedNodes[j]);
      }
    }).observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
  }

  function addTheme() {
    if (document.getElementById('di-theme-css')) return;
    var l = document.createElement('link');
    l.id = 'di-theme-css'; l.rel = 'stylesheet'; l.href = base + 'dimau-infographics.css';
    var first = document.head.querySelector('link[rel="stylesheet"], style');
    document.head.insertBefore(l, first || null); // app styles that follow can override the defaults
  }

  function load(id) {
    var t = TEMPLATES[id];
    if (!t) return Promise.reject(new Error('Dimau Infographics: no template called "' + id + '". Available: ' + Object.keys(TEMPLATES).join(', ')));
    if (strictStyles()) return loadCss(t.file).then(function () { return loadScript(t); });
    return loadScript(t);
  }

  function loadScript(t) {
    if (root[t.global]) return Promise.resolve(root[t.global]);
    // several templates can share one file: download each file once
    if (loading[t.file]) return loading[t.file].then(function () { return root[t.global] || Promise.reject(new Error('Dimau Infographics: ' + t.file + ' did not define ' + t.global)); });
    loading[t.file] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = base + t.file; s.async = true; s.crossOrigin = 'anonymous';
      s.onload = function () { root[t.global] ? resolve(root[t.global]) : reject(new Error('Dimau Infographics: ' + t.file + ' loaded but did not define ' + t.global)); };
      s.onerror = function () { delete loading[t.file]; reject(new Error('Dimau Infographics: could not download ' + s.src)); };
      document.head.appendChild(s);
    });
    return loading[t.file];
  }

  /* The app's logo, colours and fonts (v1/brand.js), downloaded only when an app uses them. */
  var worn = null, tools = null;
  function brandTools() {
    if (root.DimauBrand) return Promise.resolve(root.DimauBrand);
    return tools || (tools = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = base + 'brand.js'; s.async = true; s.crossOrigin = 'anonymous';
      s.onload = function () { if (root.DimauBrand) return resolve(root.DimauBrand); tools = null; reject(new Error('Dimau Infographics: brand.js loaded but did not define DimauBrand')); };
      s.onerror = function () { tools = null; reject(new Error('Dimau Infographics: could not download ' + s.src)); };
      document.head.appendChild(s);
    }));
  }
  /** Sets the look of every chart, those on the page and those still to come: a kit's name, an app's own kit, or null for the shared look. */
  function brand(kit) {
    var before = worn; worn = kit || null;
    return brandTools().then(function (B) {
      var k; try { k = B.kit(kit); } catch (e) { if (worn === kit) worn = before; throw e; } // a name that does not exist changes nothing
      if (worn !== (kit || null)) return k; // a later call has taken over
      var all = document.querySelectorAll('[data-di-template]:not([data-di-brand-own])');
      for (var i = 0; i < all.length; i++) k ? B.apply(all[i], k, { logo: !all[i].hasAttribute('data-di-brand-bare') }) : B.clear(all[i]);
      if (all.length) B.redraw();
      return k;
    });
  }
  /** Before a chart is drawn: its own brand if it was given one, or the page's. A brand that cannot be had never stops a chart. */
  function dress(el, cfg) {
    var own = cfg.brand !== undefined, kit = own ? cfg.brand : worn;
    if (own) el.setAttribute('data-di-brand-own', ''); else el.removeAttribute('data-di-brand-own');
    if (cfg.logo === false) el.setAttribute('data-di-brand-bare', ''); else el.removeAttribute('data-di-brand-bare');
    if (!kit) { if (root.DimauBrand) root.DimauBrand.clear(el); return Promise.resolve(); }
    return brandTools().then(function (B) { B.apply(el, own ? kit : worn, { logo: cfg.logo }); }).catch(function (e) { console.warn(e.message); });
  }

  function mount(target, cfg) {
    cfg = cfg || {};
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return Promise.reject(new Error('Dimau Infographics: mount target not found: ' + target));
    if (!cfg.data) return Promise.reject(new Error('Dimau Infographics: mount needs data'));
    if (cfg.theme !== false) { addTheme(); el.classList.add('di-theme'); }
    var start = worn;
    return Promise.all([load(cfg.template), dress(el, cfg)]).then(function (got) {
      // the page's brand was changed while this chart was still downloading
      return cfg.brand === undefined && worn !== start ? dress(el, cfg).then(function () { return got; }) : got;
    }).then(function (got) {
      var Ctor = got[0];
      if (strictStyles()) watchStyles(el);
      var inst = new Ctor(el, cfg.data, cfg.options);
      if (cfg.on) Object.keys(cfg.on).forEach(function (k) { inst.on(k, cfg.on[k]); });
      el.setAttribute('data-di-template', cfg.template);
      return inst;
    });
  }

  root.DimauInfographics = { version: VERSION, base: base, templates: Object.keys(TEMPLATES), load: load, mount: mount, brand: brand, addTheme: addTheme, strictStyles: strictStyles, watchStyles: watchStyles };
  // <script src=".../v1/dimau-infographics.js" data-brand="fijian-bible"></script> does the same as brand('fijian-bible')
  var asked = document.currentScript && document.currentScript.getAttribute('data-brand');
  if (asked) brand(asked).catch(function (e) { console.warn(e.message); });
})(typeof self !== 'undefined' ? self : this);
