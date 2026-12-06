/* viewer.js v9 – Burn-In-Archiv als erste Ansicht von stats.html.
   Einbinden: <script src="/viewer.js"></script> vor </body>, NACH burn.js, tracker.js und dem Inline-Skript.
   Jeder Screenshot = der echte Zustand von #wear (Cursor-Burns) und #ghosts (Text-Burns).
   - Umschalter Stats / Subpages (Overview oben links UND in der Tabelle "State archive")
   - Subpages werden im Hintergrund per unsichtbarem iframe fotografiert (BG-Block unten)
   - "Each metric" ist auf der Stats-Seite ausgeblendet (steht im Overlay der Headerzeile, overlay.js)
   - v8: Handy: mehr Abstand Kategorien -> Graph, blassere Frames, Linie antippen + halten zeigt ihren Namen
   - v9: Frames werden auf dem Server gespeichert (archive.php, letzte 30 je Quelle + Gerätetyp);
         Desktop- und Handy-Frames sind getrennt (jedes Gerät zeigt nur Frames seines Typs) */
(function () {
  var C = {
    SNAP_MS: 30000,
    W: 1280 /* Auflösung der Screenshots (Breite in px). 480 = alt, 960 = scharf, 1280+ = sehr scharf */,
    MAX: 30 /* max. Anzahl gespeicherter Frames */,
    KEY: "wt_arc",
    BUDGET: 2000000 /* max. Zeichen (≈ Bytes) für das Stats-Archiv in localStorage; der Rest (~3 MB) bleibt für die Subpage-Frames frei */,
  };

  /* ---------- SERVER-SPEICHERUNG ---------- */
  var SYNC = {
    on: true,
    url: "/archive.php" /* Pfad zum Server-Skript */,
    every: 60000 /* ms zwischen zwei Abgleichen mit dem Server */,
    max: 30 /* so viele Frames je Quelle und Gerätetyp bleiben erhalten */,
  };

  /* ---------- LOOK DER FRAMES: hier anpassen ---------- */
  var FRAME = {
    /* Fläche der Frames (sichtbar, wo der Screenshot transparent ist). Der Screenshot selbst bleibt immer bei 100 % */
    backgroundColor: "128,128,128" /* r,g,b */,
    backgroundOpacity: 0.015 /* nur die Fläche, 0 = ganz transparent */,
    mobBackgroundOpacity: 0.008 /* Handy */,
    /* Subpage-Screenshots: Hintergrundfarbe des Bildes durchsichtig machen, damit der Frame dahinter durchscheint */
    keyOut: true,
    keyLow: 10 /* Farbabstand zum Hintergrund, bis zu dem ein Pixel ganz transparent wird */,
    keyHigh: 60 /* ab diesem Abstand ist ein Pixel voll deckend (dazwischen weicher Übergang) */,
    keyTint: 0.8 /* Deckkraft der Hintergrundfarbe des Subpage-Frames */,
    mobKeyTint: 0.6 /* Handy */,
    /* Rahmen */
    borderColor: "47,39,35" /* r,g,b */,
    borderOpacity: 0.05,
    borderWidth: 0.25 /* px */,
    borderRadius: 0 /* px, 0 = eckig */,
    shadow: "none" /* z.B. "3px 4px 7px rgba(55,50,50,.16)" */,

    /* aktiver (vorderster) Frame */
    activeBorderColor: "97,89,85",
    activeBorderOpacity: 0.1,

    /* Dicke / Tiefe (echte 3D-Seitenflächen) */
    depth: 0 /* Dicke des Frames in px, 0 = flach */,
    sideColor: "155,155,155" /* r,g,b der Seitenflächen */,
    sideOpacity: 0.03 /* Fläche der Seiten */,
    sideBorderOpacity: 0.15 /* Kanten der Seiten */,
    layers: 0 /* zusätzliche Zwischenebenen in der Dicke (0 = keine) */,
    backOpacity: 0.5 /* Rückseite: Rahmen-Deckkraft relativ zur Vorderseite */,

    /* Größe, Abstand, Transparenz */
    width: 0.5 /* Frame-Breite relativ zum Viewport */,
    gap: 0.36 /* Tiefenabstand zwischen Frames (relativ zur Breite) */,
    yStep: 14 /* vertikaler Versatz pro Frame in px */,
    opacity: 1 /* max. Deckkraft (1 = vorderster Frame samt Burn-ins voll sichtbar) */,
    fade: 0.16 /* Deckkraftverlust pro Frame nach hinten */,
    minOpacity: 0.1 /* untere Grenze der Deckkraft */,
    maxVisible: 14 /* wie viele Frames nach hinten sichtbar sind */,

    /* Klick: Frame fährt nach rechts heraus */
    slide: 0.6 /* Weg nach rechts, relativ zur Frame-Breite (0 = aus) */,
    slideSpeed: 0.1 /* Geschwindigkeit der Bewegung (0.05 = träge, 0.2 = schnell) */,
  };

  /* ---------- FARBEN DER STATS-SEITE: hier anpassen ---------- */
  var THEME = {
    bg: "#ffffff" /* Hintergrund */,
    fg: "#000000" /* große Schrift */,
    fgSmall: "#000000" /* kleine Schrift (HUD, Tabelle, Buttons) */,
    burn: "#55524d" /* Farbe der Text-Ghosts (auch im Screenshot) */,
    ui: "47,39,35" /* r,g,b für Pills/Buttons (Fläche + Rand) */,
    shadow: "3px 4px 7px rgba(55,50,50,.16)" /* Textschatten, "none" = aus */,
    paperOpacity: 0 /* Papier-Overlay (image2.png), 0 = aus */,
    texOpacity: 0 /* Hintergrund-Textur #tex, 0 = aus */,
    grainOpacity: 0 /* Filmkorn #grain, 0 = aus */,
    scanlines: false /* CRT-Scanlines #crt */,
    showWear: false /* Cursor-Burns (#wear) auf der Seite zeigen; Screenshots enthalten sie trotzdem */,
    showGhosts: false /* Text-Ghosts (#ghosts) auf der Seite zeigen */,
    textSize: 12 /* px: Text + Überschriften unter dem Viewer (wie die Zeile oben) */,
    legendGap: 2 /* px zwischen den Kategorien im Graph-Bereich */,
    graphGap: 8 /* px zwischen Kategorienliste und Graph (kleiner = Graph sitzt höher) */,
    mobGraphGap: 28 /* Handy: px zwischen Kategorienliste und Graph */,
    metricCols:
      "210px 110px 340px 60px" /* (nicht mehr genutzt, Each metric hat jetzt Name über Wert + Prozent) */,
    metricColGap: 12 /* px zwischen den Spalten */,
    metricRowPad: 0 /* px oben/unten pro Zeile */,
    metricGraphH: 16 /* px Höhe der kleinen Kurven (nicht mehr genutzt, Kurven sind ausgeblendet) */,
    metricValW: 120 /* px feste Breite der Wert-Spalte: alle Prozentzahlen beginnen dadurch an derselben vertikalen Linie (muss breiter sein als der längste Wert) */,
    metricPctGap: 40 /* px zusätzlicher Abstand zwischen Wert-Spalte und Prozent (+1,999.3% ↗) */,
    arrowFont:
      "font-family:'DejaVu Sans','Segoe UI Symbol','Arial Unicode MS','Noto Sans Symbols2','Noto Sans Symbols',Arial,sans-serif!important;font-style:normal!important;font-weight:400!important;font-variant-emoji:text!important;" /* Schrift der Pfeile U+2197 / U+2198 (Textglyph statt Emoji) */,
    metricLine: 1.05 /* Zeilenhöhe der Texte (kleiner = Zeilen enger) */,
    tierCols:
      "220px auto" /* "Decay level of the sub-pages": Breite der Namensspalte | Prozent */,
    mobMetricVal: 100 /* (nicht mehr genutzt) */,
    mobMetricPct: 60 /* (nicht mehr genutzt) */,
    mobMetricPad: 6 /* Mobile, "Each metric": px Abstand oberhalb/unterhalb jedes Eintrags */,
    mobCodeGap: 6 /* Mobile, "All live measurements": px zwischen Code und Kategoriename */,
    mobNameGap: 12 /* ... zwischen Kategoriename und T0 */,
    mobT0Gap: 12 /* ... zwischen T0 und Now */,
    mobArcGap: 10 /* Mobile, "State archive": px zwischen den Spalten */,
    headTop: 54 /* px von Oberkante des Screens bis zur Überschrift (= Abstand HUD "User 1 …" -> Überschrift), überall gleich */,
    headData: 15 /* px zwischen Überschrift und Datenliste, überall gleich */,
  };

  /* ---------- EINBLENDEN "State archive": hier anpassen ---------- */
  var ARCFADE = {
    dur: 1.8 /* s Dauer pro Element (wie "Each metric") */,
    ease: "cubic-bezier(.22,.61,.36,1)",
    head: 0.1 /* s Verzögerung Überschrift */,
    sub: 0.22 /* s Verzögerung Untertitel */,
    thead: 0.34 /* s Verzögerung Tabellenkopf */,
    rows: 0.46 /* s Startverzögerung der ersten Zeile */,
    rowStep: 70 /* ms zusätzlich pro Zeile */,
    threshold: 0.2 /* Anteil des Bereichs, der sichtbar sein muss */,
  };

  /* ---------- NAVIGATION DURCH DIE FRAMES: hier anpassen ---------- */
  var NAV = {
    mouseSpeed: 0.006,   /* Desktop: Frames pro px Ziehen */
    touchSpeed: 0.016,   /* Handy: Frames pro px Wischen (vorher 0.006) */
    flick: 0.94,         /* Handy: Schwung-Auslauf pro Frame (0.90 = kurz, 0.97 = lang) */
    flickMin: 0.004,     /* Handy: Mindestgeschwindigkeit, ab der Schwung entsteht */
    follow: 0.09,        /* Desktop: wie schnell die Anzeige dem Ziel folgt */
    mobFollow: 0.2       /* Handy: dasselbe, schneller (0.09 = träge, 0.3 = direkt) */
  };

  var stage = document.getElementById("stage"),
    wrap = document.getElementById("wrap");
  if (!stage) return;

  /* ---------- Styles (Variablen aus style.css) ---------- */
  var css =
    ":root{color-scheme:only light;--bg:" +
    THEME.bg +
    ";--fg:" +
    THEME.fg +
    ";--fg-small:" +
    THEME.fgSmall +
    ";--burn:" +
    THEME.burn +
    "}" +
    "html,body{background:" +
    THEME.bg +
    "}" +
    "body::after{opacity:" +
    THEME.paperOpacity +
    "}" +
    "#tex{opacity:" +
    THEME.texOpacity +
    "}" +
    "#grain{opacity:" +
    THEME.grainOpacity +
    "}" +
    (THEME.scanlines ? "" : "#crt{display:none}") +
    (THEME.showWear ? "" : "#wear{opacity:0!important}") +
    (THEME.showGhosts ? "" : "#ghosts{opacity:0!important}") +
    "h1,h2,#list a{text-shadow:" +
    THEME.shadow +
    "}" +
    /* Index-Bereich: aller Text wie .textblock der Subpages, Überschriften in derselben Größe, keine Ziffern/Rahmen */
    "#tblsec,#tblsec *,.dsec,.dsec *,#list,#list *,#stage h2,#stage .sub,#stage .note,#stage ol.tiers,#stage table,#stage th,#stage td{" +
    "font:400 " +
    THEME.textSize +
    "px/1.25 'Times New Roman',Times,serif!important;" +
    "letter-spacing:0!important;text-transform:uppercase!important;text-align:left!important;" +
    "color:var(--fg-small)!important;text-shadow:none!important;background:none!important;border:0!important;box-shadow:none!important}" +
    "#tblsec:not(.dsec),.dsec,#list{filter:url(#xerox-s);opacity:var(--title-opacity)}" +
    "#tblsec .dsec,#tblsec #list{filter:none;opacity:1}" +
    "#stage table{margin:0!important;border-collapse:collapse!important}" +
    "#stage>:not(#viewer) h1,#stage>:not(#viewer) h2,#tblsec h2,.dsec h2{margin-top:" +
    THEME.headTop +
    "px!important;margin-bottom:" +
    THEME.headData +
    "px!important}" +
    "#tblsec,.dsec{padding-top:0!important}" +
    "#stage thead th{padding-top:0!important}#stage ol.tiers li:first-child{padding-top:0!important}" +
    "#tblsec,.dsec,#list{justify-content:flex-start!important;align-items:flex-start!important}" +
    "#list ul{margin:0!important;max-width:none!important}" +
    "#stage th,#stage td{padding:4px 24px 4px 0!important}" +
    "#list li a{display:block!important;padding:6px 0!important}" +
    "#list li a::before,#list li a::after{content:none!important;display:none!important}" +
    /* alle Ziffern/Marker im Index-Bereich weg (römisch I-IV, 01-04, Listenpunkte) */
    "#stage>:not(#viewer)::before,#stage>:not(#viewer)::after,#stage>:not(#viewer) *::before,#stage>:not(#viewer) *::after,#stage li::before,#stage li::after,#stage li a::before,#stage li a::after{content:none!important;display:none!important}" +
    "#stage ol,#stage ul,#stage li{list-style:none!important;counter-reset:none!important;counter-increment:none!important}" +
    /* alles inkl. Header linksbündig */
    "#stage>:not(#viewer),#stage>:not(#viewer) *,#stage h1,#stage h2,#stage h3{text-align:left!important}" +
    "#stage>:not(#viewer) h1,#stage>:not(#viewer) h2,#stage>:not(#viewer) h3,#tblsec h1,#tblsec h2,.dsec h2{margin-left:0!important;margin-right:auto!important;padding-left:0!important}" +
    "body{overflow-x:clip}" +
    "#viewer{position:relative;width:100vw;height:100vh;height:100svh;margin:0 0 0 calc(50% - 50vw);overflow:hidden;scroll-snap-align:start;scroll-snap-stop:always;touch-action:none;font-family:'Times New Roman',Times,serif}" +
    "#vw{position:absolute;inset:0;perspective:2200px;perspective-origin:50% 40%}" +
    "#vwo{position:absolute;left:38%;top:58%;width:0;height:0;transform-style:preserve-3d;transform:rotateX(-5deg) rotateY(-34deg)}" +
    ".vl{position:absolute;transform-style:preserve-3d;cursor:pointer;will-change:transform}" +
    ".vf,.vk,.vs{position:absolute;box-sizing:border-box;opacity:var(--o,1);backface-visibility:visible}" +
    ".vf{inset:0;overflow:hidden;" +
    "background:rgba(var(--tint," +
    FRAME.backgroundColor +
    "),var(--ta," +
    FRAME.backgroundOpacity +
    "));" +
    "border:" +
    FRAME.borderWidth +
    "px solid rgba(" +
    FRAME.borderColor +
    "," +
    FRAME.borderOpacity +
    ");" +
    "border-radius:" +
    FRAME.borderRadius +
    "px;" +
    "box-shadow:" +
    FRAME.shadow +
    "}" +
    ".vl.on .vf{border-color:rgba(" +
    FRAME.activeBorderColor +
    "," +
    FRAME.activeBorderOpacity +
    ")}" +
    ".vk{inset:0;pointer-events:none;border-radius:" +
    FRAME.borderRadius +
    "px;" +
    "border:" +
    FRAME.borderWidth +
    "px solid rgba(" +
    FRAME.sideColor +
    "," +
    FRAME.sideBorderOpacity * FRAME.backOpacity +
    ")}" +
    ".vs{pointer-events:none;background:rgba(" +
    FRAME.sideColor +
    "," +
    FRAME.sideOpacity +
    ");" +
    "border:" +
    FRAME.borderWidth +
    "px solid rgba(" +
    FRAME.sideColor +
    "," +
    FRAME.sideBorderOpacity +
    ")}" +
    ".vs.l{left:0;top:0;height:100%;width:" +
    FRAME.depth +
    "px;transform-origin:0 50%;transform:rotateY(90deg)}" +
    ".vs.r{right:0;top:0;height:100%;width:" +
    FRAME.depth +
    "px;transform-origin:100% 50%;transform:rotateY(-90deg)}" +
    ".vs.t{left:0;top:0;width:100%;height:" +
    FRAME.depth +
    "px;transform-origin:50% 0;transform:rotateX(-90deg)}" +
    ".vs.b{left:0;bottom:0;width:100%;height:" +
    FRAME.depth +
    "px;transform-origin:50% 100%;transform:rotateX(90deg)}" +
    ".vf img{display:block;width:100%;height:100%;-webkit-user-drag:none;pointer-events:none}" +
    ".vt{position:absolute;left:8px;bottom:6px;font:300 10px var(--mono);letter-spacing:var(--mono-spacing);color:#888;opacity:.8}" +
    ".vbar{position:absolute;display:flex;gap:20px;z-index:4;font:300 12px/1 var(--mono);letter-spacing:var(--mono-spacing);text-transform:uppercase;color:var(--fg-small)}" +
    ".vp,.vb{background:none;border:0;border-radius:0;padding:0;margin:0;color:inherit;font:inherit;letter-spacing:inherit;text-transform:uppercase;white-space:nowrap;filter:none}" +
    "#vinfo,#vinfo *{filter:none!important;-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}" +
    ".vp b{font-weight:300}.vb{cursor:pointer;opacity:.55}.vb.on{opacity:1}" +
    "#vinfo{left:14px;top:" +
    THEME.headTop +
    "px;flex-direction:column;align-items:flex-start;gap:6px}" +
    "#vsrc{display:flex;gap:14px;flex-wrap:wrap;max-width:60vw}" +
    "#vpan{display:flex;flex-direction:column;align-items:flex-start;gap:6px;margin-top:" +
    (THEME.headData - 6) +
    "px}" +
    "#stage .legend{display:flex!important;flex-direction:column!important;align-items:flex-start!important;justify-content:flex-start!important;gap:" +
    THEME.legendGap +
    "px!important;margin:0!important;width:100%;text-align:left!important}" +
    "#stage .legend button .dot{display:none!important}" +
    "#stage h2{display:block!important;padding-bottom:0!important}" +
    "#sub{white-space:pre-line!important;margin:0!important}" +
    "#stage .legend button{display:block!important;margin:0!important;padding:0!important;background:none!important;border:0!important;text-align:left!important;white-space:nowrap;" +
    "font:400 " +
    THEME.textSize +
    "px/1.25 'Times New Roman',Times,serif!important;text-transform:uppercase!important;color:var(--fg-small)!important}" +
    "#stage .vgr :not(svg):not(svg *){font:400 " +
    THEME.textSize +
    "px/1.25 'Times New Roman',Times,serif!important;text-transform:uppercase!important;text-align:left!important;color:var(--fg-small)!important}" +
    "#vtip{position:fixed;z-index:50;pointer-events:none;display:none;font:400 10px/1 'Times New Roman',Times,serif;text-transform:uppercase;letter-spacing:.02em;white-space:nowrap;color:var(--fg-small)}" +
    "#stage .grid{margin:0!important;max-width:100%!important}" +
    "#stage .card{column-gap:" +
    THEME.metricColGap +
    "px!important;padding:" +
    THEME.metricRowPad +
    "px 0!important;align-items:center!important}" +
    "#stage .card,#stage .card *{line-height:" +
    THEME.metricLine +
    "!important}" +
    "#stage .card h3,#stage .card .val,#stage .card .pct{margin:0!important}" +
    "#stage .card .pct{text-align:right!important}" +
    /* "Each metric": keine Graphen. Zeile 1: Name. Zeile 2: Wert + Abstand + Prozent mit Pfeil. Gilt für Desktop und Handy. */
    "#stage .card canvas{display:none!important}" +
    "#stage .grid{width:max-content!important;max-width:100%!important}" +
    "#stage .card{display:grid!important;grid-template-columns:" +
    THEME.metricValW +
    "px auto!important;grid-template-areas:'n n' 'v p'!important;justify-content:start!important;column-gap:" +
    THEME.metricPctGap +
    "px!important;row-gap:0!important;align-items:baseline!important}" +
    "#stage .card h3{grid-area:n!important}#stage .card .val{grid-area:v!important}#stage .card .pct{grid-area:p!important;text-align:left!important}" +
    "#stage>:not(#viewer) .card .pct[data-dir='up']::after{content:' \\2197\\FE0E'!important;display:inline!important;" +
    THEME.arrowFont +
    "}" +
    "#stage>:not(#viewer) .card .pct[data-dir='down']::after{content:' \\2198\\FE0E'!important;display:inline!important;" +
    THEME.arrowFont +
    "}" +
    /* Desktop: dasselbe Layout nochmal mit höherer Spezifität, damit keine Seiten-CSS (z. B. 4 Spalten) es überstimmt */
    "@media(min-width:701px){" +
    "#stage #grid.grid,#stage #grid,#stage .grid{display:block!important;width:max-content!important;max-width:100%!important;grid-template-columns:none!important}" +
    "#stage #grid .card,#stage .grid .card{display:grid!important;grid-template-columns:" +
    THEME.metricValW +
    "px auto!important;grid-template-rows:auto auto!important;grid-template-areas:'n n' 'v p'!important;justify-content:start!important;column-gap:" +
    THEME.metricPctGap +
    "px!important;row-gap:0!important;align-items:baseline!important;width:auto!important;padding:" +
    THEME.mobMetricPad +
    "px 0!important}" +
    "#stage #grid .card canvas,#stage .grid .card canvas{display:none!important}" +
    "#stage #grid .card h3,#stage .grid .card h3{grid-area:n!important}" +
    "#stage #grid .card .val,#stage .grid .card .val{grid-area:v!important;text-align:left!important}" +
    "#stage #grid .card .pct,#stage .grid .card .pct{grid-area:p!important;text-align:left!important}" +
    "}" +
    /* Decay levels + Erklärtexte: alles linksbündig */
    "#stage ol.tiers{margin:0 0 24px!important;padding:0!important;text-align:left!important}" +
    "#stage ol.tiers li{display:grid!important;grid-template-columns:" +
    THEME.tierCols +
    "!important;justify-content:start!important;column-gap:12px!important;width:auto!important;margin:0!important;padding:1px 0!important}" +
    "#stage ol.tiers li>span:empty{display:none!important}" +
    "#stage ol.tiers li .tpct{text-align:left!important}" +
    "#stage .note{margin:14px 0 0!important;max-width:none!important;text-align:left!important}" +
    ".vcb{display:inline-block;min-width:2.4em;margin-right:.5em;white-space:pre;text-align:left}" +
    /* OV / IN Umschalter: feste Position unten, großzügige Tippfläche; Langtext (.l) auf Desktop, Kürzel (.s) auf dem Handy */
    "#vmodes{position:fixed;left:0;right:0;width:auto;transform:none;justify-content:center;pointer-events:none;bottom:calc(env(safe-area-inset-bottom,0px) + 10px);z-index:2100;filter:none;-webkit-backdrop-filter:none;backdrop-filter:none}" +
    "#vmodes .vb{pointer-events:auto;filter:none!important;-webkit-font-smoothing:antialiased;touch-action:manipulation;-webkit-tap-highlight-color:transparent;padding:10px 8px;margin:-10px -8px;line-height:1}" +
    "#vmodes .vb .s{display:none}" +
    /* State archive: Quellen-Auswahl (Stats / Subpages) anstelle des Untertitels */
    "#arcsrc{display:flex!important;flex-wrap:wrap;gap:6px 14px;margin:0 0 " +
    THEME.textSize * 1.25 +
    "px!important}" +
    "#arcsrc .vb{cursor:pointer;opacity:.55;padding:2px 0!important;white-space:nowrap}#arcsrc .vb.on{opacity:1}" +
    /* State archive: Datum + Uhrzeit */
    "#arcsec .tt{margin-left:.4em;white-space:nowrap}#arcsec .dd{white-space:nowrap}" +
    /* State archive: Einblenden beim Scrollen (Überschrift, Untertitel, Tabellenkopf, Zeilen gestaffelt) */
    "#arcsec h2,#arcsec .sub,#arcsec thead,#arcsec tbody tr{opacity:0;transition:opacity " +
    ARCFADE.dur +
    "s " +
    ARCFADE.ease +
    ";transition-delay:0s}" +
    "#arcsec.arc-in h2,#arcsec.arc-in .sub,#arcsec.arc-in thead,#arcsec.arc-in tbody tr{opacity:1}" +
    "#arcsec.arc-in h2{transition-delay:" +
    ARCFADE.head +
    "s}" +
    "#arcsec.arc-in .sub{transition-delay:" +
    ARCFADE.sub +
    "s}" +
    "#arcsec.arc-in thead{transition-delay:" +
    ARCFADE.thead +
    "s}" +
    "#arcsec.arc-in tbody tr{transition-delay:calc(var(--i,0) * " +
    ARCFADE.rowStep +
    "ms + " +
    ARCFADE.rows +
    "s)}" +
    /* Mobile: "All live measurements" immer einzeilig, ohne Abkürzen mit … (kurze Namen, enge Spalten) */
    "@media(max-width:700px){" +
    "#tblsec table{table-layout:auto!important;width:auto!important;max-width:100%!important}" +
    "#tblsec th,#tblsec td{white-space:nowrap!important;overflow:visible!important;text-overflow:clip!important;padding:4px 0!important;font-size:" +
    THEME.textSize +
    "px!important}" +
    "#tblsec th.no,#tblsec td.no{padding-right:" +
    THEME.mobCodeGap +
    "px!important}" +
    "#tblsec th.me,#tblsec td.me{padding-right:" +
    THEME.mobNameGap +
    "px!important}" +
    "#tblsec th.t0,#tblsec td.t0{padding-right:" +
    THEME.mobT0Gap +
    "px!important}" +
    "}" +
    /* Mobile: "State archive" – alles einzeilig, nur Datum und Uhrzeit untereinander; übrige Spalten oben bündig auf Höhe des Datums */
    "@media(max-width:700px){" +
    "#stage #arcsec table{table-layout:auto!important;width:auto!important;max-width:100%!important}" +
    "#stage #arcsec th,#stage #arcsec td{white-space:nowrap!important;vertical-align:top!important;overflow:visible!important;text-overflow:clip!important;padding:4px " +
    THEME.mobArcGap +
    "px 4px 0!important}" +
    "#stage #arcsec th:last-child,#stage #arcsec td:last-child{padding-right:0!important}" +
    "#stage #arcsec td.me .dd,#stage #arcsec td.me .tt{display:block!important;margin-left:0!important}" +
    "}" +
    /* nur schmale Handys (bis 374px, z. B. 360px): 1px kleiner, damit die Zeile noch passt */
    "@media(max-width:374px){#tblsec th,#tblsec td{font-size:" +
    (THEME.textSize - 1) +
    "px!important}" +
    "#stage #arcsec th,#stage #arcsec td{font-size:" +
    (THEME.textSize - 1) +
    "px!important;padding-right:" +
    Math.max(5, THEME.mobArcGap - 4) +
    "px!important}" +
    "#stage #arcsec th:last-child,#stage #arcsec td:last-child{padding-right:0!important}}" +
    /* Mobile: Screens so hoch wie der größtmögliche Bildschirm (lvh). Mit svh sind sie kürzer als der sichtbare Bereich,
       sobald die Browserleiste einfährt, und der Header des nächsten Screens schaut unten hervor. */
    "@media(max-width:700px){#tblsec,.dsec{min-height:100vh!important;min-height:100lvh!important}#viewer{height:100vh!important;height:100lvh!important}}" +
    /* Mobile: "Each metric" – Abstand pro Eintrag, Wert und Prozent bauen sich kurz nach dem Namen auf */
    "@media(max-width:700px){" +
    "#stage .card{padding:" +
    THEME.mobMetricPad +
    "px 0!important}" +
    "#stage .card>.val,#stage .card>.pct{opacity:0;transition:opacity 1.1s cubic-bezier(.22,.61,.36,1);transition-delay:0s}" +
    "#stage .show .card>.val,#stage .show .card>.pct{opacity:1;transition-delay:calc(var(--i) * 120ms + 300ms)}" +
    "}" +
    /* Mobile: OVERVIEW -> OV, INDEX -> IN (echte Spans statt font-size:0-Trick, damit die Tippfläche nicht verschwindet) */
    "@media(max-width:700px){#vmodes .vb .l{display:none}#vmodes .vb .s{display:inline}}" +
    "@media(max-width:700px){#vinfo{gap:4px}#vpan{gap:4px;margin-top:" +
    (THEME.headData - 4) +
    "px}}" +
    /* Mobile: Fläche der Frames noch blasser */
    "@media(max-width:700px){.vf{background:rgba(var(--tint," +
    FRAME.backgroundColor +
    "),var(--tam," +
    FRAME.mobBackgroundOpacity +
    "))}}";
  var el = document.createElement("style");
  el.textContent = css;
  document.head.appendChild(el);

  /* ---------- DOM (bewusst ohne h1/p/canvas: burn.js darf diese Elemente nicht als Burn-Ziele indizieren) ---------- */
  var hero = document.querySelector(".hero");
  if (hero) hero.style.display = "none";
  var v = document.createElement("section");
  v.id = "viewer";
  v.innerHTML =
    '<div id="vw"><div id="vwo"></div></div>' +
    '<div class="vbar" id="vinfo"><div class="vp">Next screenshot <b id="vcd">30</b> s</div><div class="vp">States <b id="vcnt">0</b></div><div id="vsrc"></div><div id="vpan"></div></div>';
  stage.insertBefore(v, stage.firstChild);
  var modes = document.createElement("div");
  modes.className = "vbar";
  modes.id = "vmodes";
  modes.innerHTML =
    '<button type="button" class="vb on" data-m="ov"><span class="l">Overview</span><span class="s">OV</span></button>' +
    '<button type="button" class="vb" data-m="ix"><span class="l">Index</span><span class="s">IN</span></button>';
  document.body.appendChild(modes);

  /* State archive: direkt nach den Screenshots, vor "All live measurements" */
  var arcSec = null;
  if (wrap) {
    arcSec = document.createElement("section");
    arcSec.className = "dsec";
    arcSec.id = "arcsec";
    arcSec.innerHTML =
      '<h2>State archive</h2><p class="sub" id="arcsrc"></p><table><thead><tr><th class="no">No.</th><th class="me">Date / time</th><th>Wear</th><th>Ghosts</th><th>Energy</th><th>Stored</th><th>CO₂</th></tr></thead><tbody id="varc"></tbody></table>';
    var tb = document.getElementById("tblsec");
    if (tb && tb.parentNode) tb.parentNode.insertBefore(arcSec, tb);
    else wrap.appendChild(arcSec);
  }

  /* ---------- Helfer ---------- */
  var z = function (n) {
    return (n < 10 ? "0" : "") + n;
  };
  var fd = function (t) {
    var x = new Date(t);
    return z(x.getDate()) + "." + z(x.getMonth() + 1) + "." + x.getFullYear();
  };
  var ft = function (t) {
    var x = new Date(t);
    return z(x.getHours()) + ":" + z(x.getMinutes()) + ":" + z(x.getSeconds());
  };
  var nf = function (n, d) {
    return Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: d });
  };
  var mk = function (w, h) {
    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };
  var clampN = function (x) {
    return Math.min(states.length - 1, Math.max(0, x));
  };

  /* ---------- Gerätetrennung + Server-Abgleich ---------- */
  var devNow = function () {
    return innerWidth <= 700 ? "m" : "d";
  };
  /* Frames ohne Gerätekennung (ältere): Hochformat = Handy, sonst Desktop */
  var devOf = function (o) {
    return o.dev || (o.ar < 1 ? "m" : "d");
  };
  var mine = function (arr) {
    return (arr || []).filter(function (o) {
      return devOf(o) === devNow();
    });
  };
  var readArr = function (k) {
    try {
      return JSON.parse(localStorage.getItem(k) || "[]");
    } catch (e) {
      return [];
    }
  };
  var keyOf = function (id) {
    return id === "stats" ? C.KEY : "wt_sub_" + id;
  };
  var REM = {}; /* vom Server geladene Frames je Quelle */
  var PUSHED = {}; /* zuletzt hochgeladener Zeitstempel je Quelle */
  try {
    PUSHED = JSON.parse(localStorage.getItem("wt_pushed") || "{}");
  } catch (e) {}
  function setPushed(src, ts) {
    if (ts > (PUSHED[src] || 0)) {
      PUSHED[src] = ts;
      try {
        localStorage.setItem("wt_pushed", JSON.stringify(PUSHED));
      } catch (e) {}
    }
  }
  /* lokale + Server-Frames dieses Gerätetyps, neueste zuerst, höchstens SYNC.max */
  function getArr(id) {
    var seen = {},
      out = [];
    mine(readArr(keyOf(id)))
      .concat(mine(REM[id]))
      .forEach(function (o) {
        if (!seen[o.ts]) {
          seen[o.ts] = 1;
          out.push(o);
        }
      });
    out.sort(function (a, b) {
      return b.ts - a.ts;
    });
    return out.slice(0, SYNC.max);
  }
  function pick(o) {
    var r = {};
    for (var k in o) if (k !== "el" && k !== "sx") r[k] = o[k];
    r.dev = devOf(o);
    return r;
  }
  function push(src, o, done) {
    if (!SYNC.on || !/^data:/.test(o.img || "")) {
      if (done) done();
      return;
    }
    var f = pick(o);
    fetch(SYNC.url + "?src=" + encodeURIComponent(src) + "&dev=" + f.dev, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(f),
    })
      .then(function (r) {
        return r.ok ? r.json() : Promise.reject();
      })
      .then(function (e) {
        if (src === "stats" && e && e.img) {
          o.img = e.img; /* lokal nur noch Verweis statt Bilddaten */
          save();
        }
        setPushed(src, o.ts);
        if (done) done();
      })
      .catch(function () {
        if (done) done();
      });
  }
  /* noch nicht hochgeladene lokale Frames einer Quelle (älteste zuerst) hochladen */
  function syncUp(src) {
    if (!SYNC.on) return;
    var last = PUSHED[src] || 0;
    var todo = mine(readArr(keyOf(src)))
      .filter(function (o) {
        return o.ts > last;
      })
      .sort(function (a, b) {
        return a.ts - b.ts;
      })
      .slice(-SYNC.max);
    (function nxt() {
      var o = todo.shift();
      if (o) push(src, o, nxt);
    })();
  }
  function pull() {
    if (!SYNC.on) return;
    var srcs = ["stats"].concat(BG.pages),
      i = 0;
    (function nxt() {
      var s = srcs[i++];
      if (!s) {
        refreshSrc();
        return;
      }
      fetch(SYNC.url + "?src=" + encodeURIComponent(s) + "&dev=" + devNow(), {
        cache: "no-store",
      })
        .then(function (r) {
          return r.ok ? r.json() : [];
        })
        .then(function (l) {
          REM[s] = Array.isArray(l) ? l : [];
          nxt();
        })
        .catch(nxt);
    })();
  }

  /* echte Werte aus tracker.js / burn.js */
  function M() {
    var o = { wear: 0, gh: 0, wh: 0, co2: 0, kb: 0, st: 0 };
    try {
      var m = window.WT.derive(window.WT.load());
      o.wear = m.wear;
      o.wh = m.wh;
      o.co2 = m.co2;
      o.kb = m.kb;
      o.st = m.stored;
    } catch (e) {}
    try {
      o.wear = window.WT_BURN.wear();
      o.gh = window.WT_BURN.ghosts();
    } catch (e2) {}
    return o;
  }

  /* ---------- Screenshot: #wear kopieren, #ghosts als Text neu zeichnen ---------- */
  function ghostsTo(x, sx) {
    var gh = document.getElementById("ghosts");
    if (!gh) return;
    var ink =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--burn")
        .trim() || "#55524d";
    Array.prototype.forEach.call(gh.children, function (n) {
      var cs = getComputedStyle(n),
        r = n.getBoundingClientRect(),
        a = parseFloat(cs.opacity);
      if (!(a > 0.02) || !r.width) return;
      x.globalAlpha = Math.min(1, a);
      if (n.tagName === "IMG") {
        try {
          x.drawImage(n, r.left * sx, r.top * sx, r.width * sx, r.height * sx);
        } catch (e) {}
        return;
      }
      var fs = parseFloat(cs.fontSize) || 14,
        lh = (parseFloat(cs.lineHeight) || fs * 1.2) * sx,
        maxw = r.width * sx;
      var t = (n.innerText || n.textContent || "").trim();
      if (cs.textTransform === "uppercase") t = t.toUpperCase();
      x.font =
        cs.fontStyle +
        " " +
        cs.fontWeight +
        " " +
        Math.max(4, fs * sx) +
        "px " +
        cs.fontFamily;
      x.fillStyle = ink;
      x.textBaseline = "top";
      var ctr = cs.textAlign === "center";
      x.textAlign = ctr ? "center" : "left";
      var px = (ctr ? r.left + r.width / 2 : r.left) * sx,
        y = (r.top + (parseFloat(cs.paddingTop) || 0)) * sx;
      t.split(/\n+/).forEach(function (line) {
        var cur = "";
        line.split(" ").forEach(function (w) {
          var test = cur ? cur + " " + w : w;
          if (cur && x.measureText(test).width > maxw) {
            x.fillText(cur, px, y);
            y += lh;
            cur = w;
          } else cur = test;
        });
        x.fillText(cur, px, y);
        y += lh;
      });
    });
    x.globalAlpha = 1;
  }

  function snap() {
    if (SRC !== "stats")
      return; /* beim Betrachten einer Subpage nicht ins Stats-Archiv schreiben */
    var sx = C.W / innerWidth,
      H = Math.min(3200, Math.max(240, Math.round(innerHeight * sx)));
    var c = mk(C.W, H),
      x = c.getContext("2d");
    var wear = document.getElementById("wear");
    if (wear && wear.width) x.drawImage(wear, 0, 0, C.W, H);
    ghostsTo(x, sx);
    var s = mk(80, Math.round((80 * H) / C.W)).getContext("2d");
    s.drawImage(c, 0, 0, 80, s.canvas.height);
    var d = s.getImageData(0, 0, 80, s.canvas.height).data,
      n = 0;
    for (var i = 3; i < d.length; i += 4) if (d[i] > 8) n++;
    var m = M();
    var o = {
      ts: Date.now(),
      ar: C.W / H,
      dev: devNow(),
      img: c.toDataURL("image/png"),
      cov: (n / (d.length / 4)) * 100,
      wear: m.wear,
      gh: m.gh,
      wh: m.wh,
      co2: m.co2,
      kb: m.kb,
      st: m.st,
    };
    add(o);
    if (states.length > C.MAX) states.pop().el.remove();
    save();
    next = Date.now() + C.SNAP_MS;
    push("stats", o);
  }

  /* ---------- States ---------- */
  var states = [],
    pos = 0,
    target = 0,
    shown = -1,
    next = Date.now() + C.SNAP_MS,
    G = 100,
    BW = 400,
    moved = false,
    down = null,
    snapT,
    inView = true,
    popped = null;
  var SRC = "stats"; /* aktuelle Quelle: "stats" oder Name einer Subpage */

  function dim(o) {
    var w = BW,
      h = BW / o.ar;
    o.el.style.cssText +=
      ";width:" +
      w +
      "px;height:" +
      h +
      "px;left:" +
      -w / 2 +
      "px;top:" +
      -h / 2 +
      "px";
  }
  /* Hintergrundfarbe (Pixel oben links) des Screenshots transparent machen; Text und Burn-ins bleiben deckend */
  function keyOutBg(im, src, fr) {
    var show = function () {
      im.style.visibility = "";
    };
    var i = new Image();
    i.onerror = show;
    i.onload = function () {
      try {
        var c = mk(i.naturalWidth, i.naturalHeight),
          x = c.getContext("2d");
        x.drawImage(i, 0, 0);
        var id = x.getImageData(0, 0, c.width, c.height),
          d = id.data;
        var r0 = d[0],
          g0 = d[1],
          b0 = d[2];
        if (d[3] < 250) {
          show();
          return;
        } /* Bild ist schon transparent */
        var lo = FRAME.keyLow,
          hi = FRAME.keyHigh;
        for (var j = 0; j < d.length; j += 4) {
          var df = Math.max(
            Math.abs(d[j] - r0),
            Math.abs(d[j + 1] - g0),
            Math.abs(d[j + 2] - b0),
          );
          var k = (df - lo) / (hi - lo);
          k = k < 0 ? 0 : k > 1 ? 1 : k;
          d[j + 3] = Math.round(d[j + 3] * k);
        }
        x.putImageData(id, 0, 0);
        fr.style.setProperty("--tint", r0 + "," + g0 + "," + b0);
        fr.style.setProperty("--ta", FRAME.keyTint);
        fr.style.setProperty("--tam", FRAME.mobKeyTint);
        im.onload = show;
        im.src = c.toDataURL("image/png");
      } catch (e) {
        show();
      }
    };
    i.src = src;
  }
  function add(o) {
    var d = document.createElement("div");
    d.className = "vl";
    var T = FRAME.depth;
    if (T > 0) {
      ["l", "r", "t", "b"].forEach(function (k) {
        var sd = document.createElement("div");
        sd.className = "vs " + k;
        d.appendChild(sd);
      });
      for (var q = 1; q <= FRAME.layers; q++) {
        var ly = document.createElement("div");
        ly.className = "vk";
        ly.style.transform =
          "translateZ(" + ((-T * q) / (FRAME.layers + 1)).toFixed(1) + "px)";
        d.appendChild(ly);
      }
      var bk = document.createElement("div");
      bk.className = "vk";
      bk.style.transform = "translateZ(" + -T + "px)";
      d.appendChild(bk);
    }
    var fr = document.createElement("div");
    fr.className = "vf";
    d.appendChild(fr);
    var im = document.createElement("img");
    im.src = o.img;
    im.alt = "";
    fr.appendChild(im);
    if (FRAME.keyOut && SRC !== "stats") {
      im.style.visibility = "hidden";
      keyOutBg(im, o.img, fr);
    }
    var t = document.createElement("div");
    t.className = "vt";
    t.textContent = fd(o.ts) + " " + ft(o.ts);
    fr.appendChild(t);
    o.sx = 0;
    d.onclick = function () {
      if (moved) return;
      target = states.indexOf(o);
      popped = popped === o ? null : o;
    };
    o.el = d;
    dim(o);
    document.getElementById("vwo").appendChild(d);
    states.unshift(o);
    pos += 1;
    if (target > 0) target += 1;
    shown = -1;
    document.getElementById("vcnt").textContent = states.length;
    arc();
  }
  function save() {
    if (SRC !== "stats") return;
    var a = states.map(function (s) {
      return {
        ts: s.ts,
        ar: s.ar,
        dev: s.dev,
        img: s.img,
        cov: s.cov,
        wear: s.wear,
        gh: s.gh,
        wh: s.wh,
        co2: s.co2,
        kb: s.kb,
        st: s.st,
      };
    });
    /* localStorage ist klein (~5 MB): bei hoher Auflösung so viele neueste Frames behalten, wie hineinpassen */
    for (var n = a.length; n > 0; n = Math.floor(n * 0.7) || (n > 1 ? 1 : 0)) {
      var js = JSON.stringify(a.slice(0, n));
      if (js.length > C.BUDGET && n > 1)
        continue; /* zu groß: weniger Frames speichern, damit Platz für die Subpages bleibt */
      try {
        localStorage.setItem(C.KEY, js);
        return;
      } catch (e) {}
    }
  }

  /* ---------- Anzeige ---------- */
  function size() {
    BW = Math.max(
      180,
      Math.min(
        innerWidth * FRAME.width,
        innerHeight * FRAME.width * (innerWidth / innerHeight),
      ),
    );
    G = BW * FRAME.gap;
    states.forEach(dim);
  }
  addEventListener("resize", size);
  size();

  function layout() {
    states.forEach(function (s, i) {
      var d = i - pos,
        o =
          d < 0
            ? Math.max(0, 1 + d * 0.9)
            : Math.max(FRAME.minOpacity, 1 - d * FRAME.fade);
      s.el.style.visibility =
        o <= 0.01 || d > FRAME.maxVisible ? "hidden" : "visible";
      s.el.style.setProperty("--o", (o * FRAME.opacity).toFixed(3));
      var goal = s === popped ? FRAME.slide * BW : 0;
      s.sx += (goal - s.sx) * FRAME.slideSpeed;
      if (Math.abs(goal - s.sx) < 0.05) s.sx = goal;
      s.el.style.transform =
        "translate3d(" +
        s.sx.toFixed(1) +
        "px," +
        (-d * FRAME.yStep).toFixed(1) +
        "px," +
        (-d * G * (d < 0 ? 1.7 : 1)).toFixed(1) +
        "px)";
      s.el.classList.toggle("on", Math.abs(d) < 0.5);
    });
  }
  function panel() {
    var i = Math.round(clampN(pos));
    if (i === shown || !states[i]) return;
    shown = i;
    var s = states[i];
    var rows = [
      ["State", "#" + (states.length - i) + " / " + states.length],
      ["Date", fd(s.ts) + " " + ft(s.ts)],
      ["Wear", nf(s.wear, 2) + " %"],
      ["Burn-in", nf(s.cov, 1) + " %"],
      ["Ghosts", nf(s.gh, 0)],
      ["Power", nf(s.wh, 3) + " Wh"],
      ["Data", nf(s.kb, 1) + " KB"],
      ["Stored", nf(s.st, 1) + " KB"],
      ["CO₂", nf(s.co2, 3) + " g"],
    ];
    if (s.tier)
      rows.splice(1, 0, [
        "Level",
        s.tier,
      ]); /* Decay-Stufe (nur bei Subpage-States) */
    document.getElementById("vpan").innerHTML = rows
      .map(function (r) {
        return '<div class="vp">' + r[0] + " <b>" + r[1] + "</b></div>";
      })
      .join("");
  }
  function arc() {
    var b = document.getElementById("varc");
    if (!b) return;
    b.innerHTML = states
      .slice(0, 15)
      .map(function (s, i) {
        return (
          '<tr style="--i:' +
          i +
          '"><td class="no">' +
          (states.length - i) +
          '</td><td class="me"><span class="dd">' +
          fd(s.ts) +
          '</span> <span class="tt">' +
          ft(s.ts) +
          "</span></td><td>" +
          nf(s.wear, 2) +
          " %</td><td>" +
          nf(s.gh, 0) +
          "</td><td>" +
          nf(s.wh, 3) +
          " Wh</td><td>" +
          nf(s.st, 1) +
          " KB</td><td>" +
          nf(s.co2, 3) +
          " g</td></tr>"
        );
      })
      .join("");
  }

  /* ---------- Quelle umschalten: Stats oder eine Subpage (Overview + State archive) ---------- */
  function sources() {
    var out = [{ id: "stats", label: "Stats", key: C.KEY }],
      seen = { stats: 1 };
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (!k || k.indexOf("wt_sub_") !== 0) continue;
      var lab = k.slice(7);
      try {
        lab = JSON.parse(localStorage.getItem(k))[0].label || lab;
      } catch (e) {}
      out.push({ id: k.slice(7), label: lab, key: k });
      seen[k.slice(7)] = 1;
    }
    /* Subpages, die nur auf dem Server liegen (z. B. auf einem neuen Gerät) */
    Object.keys(REM).forEach(function (id) {
      if (seen[id] || !REM[id].length) return;
      out.push({ id: id, label: REM[id][0].label || id, key: "wt_sub_" + id });
    });
    return out;
  }
  function drawSrc() {
    var h = sources()
      .map(function (s) {
        return (
          '<button type="button" class="vb' +
          (s.id === SRC ? " on" : "") +
          '" data-s="' +
          s.id +
          '">' +
          s.label +
          "</button>"
        );
      })
      .join("");
    document.getElementById("vsrc").innerHTML = h;
    var a = document.getElementById("arcsrc");
    if (a) a.innerHTML = h;
  }
  function loadSource(id) {
    var s = sources().filter(function (q) {
      return q.id === id;
    })[0];
    if (!s) return;
    SRC = id;
    states.forEach(function (o) {
      o.el.remove();
    });
    states.length = 0;
    popped = null;
    shown = -1;
    var arr = getArr(id);
    arr.slice().reverse().forEach(add);
    pos = target = 0;
    document.getElementById("vcnt").textContent = states.length;
    drawSrc();
    arc();
  }
  /* neue Frames übernehmen (z. B. wenn der Hintergrund-iframe, ein anderer Tab oder der Server neue geliefert hat) */
  function refreshSrc() {
    drawSrc();
    var s = sources().filter(function (q) {
      return q.id === SRC;
    })[0];
    if (!s) return;
    var arr = getArr(SRC);
    if (
      arr.length &&
      (!states.length || arr.length > states.length || arr[0].ts > states[0].ts)
    )
      loadSource(SRC);
  }
  function onSrcClick(e) {
    var b = e.target.closest ? e.target.closest(".vb") : null;
    if (b) loadSource(b.dataset.s);
  }
  document.getElementById("vsrc").addEventListener("click", onSrcClick);
  /* pointerdown im Viewer darf den Klick auf die Buttons nicht als Drag werten */
  document.getElementById("vsrc").addEventListener("pointerdown", function (e) {
    e.stopPropagation();
  });
  var arcSrcEl = document.getElementById("arcsrc");
  if (arcSrcEl) arcSrcEl.addEventListener("click", onSrcClick);
  addEventListener("storage", function (e) {
    if (!e.key || e.key.indexOf("wt_sub_") === 0) refreshSrc();
  });
  drawSrc();

  /* ---------- Navigation ---------- */
   var vel = 0,
     fling = false,
     lastT = 0;
   var settle = function () {
     clearTimeout(snapT);
     snapT = setTimeout(function () {
       target = Math.round(target);
     }, 180);
   };
   v.addEventListener(
     "wheel",
     function (e) {
       e.preventDefault();
       popped = null;
       fling = false;
       target = clampN(target + (e.deltaY + e.deltaX) * 0.003);
       settle();
     },
     { passive: false },
   );
   v.addEventListener("pointerdown", function (e) {
     down = [e.clientX, e.clientY];
     moved = false;
     vel = 0;
     fling = false;
     lastT = performance.now();
     clearTimeout(snapT);
   });
   addEventListener("pointermove", function (e) {
     if (!down) return;
     var dx = e.clientX - down[0],
       dy = e.clientY - down[1];
     if (Math.abs(dx) + Math.abs(dy) > 4) {
       moved = true;
       popped = null;
     }
     var d =
       -(dx + dy) *
       (e.pointerType === "mouse" ? NAV.mouseSpeed : NAV.touchSpeed);
     target = clampN(target + d);
     var now = performance.now(),
       dt = Math.max(1, now - lastT);
     lastT = now;
     vel =
       vel * 0.6 +
       (d / dt) *
         16 *
         0.4; /* Geschwindigkeit in Frames pro Animationsschritt, geglättet */
     down = [e.clientX, e.clientY];
     clearTimeout(snapT);
   });
   addEventListener("pointerup", function (e) {
     var wasDown = !!down;
     down = null;
     if (
       wasDown &&
       e.pointerType !== "mouse" &&
       performance.now() - lastT < 80 &&
       Math.abs(vel) > NAV.flickMin
     )
       fling = true;
     else {
       fling = false;
       settle();
     }
     setTimeout(function () {
       moved = false;
     }, 0);
   });
   addEventListener("pointercancel", function () {
     down = null;
     fling = false;
     settle();
   });
 
  addEventListener("keydown", function (e) {
    if (!inView) return;
        fling = false;
    var k = e.key;
    if (/^(Arrow|Page)/.test(k)) popped = null;
    if (k === "ArrowRight" || k === "ArrowDown" || k === "PageDown")
      target = clampN(Math.round(target) + 1);
    if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp")
      target = clampN(Math.round(target) - 1);
  });

  /* Scroll-Snap (mandatory) + scroll-snap-stop:always + smooth scrollIntoView hängen auf dem Handy gern fest:
     Snap während der Fahrt abschalten, eigene Animation fahren, danach Snap wieder einschalten. */
  var navAnim = 0;
  function scrollToY(y) {
    var root = document.documentElement,
      body = document.body,
      y0 = window.scrollY,
      t0 = performance.now(),
      dur = 550,
      id = ++navAnim;
    root.style.scrollSnapType = "none";
    body.style.scrollSnapType = "none";
    function ease(t) {
      return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    }
    (function stepAnim(now) {
      if (id !== navAnim) return;
      var p = Math.min(1, (now - t0) / dur);
      window.scrollTo(0, y0 + (y - y0) * ease(p));
      if (p < 1) requestAnimationFrame(stepAnim);
      else
        setTimeout(function () {
          if (id === navAnim) {
            root.style.scrollSnapType = "";
            body.style.scrollSnapType = "";
          }
        }, 60);
    })(t0);
  }
  function goMode(m) {
    var t = m === "ov" ? v : arcSec || document.getElementById("tblsec");
    if (!t) return;
    popped = null;
    down = null;
    scrollToY(Math.max(0, t.getBoundingClientRect().top + window.scrollY));
  }
  modes.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest(".vb") : null;
    if (!b) return;
    e.preventDefault();
    goMode(b.dataset.m);
  });
  /* manuelles Scrollen bricht die Animation ab */
  ["wheel", "touchstart"].forEach(function (n) {
    addEventListener(
      n,
      function () {
        navAnim++;
      },
      { passive: true },
    );
  });

  if ("IntersectionObserver" in window)
    new IntersectionObserver(
      function (en) {
        inView = en[0].isIntersecting;
        modes.children[0].classList.toggle("on", inView);
        modes.children[1].classList.toggle("on", !inView);
      },
      { threshold: 0.5 },
    ).observe(v);

  /* State archive: beim Hineinscrollen einblenden, beim Verlassen zurücksetzen (wie die anderen Bereiche) */
  if (arcSec) {
    if ("IntersectionObserver" in window)
      new IntersectionObserver(
        function (en) {
          arcSec.classList.toggle("arc-in", en[0].isIntersecting);
        },
        { threshold: ARCFADE.threshold },
      ).observe(arcSec);
    else arcSec.classList.add("arc-in");
  }

  /* ---------- Graph "All metrics in one graph": Hilfslinien (0 / 50 / 100 %) weg, [ ] / [•] vor den Kategorien ---------- */
  var GRAPH = {
    hideEachMetric: true /* Kapitel "Each metric" auf der Stats-Seite ausblenden (steht jetzt im Overlay der Headerzeile, overlay.js) */,
    hideRefLines: true /* waagrechte Hilfslinien + Beschriftung 0 / 50 / 100 % ausblenden */,
    checkboxes: true /* vor jeder klickbaren Kategorie [ ] bzw. [•] */,
    hideAllLines: true /* im Graphen überhaupt keine Linien im Hintergrund (nur die Datenkurven bleiben) */,
    allActive: true /* beim Laden alle Kategorien im Graphen aktiv (statt nur die erste) */,
    keepScroll: true /* Klick auf eine Kategorie darf die Seite nicht zu einem anderen Kapitel springen lassen */,
    hoverLabel: true /* Hover über eine Kurve: [Kategorie] klebt klein am Cursor */,
    hoverDist: 10 /* px Abstand zur Kurve, ab dem das Label erscheint */,
    touchDist: 28 /* Handy: px Abstand zur Kurve, ab dem sie beim Antippen erkannt wird */,
    holdDim: 0.2 /* Handy, beim Halten: Deckkraft der anderen Kurven */,
    holdWidth: 2.2 /* Handy, beim Halten: Strichstärke der gewählten Kurve */,
    arrange: true /* Reihenfolge: Header, Baseline t0, "All values count from here", Kategorien, Graph */,
    blockGap: 1 /* Leerzeilen zwischen diesen Blöcken */,
  };

  function clsOf(n) {
    var c = n.className;
    return (c && c.baseVal !== undefined ? c.baseVal : c) || "";
  }
  function graphRoot() {
    var hs = stage.querySelectorAll("h1,h2,h3,h4,.sub,.note");
    for (var i = 0; i < hs.length; i++)
      if (/all metrics in one graph/i.test(hs[i].textContent))
        return hs[i].closest("section") || hs[i].parentElement;
    return null;
  }
  function isOn(b) {
    var c = clsOf(b);
    if (
      /(^|[\s_-])(off|dim|dimmed|hidden|hide|inactive|muted|disabled|unselected|deselected)($|[\s_-])/i.test(
        c,
      )
    )
      return false;
    if (
      /(^|[\s_-])(on|active|sel|selected|checked|show|shown|visible)($|[\s_-])/i.test(
        c,
      )
    )
      return true;
    var ap = b.getAttribute("aria-pressed");
    if (ap === null) ap = b.getAttribute("aria-checked");
    if (ap !== null) return ap === "true";
    return parseFloat(getComputedStyle(b).opacity) >= 0.8;
  }
  function hideEl(n) {
    if (n.getAttribute("data-vh")) return;
    n.setAttribute("data-vh", "1");
    n.style.setProperty("display", "none", "important");
  }

  /* Kategorien oben, Graph darunter (falls die Legende im DOM hinter dem Graphen steht) */
  function layoutGraph(root) {
    var legend = root.querySelector(".legend"),
      g = root.querySelector("canvas") || root.querySelector("svg");
    if (!legend || !g || legend.contains(g) || g.contains(legend)) return;
    var p = legend.parentElement;
    while (p && !p.contains(g)) p = p.parentElement;
    if (!p || p === root || p.getAttribute("data-vl")) return;
    p.setAttribute("data-vl", "1");
    var kid = function (n) {
      while (n.parentElement !== p) n = n.parentElement;
      return n;
    };
    var lc = kid(legend),
      gc = kid(g);
    p.style.setProperty("display", "flex", "important");
    p.style.setProperty("flex-direction", "column", "important");
    p.style.setProperty("align-items", "flex-start", "important");
    lc.style.setProperty("order", "-1");
    lc.style.setProperty("width", "100%");
    gc.style.setProperty("order", "1");
    gc.style.setProperty("align-self", "stretch");
  }

  /* kleinstes Element, dessen Text re trifft (inline-Teile werden zum Elternelement hochgezogen) */
  function leafText(re) {
    var all = stage.querySelectorAll("*");
    for (var i = 0; i < all.length; i++) {
      var n = all[i];
      if (
        v.contains(n) ||
        /^(SCRIPT|STYLE|BUTTON|SVG|CANVAS)$/i.test(n.tagName) ||
        !re.test(n.textContent)
      )
        continue;
      var deeper = false;
      for (var j = 0; j < n.children.length; j++)
        if (re.test(n.children[j].textContent)) {
          deeper = true;
          break;
        }
      if (deeper) continue;
      while (
        n.parentElement &&
        n.parentElement !== stage &&
        /^(SPAN|B|I|EM|STRONG|TIME|SMALL)$/i.test(n.tagName)
      )
        n = n.parentElement;
      return n;
    }
    return null;
  }
  function sp(n, k, val) {
    if (n.style.getPropertyValue(k) !== val)
      n.style.setProperty(k, val, "important");
  }

  /* Handy-Erkennung (auch für den Abstand Kategorien -> Graph und die Umbenennung der Tabellenzeilen) */
  var mqSmall = window.matchMedia
    ? window.matchMedia("(max-width:700px)")
    : { matches: false };

  function arrange(root) {
    var h = null,
      hs = root.querySelectorAll("h1,h2,h3,h4");
    for (var i = 0; i < hs.length; i++)
      if (/all metrics in one graph/i.test(hs[i].textContent)) {
        h = hs[i];
        break;
      }
    if (!h) return;
    root.classList.add("vgr");
    var kid = function (n) {
      while (n && n.parentElement !== root) n = n.parentElement;
      return n;
    };
    var base = leafText(/baseline\s*t0/i),
      note = leafText(/all values count from here/i);
    var hk = kid(h);
    if (!hk) return;
    /* Baseline-/Hinweis-Zeile gehören unter den Header; stehen sie woanders, hierher verschieben */
    [base, note].forEach(function (n, idx) {
      if (
        !n ||
        n === h ||
        n.contains(h) ||
        (base &&
          note &&
          idx === 1 &&
          (base.contains(note) || note.contains(base)))
      )
        return;
      if (!root.contains(n)) {
        var ref =
          idx === 0
            ? hk.nextSibling
            : base && root.contains(base)
              ? kid(base).nextSibling
              : hk.nextSibling;
        root.insertBefore(n, ref);
      }
    });
    var legend = root.querySelector(".legend"),
      g = root.querySelector("canvas") || root.querySelector("svg");
    var seq = [h, base, note, legend, g],
      seen = [],
      gap = (GRAPH.blockGap * THEME.textSize * 1.25).toFixed(1) + "px";
    sp(root, "display", "flex");
    sp(root, "flex-direction", "column");
    sp(root, "align-items", "flex-start");
    sp(root, "justify-content", "flex-start");
    seq.forEach(function (n, idx) {
      if (!n || !root.contains(n)) return;
      var k = kid(n);
      if (!k || seen.indexOf(k) >= 0) return;
      seen.push(k);
      sp(k, "order", String(idx));
      sp(k, "align-self", idx === 4 ? "stretch" : "flex-start");
      if (idx >= 2)
        sp(
          k,
          "margin-top",
          idx === 4
            ? (mqSmall.matches ? THEME.mobGraphGap : THEME.graphGap) + "px"
            : gap,
        );
    });
  }

  /* kürzere Namen in "All live measurements", damit alles auf dem Handy in eine Zeile passt */
  var RENAME = {
    "Decay level of the sub-pages": "Sub-pages decay",
    "Ghost copies (all pages)": "Ghost copies",
  };
  function renameRows() {
    Array.prototype.forEach.call(
      document.querySelectorAll("#tbl td.me"),
      function (td) {
        var o = td.getAttribute("data-orig") || td.textContent.trim();
        if (!RENAME[o]) return;
        td.setAttribute("data-orig", o);
        var t = mqSmall.matches ? RENAME[o] : o;
        if (td.textContent !== t) td.textContent = t;
      },
    );
  }
  if (mqSmall.addEventListener)
    mqSmall.addEventListener("change", function () {
      renameRows();
      decorateSoon();
    });

  /* "Each metric": Einheit in Klammern hinter dem Namen weglassen (steht schon beim Wert)
     + Pfeilrichtung für die Prozentzahl setzen (↗ bei Plus, ↘ bei Minus, nichts bei 0 %) */
  function trimUnits() {
    Array.prototype.forEach.call(
      document.querySelectorAll("#grid .card"),
      function (c) {
        var h = c.querySelector("h3"),
          val = c.querySelector(".val"),
          pc = c.querySelector(".pct");
        if (pc) {
          var pt = pc.textContent.trim(),
            dir = /^[-\u2212\u2013]/.test(pt)
              ? "down"
              : /[1-9]/.test(pt)
                ? "up"
                : "";
          if (dir && pc.getAttribute("data-dir") !== dir)
            pc.setAttribute("data-dir", dir);
          else if (!dir && pc.hasAttribute("data-dir"))
            pc.removeAttribute("data-dir");
        }
        if (!h || !val || h.getAttribute("data-u")) return;
        var m = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(h.textContent);
        if (!m) {
          if (/\S/.test(val.textContent)) h.setAttribute("data-u", "1");
          return;
        }
        if (val.textContent.replace(/\s+$/, "").slice(-m[2].length) === m[2]) {
          h.textContent = m[1];
          h.setAttribute("data-u", "1");
        }
      },
    );
  }

  /* Kapitel "Each metric" auf der Stats-Seite ausblenden: die Zahlenreihen stehen jetzt im Overlay (Klick auf die Headerzeile).
     Nur ausgeblendet, nicht entfernt: das Inline-Skript der Seite baut die Karten weiter (getElementById("grid")). */
  function hideEachMetric() {
    if (!GRAPH.hideEachMetric) return;
    Array.prototype.forEach.call(
      document.querySelectorAll(".dsec"),
      function (sec) {
        var h = sec.querySelector("h2");
        if (
          h &&
          /^\s*each metric\s*$/i.test(h.textContent) &&
          !sec.getAttribute("data-vh")
        ) {
          sec.setAttribute("data-vh", "1");
          sec.style.setProperty("display", "none", "important");
        }
      },
    );
  }

  function decorate() {
    hideEachMetric();
    renameRows();
    trimUnits();
    var root = graphRoot() || stage;
    if (GRAPH.checkboxes) {
      var btns = stage.querySelectorAll(".legend button");
      if (!btns.length && root !== stage)
        btns = root.querySelectorAll("button");
      Array.prototype.forEach.call(btns, function (b) {
        if (v.contains(b)) return;
        var m = b.querySelector(":scope > .vcb");
        if (!m) {
          m = document.createElement("span");
          m.className = "vcb";
          b.insertBefore(m, b.firstChild);
        }
        var t = isOn(b) ? "[•]" : "[ ]";
        if (m.textContent !== t) m.textContent = t;
      });
    }
    if (root !== stage) {
      layoutGraph(root);
      if (GRAPH.arrange) arrange(root);
    }
    if (GRAPH.hideRefLines) {
      Array.prototype.forEach.call(
        root.querySelectorAll("svg line"),
        function (l) {
          if (
            GRAPH.hideAllLines ||
            Math.abs(
              (parseFloat(l.getAttribute("y1")) || 0) -
                (parseFloat(l.getAttribute("y2")) || 0),
            ) < 0.5
          )
            hideEl(l);
        },
      );
      Array.prototype.forEach.call(
        root.querySelectorAll(
          "svg [class*='grid'],svg [class*='guide'],svg [class*='ref'],svg [class*='tick']",
        ),
        hideEl,
      );
      Array.prototype.forEach.call(root.querySelectorAll("*"), function (n) {
        if (n.children.length || n.closest("button,td,th,.vp")) return;
        if (/^\s*(0|50|100)\s*%\s*$/.test(n.textContent)) hideEl(n);
      });
    }
  }
  /* Der Graph ist ein <canvas>: die Hilfslinien (0 / 50 / 100 %) werden dort gemalt, nicht per CSS ausblendbar.
     Wir filtern sie beim Zeichnen heraus (sie sind die einzigen Striche mit Deckkraft .18). */
  (function () {
    var cv = document.getElementById("combo");
    if (cv && GRAPH.hideRefLines) {
      var cx = cv.getContext("2d");
      if (cx && !cx._vs) {
        var st = cx.stroke;
        cx.stroke = function () {
          if (/,\s*0?\.18\)\s*$/.test(String(this.strokeStyle))) return;
          return st.apply(this, arguments);
        };
        cx._vs = 1;
      }
    }
    /* "Baseline t0: …" und "all values count from here." in zwei Zeilen (ohne Leerzeile dazwischen) */
    var sub = document.getElementById("sub");
    if (sub && GRAPH.arrange) {
      var d = Object.getOwnPropertyDescriptor(Node.prototype, "textContent");
      Object.defineProperty(sub, "textContent", {
        configurable: true,
        get: function () {
          return d.get.call(this);
        },
        set: function (t) {
          d.set.call(this, String(t).replace(/\u2003+/g, "\n"));
        },
      });
      sub.textContent = d.get.call(sub);
    }
  })();

  /* Hover (Maus) bzw. Halten (Finger) auf einer Kurve des großen Graphen: [Kategorie] am Cursor.
     Beim Finger wird die Kurve zusätzlich hervorgehoben, die anderen werden blasser.
     Sobald der Finger abgesetzt wird, ist alles wieder weg.
     Der Graph ist ein <canvas> ohne Objekte: wir protokollieren beim Zeichnen die Strecken jeder Kurve und ordnen sie ihrer Kategorie zu. */
  (function () {
    var cv = document.getElementById("combo");
    if (!cv || !GRAPH.hoverLabel) return;
    var cx = cv.getContext("2d");
    if (!cx || cx._vh) return;
    cx._vh = 1;
    var rec = { lines: [], ids: [], cur: null };
    var hl = -1,
      touchOn = false; /* hl = hervorgehobene Kategorie (nur Finger), -1 = keine */
    var bp = cx.beginPath,
      mt = cx.moveTo,
      lt = cx.lineTo,
      st = cx.stroke,
      cr = cx.clearRect;
    var btns = function () {
      return document.querySelectorAll("#legend button");
    };
    var nameOf = function (b) {
      return b.textContent.replace(/\[[^\]]*\]/, "").trim();
    };

    cx.clearRect = function () {
      /* Anfang jedes Zeichnens: welche Kategorien werden diesmal gemalt? */
      var lp = cv._lp || {};
      rec.lines = [];
      rec.ids = [];
      rec.cur = null;
      Array.prototype.forEach.call(btns(), function (b, i) {
        if (b.classList.contains("off")) return;
        var pr = lp[i];
        if (pr === undefined) pr = cv._off ? 0 : 1;
        if (pr > 0) rec.ids.push(i);
      });
      return cr.apply(this, arguments);
    };
    cx.beginPath = function () {
      rec.cur = [];
      return bp.apply(this, arguments);
    };
    cx.moveTo = function (x, y) {
      if (rec.cur) rec.cur.push([x, y]);
      return mt.apply(this, arguments);
    };
    cx.lineTo = function (x, y) {
      if (rec.cur) rec.cur.push([x, y]);
      return lt.apply(this, arguments);
    };
    cx.stroke = function () {
      var grid = /,\s*0?\.18\)\s*$/.test(String(this.strokeStyle)),
        id;
      if (!grid && rec.cur) {
        id = rec.ids.shift();
        if (id !== undefined && rec.cur.length > 1)
          rec.lines.push({ id: id, pts: rec.cur });
      }
      if (!grid && hl >= 0 && id !== undefined) {
        var a0 = this.globalAlpha,
          w0 = this.lineWidth,
          res;
        this.globalAlpha = id === hl ? 1 : GRAPH.holdDim;
        if (id === hl) this.lineWidth = GRAPH.holdWidth;
        res = st.apply(this, arguments);
        this.globalAlpha = a0;
        this.lineWidth = w0;
        return res;
      }
      return st.apply(this, arguments);
    };

    var tip = document.createElement("div");
    tip.id = "vtip";
    document.body.appendChild(tip);
    var hide = function () {
      tip.style.display = "none";
    };
    var setHl = function (id) {
      if (hl === id) return;
      hl = id;
      if (cv._redraw) cv._redraw();
    };
    var dseg = function (px, py, a, b) {
      var dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = dx * dx + dy * dy,
        t = l ? ((px - a[0]) * dx + (py - a[1]) * dy) / l : 0;
      t = Math.max(0, Math.min(1, t));
      var qx = a[0] + t * dx - px,
        qy = a[1] + t * dy - py;
      return Math.sqrt(qx * qx + qy * qy);
    };
    function probe(e) {
      var touch = e.pointerType !== "mouse";
      var r = cv.getBoundingClientRect(),
        x = e.clientX - r.left,
        y = e.clientY - r.top,
        best = 1e9,
        bid = -1;
      rec.lines.forEach(function (L) {
        for (var i = 1; i < L.pts.length; i++) {
          var d = dseg(x, y, L.pts[i - 1], L.pts[i]);
          if (d < best) {
            best = d;
            bid = L.id;
          }
        }
      });
      var b = bid >= 0 ? btns()[bid] : null;
      if (!b || best > (touch ? GRAPH.touchDist : GRAPH.hoverDist)) {
        hide();
        if (touch) setHl(-1);
        return;
      }
      tip.textContent = "[" + nameOf(b) + "]";
      tip.style.display = "block";
      var w = tip.offsetWidth,
        left,
        top;
      if (touch) {
        /* über dem Finger, damit es nicht verdeckt wird */
        left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX - w / 2));
        top = e.clientY - 46;
        if (top < 8) top = e.clientY + 34;
        setHl(bid);
      } else {
        left = e.clientX + 12;
        if (left + w > innerWidth - 8) left = e.clientX - w - 12;
        top = e.clientY + 14;
      }
      tip.style.left = left + "px";
      tip.style.top = top + "px";
    }
    function end(e) {
      if (e.pointerType === "mouse") {
        hide();
        return;
      }
      touchOn = false;
      hide();
      setHl(-1);
    }

    /* horizontal darf der Finger über den Graphen gleiten, senkrecht scrollt weiter die Seite
       (dann kommt pointercancel und das Label verschwindet) */
    cv.style.touchAction = "pan-y";
    cv.addEventListener("contextmenu", function (e) {
      e.preventDefault();
    });
    cv.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse") return;
      touchOn = true;
      probe(e);
    });
    cv.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" && !touchOn) return;
      probe(e);
    });
    cv.addEventListener("pointerup", end);
    cv.addEventListener("pointercancel", end);
    cv.addEventListener("pointerleave", end);
    addEventListener("scroll", hide, { passive: true });
  })();

  var decT = 0;
  function decorateSoon() {
    if (!decT)
      decT = requestAnimationFrame(function () {
        decT = 0;
        decorate();
      });
  }
  decorate();
  if (GRAPH.allActive)
    Array.prototype.forEach.call(
      document.querySelectorAll("#legend button.off"),
      function (b) {
        b.click();
      },
    );
  /* Klick auf eine Kategorie: Scrollposition festhalten (Scroll-Snap springt sonst ins nächste Kapitel) */
  var lg = document.getElementById("legend");
  if (lg && GRAPH.keepScroll)
    lg.addEventListener(
      "click",
      function () {
        var y = window.scrollY,
          root = document.documentElement,
          t0 = performance.now();
        root.style.scrollSnapType = "none";
        (function hold(now) {
          if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
          if (now - t0 < 900) requestAnimationFrame(hold);
          else root.style.scrollSnapType = "";
        })(t0);
      },
      true,
    );
  if ("MutationObserver" in window)
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++)
        if (!v.contains(ms[i].target)) {
          decorateSoon();
          return;
        }
    }).observe(stage, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "aria-pressed", "aria-checked", "style"],
    });

  /* ---------- Subpages im Hintergrund fotografieren (unsichtbarer iframe, solange diese Seite sichtbar offen ist) ---------- */
  var BG = {
    on: true,
    pages: [
      "pristine",
      "settled",
      "patina",
      "worn",
      "weathered",
      "neglected",
      "defective",
    ],
    ext: ".html" /* "" falls deine URLs ohne .html laufen */,
    dir: "" /* Ordner der Subpages relativ zu stats.html, z. B. "sub/" (leer = gleicher Ordner; sonst wird automatisch gesucht) */,
    paths:
      {} /* einzelne Pfade fest eintragen, z. B. { defective: "pages/defective.html" } */,
    every: 120000 /* ms zwischen zwei Durchläufen (alle Seiten nacheinander, ca. 7 s pro Seite) */,
    timeout: 20000 /* ms, danach wird der iframe auf jeden Fall entfernt */,
  };
  var bgBusy = false,
    bgFound = {};
  /* Sucht die echte Adresse einer Subpage (mehrere übliche Orte), erkennt sie am Markup "sub-index" und merkt sie sich */
  function bgResolve(slug, cb) {
    if (bgFound[slug]) return cb(bgFound[slug] === -1 ? null : bgFound[slug]);
    var c = [];
    if (BG.paths[slug]) c.push(BG.paths[slug]);
    [BG.dir, "", "sub/", "pages/", "subpages/"].forEach(function (d) {
      [BG.ext, ".html", ""].forEach(function (e) {
        var p = d + slug + e;
        if (c.indexOf(p) < 0) c.push(p);
      });
    });
    c.push(slug + "/index.html");
    (function tryNext(i) {
      if (i >= c.length) {
        bgFound[slug] = -1;
        return cb(null);
      }
      var u = new URL(c[i], location.href).href;
      fetch(u, { cache: "no-store" })
        .then(function (r) {
          if (!r.ok) return tryNext(i + 1);
          return r.text().then(function (t) {
            if (/sub-index/.test(t)) {
              bgFound[slug] = u;
              console.info("[viewer] Subpage gefunden:", u);
              cb(u);
            } else tryNext(i + 1);
          });
        })
        .catch(function () {
          tryNext(i + 1);
        });
    })(0);
  }
  function bgOne(slug, done) {
    bgResolve(slug, function (url) {
      if (!url) {
        console.warn(
          "[viewer] Subpage nicht gefunden:",
          slug,
          "– Ordner in BG.dir oder Pfad in BG.paths eintragen",
        );
        done();
        return;
      }
      var f = document.createElement("iframe"),
        fin = false,
        tm;
      function end() {
        if (fin) return;
        fin = true;
        clearTimeout(tm);
        removeEventListener("message", onMsg);
        f.remove();
        syncUp(slug);
        refreshSrc();
        done();
      }
      function onMsg(e) {
        if (
          e.origin === location.origin &&
          e.data &&
          e.data.type === "wt_snap_done" &&
          e.data.page === slug
        )
          end();
      }
      addEventListener("message", onMsg);
      f.setAttribute("aria-hidden", "true");
      f.tabIndex = -1;
      f.style.cssText =
        "position:fixed;left:-99999px;top:0;width:" +
        innerWidth +
        "px;height:" +
        innerHeight +
        "px;border:0;opacity:0;pointer-events:none";
      f.onload = function () {
        /* Subpage ohne subsnap.js: sofort überspringen statt 20 s zu warten */
        try {
          if (!f.contentDocument.querySelector('script[src*="subsnap"]')) {
            console.warn("[viewer] subsnap.js fehlt in", url);
            end();
          }
        } catch (e) {}
      };
      f.src = url + "?snap=1";
      document.body.appendChild(f);
      tm = setTimeout(end, BG.timeout);
    });
  }
  function bgRun() {
    if (!BG.on || bgBusy || document.hidden) return;
    bgBusy = true;
    var q = BG.pages.slice();
    (function nextPage() {
      var s = q.shift();
      if (!s) {
        bgBusy = false;
        return;
      }
      bgOne(s, nextPage);
    })();
  }
  setTimeout(bgRun, 4000);
  setInterval(bgRun, BG.every);

  /* ---------- Start ---------- */
  var saved = getArr("stats");
  saved
    .slice()
    .reverse()
    .forEach(add); /* älteste zuerst, damit die neueste vorne liegt */
  pos = target = 0;
  var age = states.length ? Date.now() - states[0].ts : Infinity;
  if (age > C.SNAP_MS)
    setTimeout(function () {
      snap();
      pos = target = 0;
    }, 1500);
  /* burn.js erst fertig zeichnen lassen */ else
    next = Date.now() + (C.SNAP_MS - age);
  setInterval(snap, C.SNAP_MS);
  syncUp("stats");
  pull();
  setInterval(pull, SYNC.every);
  (function frame() {
    if (fling) {
      target = clampN(target + vel);
      vel *= NAV.flick;
      if (
        target <= 0 ||
        target >= states.length - 1 ||
        Math.abs(vel) < NAV.flickMin / 2
      ) {
        fling = false;
        vel = 0;
        target = Math.round(target);
      }
    }
    pos += (target - pos) * (mqSmall.matches ? NAV.mobFollow : NAV.follow);
    if (Math.abs(target - pos) < 0.0005) pos = target;
    layout();
    panel();
    document.getElementById("vcd").textContent =
      SRC === "stats"
        ? Math.max(0, Math.ceil((next - Date.now()) / 1000))
        : "–";
    requestAnimationFrame(frame);
  })();
})();
