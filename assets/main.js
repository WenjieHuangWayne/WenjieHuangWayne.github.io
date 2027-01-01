/* Wenjie HUANG — site interactions
   1. Light/dark theme toggle (persisted)
   2. Publication filter + keyword search on the Research page
   3. Masthead photo: drop assets/img/profile.jpg in and it replaces the monogram
   Vanilla JS, no dependencies. */

(function () {
  "use strict";

  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  };

  /* ---------- Theme ---------- */
  var SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0-13V1m0 22v-3m9-8h3M0 12h3m15.36-6.36 2.12-2.12M3.52 20.48l2.12-2.12m12.72 0 2.12 2.12M3.52 3.52l2.12 2.12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    var btn = document.getElementById("theme-toggle");
    if (btn) {
      btn.innerHTML = t === "dark" ? SUN : MOON;
      btn.setAttribute("aria-label", t === "dark" ? "Switch to light mode" : "Switch to dark mode");
    }
  }

  var saved = store.get("wh-theme");
  var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(saved || (prefersDark ? "dark" : "light"));

  document.addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest("#theme-toggle") : null;
    if (!btn) return;
    var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
    store.set("wh-theme", next);
  });

  /* ---------- Masthead photo (optional) ---------- */
  (function () {
    var img = document.getElementById("avatar-img");
    var ph = document.getElementById("avatar-ph");
    if (!img || !ph) return;
    function show() {
      if (!img.naturalWidth) return;       // never loaded -> keep monogram
      img.hidden = false;
      ph.style.display = "none";
    }
    img.addEventListener("load", show);
    img.addEventListener("error", function () { img.hidden = true; });
    if (img.complete) show();
  })();

  /* ---------- Artwork images (optional, same trick as the photo) ---------- */
  (function () {
    Array.prototype.forEach.call(document.querySelectorAll("[data-art]"), function (img) {
      var ph = (img.closest ? img.closest(".art-frame") : img.parentNode).querySelector(".art-ph");
      function show() {
        if (!img.naturalWidth) return;
        img.hidden = false;
        if (ph) ph.style.display = "none";
      }
      img.addEventListener("load", show);
      img.addEventListener("error", function () { img.hidden = true; });
      if (img.complete) show();
    });
  })();


  /* ---------- Artwork gallery layout: every work fits one rectangle ---------- */
  (function () {
    var gallery = document.querySelector(".gallery");
    if (!gallery) return;
    var figs = Array.prototype.slice.call(gallery.querySelectorAll("figure.art"));
    if (figs.length < 2) return;
    var GAP = 12;          // horizontal gap between tiles in a row (keep in sync with CSS)
    var MIN_H = 120;       // never squeeze a row below this height
    var STACK_BELOW = 520; // below this container width: single column

    function ar(f) {
      if (f.__ar) return f.__ar;
      var img = f.querySelector("img");
      var v = (img && img.naturalWidth && img.naturalHeight)
        ? img.naturalWidth / img.naturalHeight
        : parseFloat(f.getAttribute("data-ar"));
      if (!(v > 0)) v = 4 / 3;
      return (f.__ar = v);
    }

    // Split the list into contiguous rows whose heights are as even as possible.
    function rowsFor(items, W) {
      var n = items.length, ars = items.map(ar), pre = [0], i, r, j, R;
      for (i = 0; i < n; i++) pre.push(pre[i] + ars[i]);
      function rowH(a, b) { return (W - GAP * (b - a - 1)) / (pre[b] - pre[a]); }
      var best = null;
      for (R = 1; R <= Math.min(3, n); R++) {
        var dp = [], prev = [];
        for (r = 0; r <= R; r++) { dp.push(new Array(n + 1)); prev.push(new Array(n + 1)); }
        dp[0][0] = 0;
        for (r = 1; r <= R; r++) {
          for (i = r; i <= n; i++) {
            for (j = r - 1; j < i; j++) {
              if (dp[r - 1][j] === undefined) continue;
              var h = rowH(j, i);
              if (h < MIN_H) continue;
              var c = dp[r - 1][j] + Math.log(h) * Math.log(h);
              if (dp[r][i] === undefined || c < dp[r][i]) { dp[r][i] = c; prev[r][i] = j; }
            }
          }
        }
        if (dp[R][n] === undefined) continue;
        var cuts = [n]; i = n;
        for (r = R; r > 0; r--) { i = prev[r][i]; cuts.unshift(i); }
        var hs = [];
        for (r = 0; r < R; r++) hs.push(rowH(cuts[r], cuts[r + 1]));
        var ratio = Math.max.apply(null, hs) / Math.min.apply(null, hs);
        if (!best || ratio < best.ratio - 0.001) best = { cuts: cuts, ratio: ratio };
      }
      return best;
    }

    function layout() {
      var W = gallery.clientWidth;
      if (!W) return;
      var stacked = W < STACK_BELOW;
      var plan = stacked ? rowsFor(figs, 900) : rowsFor(figs, W);
      if (!plan) { stacked = true; plan = rowsFor(figs, 900); }
      if (!plan) return;
      gallery.classList.toggle("is-stacked", stacked);
      var rows = document.createDocumentFragment();
      for (var r = 0; r < plan.cuts.length - 1; r++) {
        var row = document.createElement("div");
        row.className = "art-row";
        for (var k = plan.cuts[r]; k < plan.cuts[r + 1]; k++) {
          figs[k].style.flexGrow = String(ar(figs[k]));
          row.appendChild(figs[k]);
        }
        rows.appendChild(row);
      }
      gallery.textContent = "";
      gallery.appendChild(rows);
    }

    var lastW = 0, raf = 0;
    function schedule() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        var W = gallery.clientWidth;
        if (Math.abs(W - lastW) < 2) return;
        lastW = W;
        layout();
      });
    }
    layout();
    if (window.ResizeObserver) new ResizeObserver(schedule).observe(gallery);
    window.addEventListener("resize", schedule);
    // images may finish loading after the first pass: recompute with real ratios
    figs.forEach(function (f) {
      var img = f.querySelector("img");
      if (img) img.addEventListener("load", function () { f.__ar = 0; schedule(); });
    });
  })();
  /* ---------- Selected Works expandable summaries (Home) ---------- */
  (function () {
    var toggles = Array.prototype.slice.call(document.querySelectorAll(".pub-toggle"));
    if (!toggles.length) return;
    toggles.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var li = btn.closest ? btn.closest("li") : btn.parentNode;
        if (!li) return;
        var open = li.classList.toggle("open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        btn.setAttribute("aria-label", open ? "Hide summary" : "Show summary");
      });
    });
  })();

  /* ---------- Publication filter / search ---------- */
  var search = document.getElementById("pub-search");
  var chips = Array.prototype.slice.call(document.querySelectorAll(".chip[data-filter]"));
  var typeChips = Array.prototype.slice.call(document.querySelectorAll(".chip[data-typefilter]"));
  var items = Array.prototype.slice.call(document.querySelectorAll("ol.pubs > li"));
  if (!items.length) return;
  document.documentElement.classList.add("js");

  function norm(s) { return (s || "").toLowerCase(); }

  function activeValue(group, attr) {
    var pressed = group.filter(function (c) { return c.getAttribute("aria-pressed") === "true"; })[0];
    return pressed ? pressed.getAttribute(attr) : null;
  }

  function apply() {
    var q = norm(search ? search.value.trim() : "");
    var cat = activeValue(chips, "data-filter") || "all";
    var type = activeValue(typeChips, "data-typefilter") || "any";

    var visible = 0;
    items.forEach(function (li) {
      // data-cat may hold several space-separated themes, e.g. "risk seq"
      var cats = (li.getAttribute("data-cat") || "").split(/\s+/);
      var okCat = cat === "all" || cats.indexOf(cat) !== -1;
      var okType = type === "any" || li.getAttribute("data-type") === type;
      var okQ = !q || norm(li.textContent).indexOf(q) !== -1;
      var show = okCat && okType && okQ;
      li.style.display = show ? "" : "none";
      if (show) visible++;
    });

    // renumber visible entries (numbering restarts in each list)
    Array.prototype.forEach.call(document.querySelectorAll("ol.pubs"), function (list) {
      var n = 0;
      Array.prototype.forEach.call(list.children, function (li) {
        if (li.style.display === "none") return;
        n++;
        li.style.setProperty("--n", '"' + n + '"');
      });
    });

    // hide empty section headings
    document.querySelectorAll("[data-section]").forEach(function (sec) {
      var any = Array.prototype.slice.call(sec.querySelectorAll("ol.pubs > li"))
        .some(function (li) { return li.style.display !== "none"; });
      sec.style.display = any ? "" : "none";
    });

    var counter = document.getElementById("pub-count");
    if (counter) counter.textContent = visible + " shown";
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      chips.forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
      chip.setAttribute("aria-pressed", "true");
      apply();
    });
  });

  typeChips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      typeChips.forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
      chip.setAttribute("aria-pressed", "true");
      apply();
    });
  });

  if (search) {
    search.addEventListener("input", apply);
    // "/" focuses the search box
    document.addEventListener("keydown", function (e) {
      if (e.key === "/" && document.activeElement !== search) {
        e.preventDefault();
        search.focus();
      }
    });
  }

  apply();
})();

/* ---------- Footer: auto year + last updated ----------
   © year follows the visitor's clock; "Last updated" follows the
   page's Last-Modified header (i.e. the latest site deployment). */
(function () {
  var y = document.getElementById("foot-year");
  if (y) y.textContent = new Date().getFullYear();
  var u = document.getElementById("foot-updated");
  if (u) {
    var d = new Date(document.lastModified);
    var M = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    if (!isNaN(d.getTime()) && d.getFullYear() > 2000) {
      u.textContent = "Last updated " + M[d.getMonth()] + " " + d.getFullYear();
    }
  }
})();
