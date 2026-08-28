// ===== Shared helpers =====
// damp(): easing for rAF loops. Used by the hero parallax/grid-glow and the
// custom cursor ring (one loop pattern, not duplicated). Damping per frame;
// snaps to the target once within 0.05px so loops can stop cleanly.
function damp(current, target, rate) {
  var next = current + (target - current) * (rate || 0.12);
  return Math.abs(target - next) < 0.05 ? target : next;
}

// runSteps(): the boot splash reveals its lines one at a time and the About
// terminal fades its output lines in one at a time — both are "advance through
// N steps on a fixed delay", so one tiny runner serves both instead of two
// near-identical tick loops. stepFn(i) runs for index i, then onDone fires
// after the last step's delay.
function runSteps(n, stepFn, delay, onDone) {
  var i = 0;
  function tick() {
    if (i >= n) {
      if (onDone) onDone();
      return;
    }
    stepFn(i);
    i += 1;
    window.setTimeout(tick, delay);
  }
  tick();
}


// ===== Terminal boot splash (homepage only, once per session) =====
// The overlay is removed instantly for reduced-motion / repeat visits by an
// inline script in partials/splash.html; this runs the typewriter sequence
// for everyone else. It never blocks loading — the page renders behind it.
// `window.__bootDone` + the `site:booted` event let hero load effects (the
// headline scramble) start only once the splash has cleared, so the splash
// never hides them. A failsafe timer guarantees the page can't get stuck.
(function () {
  var splash = document.getElementById('splash');
  if (!splash) {
    window.__bootDone = true;
    return;
  }
  try { sessionStorage.setItem('boot-shown', '1'); } catch (e) {}

  var lines = Array.prototype.slice.call(splash.querySelectorAll('.splash-line'));
  var REVEAL = 170; // ms between line reveals
  var HOLD = 320;   // pause after the last line before the fade

  function done() {
    window.__bootDone = true;
    try { window.dispatchEvent(new Event('site:booted')); } catch (e) {}
    if (splash.parentNode) {
      splash.classList.add('fade-out');
      window.setTimeout(function () {
        if (splash.parentNode) splash.parentNode.removeChild(splash);
      }, 320);
    }
  }

  // Tear the splash out synchronously (no fade) and finish the boot sequence.
  // Used when the page is frozen into the back/forward cache or restored from
  // it while the overlay is still mounted — the fullscreen .splash would
  // otherwise survive the freeze and cover the page on restore, which reads as
  // a blank/unstyled page after pressing the browser Back button.
  function finishImmediately() {
    if (window.__bootDone && !splash.parentNode) return;
    window.__bootDone = true;
    try { window.dispatchEvent(new Event('site:booted')); } catch (e) {}
    if (splash.parentNode) splash.parentNode.removeChild(splash);
  }

  // pagehide: drop the overlay before the page is cached so the frozen
  // snapshot is clean. pageshow: if a stale snapshot still carries the overlay
  // (older browsers / evictions), remove it on restore so the page is never
  // left covered. Both events are bfcache-safe (unlike unload/beforeunload).
  window.addEventListener('pagehide', function (event) {
    if (event.persisted) finishImmediately();
  });
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) finishImmediately();
  });

  // Failsafe — never leave the page covered, never stall hero effects.
  window.setTimeout(function () {
    if (window.__bootDone) return;
    try { lines.forEach(function (l) { l.classList.add('on'); }); } catch (e) {}
    done();
  }, 3000);

  runSteps(lines.length, function (i) {
    lines[i].classList.add('on');
  }, REVEAL, function () {
    window.setTimeout(done, HOLD);
  });
})();


// ===== Back/forward cache: refresh scroll-derived UI on restore =====
// The scroll progress bar, scroll-spy and to-top button all derive from the
// scroll position through window scroll listeners. A bfcache restore keeps
// those listeners mounted but does not re-fire them on its own, so nudge them
// once so the restored chrome matches the restored scroll offset.
window.addEventListener('pageshow', function (event) {
  if (event.persisted) window.dispatchEvent(new Event('scroll'));
});


// ===== Safari page-cache restore integrity (multi-signal self-heal) =====
// Safari's back/forward cache can restore a page whose stylesheet never
// re-applied, leaving it rendered with pure UA defaults (Times font, white
// background, underlined links). The first attempt only self-healed on
// pageshow(persisted=true) — real-device Safari testing showed that never fires
// on the broken restore, so the page stayed unstyled with no reload.
//
// This version listens to every plausible restore signal — pageshow (regardless
// of its persisted flag, since Safari's flag is unreliable here), a
// visibilitychange to 'visible', and window focus — and after whichever one
// fires, verifies the computed styles twice (next frame + ~300ms later, in case
// a restored stylesheet applies late) before reloading.
//
// The unstyled check is tripled so no single value miscomputed early can cause
// a false negative: a transparent body background, a font stack without
// sans-serif/Geist (Safari's unstyled default is Times), and the --bg custom
// property being undefined on :root — the most direct "did styles.css apply"
// signal, since the entire palette lives in CSS custom properties.
//
// The reload stays clean: the inline <head> snippet re-applies the stored theme
// before paint and sessionStorage['boot-shown'] keeps the splash off, so the
// reload never replays the boot sequence.
//
// TEMP DEBUG (remove after Safari confirmation): every signal + check result is
// console.log'd under the [SafariHeal] prefix, and the pre-reload diagnostic is
// written to sessionStorage so it can be read back on the reloaded page (Safari
// may clear the console across the reload).
(function () {
  var HEAL_TS_KEY = 'ahmed-heal-ts';
  var HEAL_DIAG_KEY = 'ahmed-heal-diag';
  var LOOP_GUARD = 5000; // ms — never reload-storm if the stylesheet is broken
  var healing = false;
  var pending = false;

  function log() {
    var args = ['[SafariHeal]'].concat(Array.prototype.slice.call(arguments));
    try { console.log.apply(console, args); } catch (e) {}
  }

  function healTs() {
    var ts = 0;
    try { ts = parseInt(sessionStorage.getItem(HEAL_TS_KEY), 10) || 0; } catch (e) {}
    if (!ts) { try { ts = parseInt(localStorage.getItem(HEAL_TS_KEY), 10) || 0; } catch (e2) {} }
    return ts;
  }
  function setHealTs(ts) {
    try { sessionStorage.setItem(HEAL_TS_KEY, String(ts)); } catch (e) {}
    try { localStorage.setItem(HEAL_TS_KEY, String(ts)); } catch (e) {}
  }

  function diagnose() {
    var cs = getComputedStyle(document.body);
    return {
      bg: cs.backgroundColor,
      font: cs.fontFamily,
      cssVarBg: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
      readyState: document.readyState,
      visibility: document.visibilityState
    };
  }

  function isUnstyled() {
    var d = diagnose();
    var unstyled =
      !d.bg || d.bg === 'transparent' || d.bg === 'rgba(0, 0, 0, 0)' ||
      !/sans-serif|Geist/i.test(d.font) ||
      d.cssVarBg === '';
    log('check', { bg: d.bg, font: d.font, cssVarBg: d.cssVarBg || '(empty)',
      readyState: d.readyState, visibility: d.visibilityState }, 'unstyled=' + unstyled);
    return unstyled;
  }

  function heal(source, d) {
    if (healing) return;
    healing = true;
    if (Date.now() - healTs() < LOOP_GUARD) {
      log('skip reload (' + source + ') — recent heal, guarding loop');
      return;
    }
    log('RELOAD (' + source + ') — page still unstyled after restore');
    try { sessionStorage.setItem(HEAL_DIAG_KEY, JSON.stringify(d)); } catch (e) {}
    setHealTs(Date.now());
    window.location.reload();
  }

  // After any signal: observe once on the next frame, then confirm ~300ms
  // later. Only reload if BOTH observations are unstyled, so a style that
  // re-applies late (or a check that simply ran too early) can't cause a
  // needless reload.
  function scheduleCheck(source) {
    log('signal', source);
    if (pending) return;
    pending = true;
    var failed = false;

    function first() {
      failed = isUnstyled();
      if (!failed) pending = false;
    }
    function confirm() {
      if (!failed) return;
      if (isUnstyled()) heal(source, diagnose());
      pending = false;
    }

    if (window.requestAnimationFrame) requestAnimationFrame(first);
    else setTimeout(first, 50);
    setTimeout(confirm, 300);
  }

  // If the previous page self-healed, dump its diagnostic now — a reload in
  // Safari can clear the console, and this preserves the evidence across it.
  var prevDiag = null;
  try { prevDiag = sessionStorage.getItem(HEAL_DIAG_KEY); } catch (e) {}
  if (prevDiag) {
    log('previous restore diagnostic:', prevDiag);
    try { sessionStorage.removeItem(HEAL_DIAG_KEY); } catch (e) {}
  }

  window.addEventListener('pageshow', function (event) {
    log('pageshow fired', 'persisted=' + event.persisted);
    scheduleCheck(event.persisted ? 'pageshow(persisted)' : 'pageshow');
  });

  document.addEventListener('visibilitychange', function () {
    log('visibilitychange fired', 'state=' + document.visibilityState);
    if (document.visibilityState === 'visible') scheduleCheck('visibilitychange');
  });

  window.addEventListener('focus', function () {
    log('focus fired');
    scheduleCheck('focus');
  });
})();


// ===== Theme toggle (dark/light) =====
// Default is dark. A small inline snippet in the <head> applies a stored
// theme before first paint; this script owns the button + persistence.
// The switch runs through document.startViewTransition(), which snapshots the
// page once in each theme and cross-fades on the compositor (styles/base.css
// sets the duration). That avoids repainting the whole page per frame — the
// measured bottleneck of the previous CSS-wide transition. Reduced-motion
// users and browsers without the API get an instant swap.
(function () {
  var root = document.documentElement;
  var btn = document.getElementById('theme-toggle');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var activeTransition = null;

  function setTheme(mode, persist) {
    root.dataset.theme = mode;
    syncButton();
    if (persist) {
      try { localStorage.setItem('ahmed-theme', mode); } catch (e) {}
    }
  }

  function syncButton() {
    if (!btn) return;
    var isLight = root.dataset.theme === 'light';
    btn.setAttribute('aria-pressed', String(isLight));
    btn.setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
  }

  // A bfcache restore keeps the DOM exactly as it was frozen, so JS-set state
  // can be stale; re-sync the toggle's ARIA from the actual data-theme.
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) syncButton();
  });

  if (btn) {
    syncButton();
    btn.addEventListener('click', function () {
      if (activeTransition) return; // already cross-fading
      var next = root.dataset.theme === 'light' ? 'dark' : 'light';
      if (reduceMotion || typeof document.startViewTransition !== 'function' ||
          document.visibilityState !== 'visible') {
        setTheme(next, true);
        return;
      }
      activeTransition = document.startViewTransition(function () {
        setTheme(next, true);
      });
      Promise.resolve(activeTransition.finished).then(function () {
        activeTransition = null;
      }, function () {
        activeTransition = null;
      });
    });
  }

  // Never let a view transition be frozen mid-flight into the back/forward
  // cache. Skipping it on pagehide keeps the cached snapshot free of
  // ::view-transition state instead of relying on the browser to clean up on
  // restore.
  window.addEventListener('pagehide', function () {
    if (activeTransition) {
      try { activeTransition.skipTransition(); } catch (e) {}
      activeTransition = null;
    }
  });
})();


// ===== Scroll progress bar (pill bottom edge) =====
(function () {
  var bar = document.querySelector('.scroll-progress');
  if (!bar) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    bar.style.display = 'none';
    return;
  }

  var ticking = false;
  function update() {
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    var p = max > 0 ? doc.scrollTop / max : 0;
    bar.style.setProperty('--p', p.toFixed(4));
    ticking = false;
  }
  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
})();


// ===== Mobile / overflow menu =====
(function () {
  var burger = document.getElementById('nav-burger');
  var menu = document.getElementById('nav-menu');
  if (!burger || !menu) return;

  function setOpen(open) {
    menu.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }

  burger.addEventListener('click', function () {
    setOpen(!menu.classList.contains('open'));
  });

  menu.addEventListener('click', function (event) {
    if (event.target.closest('a')) setOpen(false);
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') setOpen(false);
  });
})();


// ===== Scroll reveal =====
(function () {
  var reveals = document.querySelectorAll('.reveal');
  if (!reveals.length) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    reveals.forEach(function (el) { el.classList.add('visible'); });
    return;
  }

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  reveals.forEach(function (el) { observer.observe(el); });
})();


// ===== Nav scroll-spy (text links, desktop + menu) =====
// Top-line model: the current section is the last one whose top edge has
// crossed the nav-clearance line (the same 84px the CSS uses for anchor
// scroll-margin). The Hero has no text link — it's the logo — so while the
// page is above the first section nothing is highlighted at all; each link
// only lights up once its own section is actually reached. Both the desktop
// links and the overflow-menu links update together.
(function () {
  var ids = ['about', 'experience', 'skills', 'work', 'education', 'connect'];
  var linksBySection = {};

  document.querySelectorAll('.nav-link').forEach(function (link) {
    var id = link.getAttribute('href').replace('#', '');
    if (!id) return; // links without a section target are never part of the spy
    (linksBySection[id] = linksBySection[id] || []).push(link);
  });

  var sections = ids
    .map(function (id) {
      var el = document.getElementById(id);
      return el && linksBySection[id]
        ? { id: id, el: el, links: linksBySection[id] }
        : null;
    })
    .filter(Boolean);
  if (!sections.length) return;

  var NAV_LINE = 84; // matches section[id]{ scroll-margin-top:84px }
  var activeId = null;

  function setActive(id) {
    if (activeId === id) return;
    sections.forEach(function (s) {
      var on = s.id === id;
      s.links.forEach(function (link) {
        link.classList.toggle('active', on);
      });
    });
    activeId = id;
  }

  var ticking = false;
  function update() {
    ticking = false;
    var current = null;
    // Last-section fallback: Contact sits right above the footer, so on tall
    // viewports there is no scroll room left to push its top above the nav
    // line — its link would never activate and the section above it would
    // keep the highlight. Treat being within NAV_LINE of the document's
    // bottom as "the last section is current" so the bottom always resolves.
    var docH = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
    if (window.innerHeight + window.scrollY >= docH - NAV_LINE) {
      current = sections[sections.length - 1].id;
    } else {
      // Sub-pixel layouts (height:auto lazy images) can land a section's top a
      // fraction of a pixel above/below the line after scroll-margin alignment,
      // so "reached the line" allows a 1px epsilon rather than a strict <= 0.
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].el.getBoundingClientRect().top - NAV_LINE <= 1) {
          current = sections[i].id; // top has reached the line — it's current
        } else {
          break; // document order — first section still below the line
        }
      }
    }
    setActive(current); // null → still in the Hero → clear everything
  }
  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  window.addEventListener('load', onScroll); // re-eval after images settle
  update();
})();


// ===== Scroll-to-hero button =====
// Floating bottom-right control that appears once the hero has fully scrolled
// past and smooth-scrolls back to the top on click. Visibility is driven by the
// hero's own geometry (never a pixel threshold), so it can't desync from
// layout. Reduced-motion users still get the button — it's a control, not
// decoration — but an instant jump instead of a smooth scroll; the fade/scale
// reveal is disabled for them in CSS. The nav-brand logo keeps its own
// click-to-top behaviour; this is purely additive.
(function () {
  var btn = document.getElementById('to-top');
  var hero = document.querySelector('.hero');
  if (!btn || !hero) return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var shown = false;
  var ticking = false;

  function update() {
    ticking = false;
    var past = hero.getBoundingClientRect().bottom <= 0;
    if (past !== shown) {
      shown = past;
      btn.classList.toggle('is-visible', shown);
    }
  }
  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  }

  btn.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'instant' : 'smooth' });
  });

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
})();


// ===== Interactive bug demo (v1.2 ticket) =====
(function () {
  var ticket = document.getElementById('bug-demo');
  var toggle = document.getElementById('bug-toggle');
  if (!ticket || !toggle) return;

  toggle.addEventListener('click', function () {
    var isBugged = ticket.classList.toggle('bug-active');
    toggle.textContent = isBugged ? 'Restore the date' : 'Simulate the bug';
  });
})();


// ===== Hero effects: headline scramble + magnetic parallax =====
// Progressive enhancements only — without JS (or for reduced-motion users)
// the hero renders exactly as before. Both are scoped to the hero section.
(function () {
  var hero = document.querySelector('.hero');
  if (!hero) return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 1) Headline scramble (runs once, on load) ----------
  var headline = hero.querySelector('h1');
  // Delay until the boot splash clears (if there is one) so the scramble is
  // still visible when the overlay fades. Failsafe keeps it from stalling.
  function startScramble() {
    if (headline && !reduceMotion) initScramble(headline);
  }
  if (window.__bootDone) {
    startScramble();
  } else {
    window.addEventListener('site:booted', startScramble);
    window.setTimeout(startScramble, 4000);
  }

  function initScramble(h1) {
    var text = h1.textContent;
    if (!text) return;

    var chars = text.split('');
    var CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*';
    var n = chars.length;

    // Accessible name stays intact; the visual cells are hidden from AT.
    h1.setAttribute('aria-label', text);
    h1.textContent = '';

    var spans = [];
    for (var i = 0; i < n; i++) {
      var s = document.createElement('span');
      s.className = 'dec-char';
      s.textContent = chars[i] === ' ' ? '\u00A0' : chars[i];
      s.setAttribute('aria-hidden', 'true');
      h1.appendChild(s);
      spans.push(s);
    }

    // Freeze each cell to its natural glyph width. Swapping scramble
    // characters can then never change the headline's width — zero CLS,
    // no jitter. Re-run on resize since font-size is clamp()-based.
    function measure() {
      for (var j = 0; j < n; j++) spans[j].style.width = '';
      for (var k = 0; k < n; k++) spans[k].style.width = spans[k].offsetWidth + 'px';
    }

    var resizeRaf = null;
    window.addEventListener('resize', function () {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(function () {
        resizeRaf = null;
        measure();
      });
    }, { passive: true });

    function runScramble() {
      var DURATION = 1000; // full decode completes in ~1.1s (under 1.2s)
      var FLICKER = 120;   // per-char settle static after the sweep passes
      var start = null;

      function frame(now) {
        if (start === null) start = now;
        var t = now - start;
        var progress = Math.min(t / DURATION, 1);
        var eased = 1 - Math.pow(1 - progress, 3);

        for (var i = 0; i < n; i++) {
          if (chars[i] === ' ') continue;
          var resolveAt = (i / n) * DURATION; // stagger left -> right
          var done = t >= resolveAt + FLICKER;
          var ch = done ? chars[i] : CHARSET[(Math.random() * CHARSET.length) | 0];
          if (spans[i].textContent !== ch) spans[i].textContent = ch;
        }

        if (progress < 1) {
          requestAnimationFrame(frame);
        } else {
          for (var j = 0; j < n; j++) {
            spans[j].textContent = chars[j] === ' ' ? '\u00A0' : chars[j];
          }
        }
      }

      requestAnimationFrame(frame);
    }

    // Measure once Geist is ready (hard timeout so the effect never stalls).
    var timer = null;
    function go() {
      clearTimeout(timer);
      measure();
      setTimeout(runScramble, 180);
    }
    if (document.fonts && document.fonts.ready) {
      timer = setTimeout(go, 1500);
      document.fonts.ready.then(go).catch(go);
    } else {
      go();
    }
  }

  // ---------- 2) Magnetic blob parallax (fine pointers only) ----------
  // (The hero's cursor grid/glow now lives in the site-wide .bg-fx layer —
  // see its own IIFE below — this block only parallaxes the hero blobs.)
  // Gate on the standard hover/pointer query, but don't silently disable when
  // a browser/webview reports no fine pointer yet has no touch capability at
  // all (some environments report (hover:none) even with a mouse present).
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var touchable = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
  var canParallax = finePointer || !touchable;

  if (!canParallax || reduceMotion) return;

  // Each blob lives inside a .hero-blob-wrap so the parallax can use the plain
  // `transform` property (universally supported) without colliding with the
  // blob's own float keyframe animation (which animates `transform` inline and
  // would otherwise override any transform written directly on the blob).
  var layers = [
    { el: hero.querySelector('.hero-blob--1'), amp: 12 },
    { el: hero.querySelector('.hero-blob--2'), amp: 18 }
  ].filter(function (l) { return l.el && l.el.parentElement; })
   .map(function (l) { l.el = l.el.parentElement; return l; });

  if (!layers.length) return;

  layers.forEach(function (l) {
    l.current = { x: 0, y: 0 };
    l.target = { x: 0, y: 0 };
  });

  var running = false;

  // Same damping as the blob parallax (shared `damp`, 0.12/frame) so
  // everything eases together; settled targets snap cleanly and the loop stops.

  function loop() {
    var settled = true;

    layers.forEach(function (l) {
      l.current.x = damp(l.current.x, l.target.x);
      l.current.y = damp(l.current.y, l.target.y);
      if (l.current.x !== l.target.x || l.current.y !== l.target.y) settled = false;
      l.el.style.transform = 'translate(' + l.current.x.toFixed(2) + 'px,' + l.current.y.toFixed(2) + 'px)';
    });

    if (settled) { running = false; return; }
    requestAnimationFrame(loop);
  }

  function start() {
    if (!running) { running = true; requestAnimationFrame(loop); }
  }

  hero.addEventListener('mousemove', function (e) {
    var r = hero.getBoundingClientRect();
    var nx = (e.clientX - r.left) / r.width - 0.5;
    var ny = (e.clientY - r.top) / r.height - 0.5;
    layers.forEach(function (l) {
      l.target.x = -nx * l.amp; // opposite the cursor for a background-depth feel
      l.target.y = -ny * l.amp;
    });
    start();
  });

  // Reset the parallax when the cursor leaves the hero.
  hero.addEventListener('mouseleave', function () {
    layers.forEach(function (l) { l.target.x = 0; l.target.y = 0; });
    start();
  });
})();

// ===== Hero role typing effect =====
// Types "Software Engineer", pauses, erases, types "Flutter Engineer", then loops.
(function () {
  var el = document.querySelector('.hero-role-text');
  var cursor = document.querySelector('.hero-role-cursor');
  if (!el) return;

  var roles = ['Software Engineer', 'Flutter Engineer'];
  var TYPE_DELAY = 55;
  var ERASE_DELAY = 30;
  var PAUSE_AFTER = 1400;
  var PAUSE_BEFORE = 600;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) { el.textContent = roles[roles.length - 1]; return; }

  function type(text, i, cb) {
    if (i > text.length) { cb(); return; }
    el.textContent = text.slice(0, i);
    setTimeout(function () { type(text, i + 1, cb); }, TYPE_DELAY);
  }

  function erase(len, i, cb) {
    if (i < 0) { cb(); return; }
    el.textContent = el.textContent.slice(0, i);
    setTimeout(function () { erase(len, i - 1, cb); }, ERASE_DELAY);
  }

  (function loop(index) {
    var role = roles[index % roles.length];
    setTimeout(function () {
      type(role, 0, function () {
        setTimeout(function () {
          erase(role.length, role.length, function () {
            setTimeout(function () {
              loop(index + 1);
            }, PAUSE_BEFORE);
          });
        }, PAUSE_AFTER);
      });
    }, index === 0 ? 400 : 0);
  })(0);
})();

// ===== Site-wide fixed grid + cursor glow (replaces the hero-local grid) =====
// One shared layer (.bg-fx) behind the whole page: a faint dot grid that stays
// visible while scrolling, plus a lerped accent glow that follows the cursor
// through the same `damp` easing used everywhere. Only CSS custom properties
// change during movement (--gx/--gy), so it's GPU-cheap and the loop self-stops
// when the cursor settles. Intensity is full in the hero and ~45% elsewhere,
// toggled by .glow-subtle (added when the hero is NOT in view). Reduced-motion
// users get the static faint grid from CSS and no listener is ever attached.
(function () {
  var grid = document.querySelector('.bg-fx-grid');
  var glow = document.querySelector('.bg-fx-glow');
  var host = document.querySelector('.bg-fx');
  if (!host || !grid || !glow) return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) return; // CSS shows the faint static grid, glow hidden

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var touchable = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
  if (!(finePointer || !touchable)) return;

  var GLOW_FULL = 0.10;   // same steady-state alpha the hero used to have
  var GLOW_SUBTLE = 0.045; // ~45% of full — ambient elsewhere, not competing

  var fx = {
    current: { x: 0, y: 0, fade: 0 },
    target: { x: 0, y: 0, fade: 0 }
  };
  var running = false;

  function loop() {
    fx.current.x = damp(fx.current.x, fx.target.x);
    fx.current.y = damp(fx.current.y, fx.target.y);
    fx.current.fade = damp(fx.current.fade, fx.target.fade);
    host.style.setProperty('--gx', fx.current.x.toFixed(1) + 'px');
    host.style.setProperty('--gy', fx.current.y.toFixed(1) + 'px');
    var subtle = document.documentElement.classList.contains('glow-subtle');
    glow.style.opacity = (fx.current.fade * (subtle ? GLOW_SUBTLE : GLOW_FULL)).toFixed(4);

    var settled = fx.current.x === fx.target.x && fx.current.y === fx.target.y && fx.current.fade === fx.target.fade;
    if (settled) { running = false; return; }
    requestAnimationFrame(loop);
  }

  function start() {
    if (!running) { running = true; requestAnimationFrame(loop); }
  }

  // Cursor is tracked over the whole document — the glow follows everywhere.
  document.addEventListener('mousemove', function (e) {
    fx.target.x = e.clientX;
    fx.target.y = e.clientY;
    fx.target.fade = 1;
    start();
  });

  document.documentElement.addEventListener('mouseleave', function () {
    fx.target.fade = 0; // position stays; the glow fades out smoothly
    start();
  });

  // Full strength while the hero is on screen, subtle everywhere else. On
  // project pages there is no .hero, so the layer stays subtle permanently.
  var heroEl = document.querySelector('.hero');
  if (heroEl && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        document.documentElement.classList.toggle('glow-subtle', !entry.isIntersecting);
      });
    }, { threshold: 0 }).observe(heroEl);
  } else {
    document.documentElement.classList.add('glow-subtle');
  }
})();

// ===== Certification year filters =====
// Pill buttons filter the cert cards by data-year. Default state is "all" with
// every card visible, so with JS disabled the grid renders complete. Toggling
// is a plain display swap (no transition) — safe under reduced-motion too.
(function () {
  var filters = document.querySelectorAll('.cert-filter');
  if (!filters.length) return;
  var cards = Array.prototype.slice.call(document.querySelectorAll('.cert-card'));
  if (!cards.length) return;

  function apply(filter) {
    var showAll = filter === 'all';
    cards.forEach(function (card) {
      var show = showAll || card.getAttribute('data-year') === filter;
      card.classList.toggle('is-hidden', !show);
      if (show) card.classList.add('visible');
    });
    filters.forEach(function (btn) {
      var active = btn.getAttribute('data-filter') === filter;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  filters.forEach(function (btn) {
    btn.addEventListener('click', function () {
      apply(btn.getAttribute('data-filter'));
    });
  });
})();

// ===== Certificate lightbox =====
// Clicking any cert card opens its image full-size in a modal; closes via the
// X button, clicking the backdrop, or Escape. Progressive enhancement — the
// cards stay plain list items with no JS. Focus moves to the close button on
// open and returns to the card on close; Tab is trapped while open.
(function () {
  var lightbox = document.getElementById('cert-lightbox');
  if (!lightbox) return;
  var img = lightbox.querySelector('.cert-lightbox-img');
  var caption = lightbox.querySelector('.cert-lightbox-caption');
  var closeBtn = lightbox.querySelector('.cert-lightbox-close');
  var lastFocused = null;

  function open(src, alt, title) {
    lastFocused = document.activeElement;
    img.setAttribute('src', src);
    img.setAttribute('alt', alt || '');
    caption.textContent = title || '';
    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lightbox-open');
    if (closeBtn) closeBtn.focus();
  }

  function close() {
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lightbox-open');
    if (lastFocused && lastFocused.focus) lastFocused.focus();
    lastFocused = null;
  }

  lightbox.addEventListener('click', function (event) {
    if (event.target.closest('[data-lightbox-close]')) close();
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && lightbox.classList.contains('is-open')) close();
    if (event.key === 'Tab' && lightbox.classList.contains('is-open')) {
      event.preventDefault();
      if (closeBtn) closeBtn.focus();
    }
  });

  document.querySelectorAll('.cert-card').forEach(function (card) {
    var thumb = card.querySelector('.cert-card-thumb img');
    if (!thumb) return;
    var title = card.querySelector('.cert-card-title');
    var label = title ? title.textContent : 'Certificate';

    function openFromCard() {
      open(thumb.getAttribute('data-full') || thumb.getAttribute('src'), thumb.getAttribute('alt'), label);
    }

    card.addEventListener('click', function (event) {
      if (event.target.closest('a, button')) return;
      openFromCard();
    });
    card.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (event.target !== card) return;
      event.preventDefault();
      openFromCard();
    });
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', 'View ' + label + ' certificate');
  });
})();

// ===== About stat counters: count up once on scroll-in =====
// Numbers live in data-count (numeric part) with a separate static suffix
// span, so only the digits animate. Ease-out cubic over ~1.4s; reduced-motion
// users get the final numbers written immediately and no animation at all.
(function () {
  var nums = document.querySelectorAll('.about-stat-num[data-count]');
  if (!nums.length) return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DURATION = 1400; // ms — task: 1.2–1.8s ease-out

  function animate(el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    if (isNaN(target)) return;
    var start = null;
    function frame(now) {
      if (start === null) start = now;
      var t = Math.min((now - start) / DURATION, 1);
      var eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
      el.textContent = String(Math.round(target * eased));
      if (t < 1) requestAnimationFrame(frame);
      else el.textContent = String(target);
    }
    requestAnimationFrame(frame);
  }

  // Final values immediately, no counting — and no observers to set up.
  if (reduceMotion) {
    nums.forEach(function (el) {
      var target = parseInt(el.getAttribute('data-count'), 10);
      el.textContent = isNaN(target) ? '0' : String(target);
    });
    return;
  }

  // No IO support → just animate everything now (still eases, never runs twice).
  if (!('IntersectionObserver' in window)) { nums.forEach(animate); return; }

  var done = [];
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      var el = entry.target;
      if (done.indexOf(el) !== -1) return;
      done.push(el);
      observer.unobserve(el);
      animate(el);
    });
  }, { threshold: 0.3 });
  nums.forEach(function (el) { observer.observe(el); });
})();

// ===== About terminal: types the simulated session once on scroll-in =====
// Each .term-step is a command line + its output. Commands are typed character
// by character (text lives in data-text so the markup stays clean); the output
// then fades in line by line using the same .on transition as the boot splash.
// One blinking cursor rides the active command line; when the session finishes
// the terminal gets .done and the cursor disappears. Reduced-motion / no IO →
// full content instantly, no animation, no cursor.
(function () {
  var term = document.querySelector('.about-terminal');
  if (!term) return;

  var steps = Array.prototype.slice.call(term.querySelectorAll('.term-step'));
  if (!steps.length) return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TYPE_DELAY = 45;   // ms per character while typing a command
  var LINE_DELAY = 130;  // ms between output lines appearing
  var PAUSE = 280;       // beat between commands

  function fill(line, text) {
    var cmd = line.querySelector('.term-cmd');
    if (cmd) cmd.textContent = text;
  }

  function typeCommand(line, done) {
    var text = line.getAttribute('data-text') || '';
    var cmd = line.querySelector('.term-cmd');
    var i = 0;
    function tick() {
      if (i >= text.length) { done(); return; }
      if (cmd) cmd.textContent = text.slice(0, i + 1);
      i += 1;
      window.setTimeout(tick, TYPE_DELAY);
    }
    tick();
  }

  function revealOutput(step, done) {
    var lines = Array.prototype.slice.call(step.querySelectorAll('.term-out-line'));
    runSteps(lines.length, function (i) {
      lines[i].classList.add('on');
    }, LINE_DELAY, done);
  }

  function setCursors(step, visible) {
    steps.forEach(function (s) {
      var c = s.querySelector('.term-cursor');
      if (c) c.style.visibility = s === step && visible ? 'visible' : 'hidden';
    });
  }

  // Reduced motion: fill every command and output instantly, no animation.
  if (reduceMotion) {
    term.classList.add('done');
    steps.forEach(function (s) {
      fill(s.querySelector('.term-line'), s.querySelector('.term-line').getAttribute('data-text') || '');
    });
    term.querySelectorAll('.term-out-line').forEach(function (l) { l.classList.add('on'); });
    return;
  }

  function play(index) {
    if (index >= steps.length) {
      term.classList.add('done');
      return;
    }
    var step = steps[index];
    setCursors(step, true);
    typeCommand(step.querySelector('.term-line'), function () {
      revealOutput(step, function () {
        window.setTimeout(function () { play(index + 1); }, PAUSE);
      });
    });
  }

  if (!('IntersectionObserver' in window)) {
    play(0);
    return;
  }

  var started = false;
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting || started) return;
      started = true;
      observer.unobserve(term);
      play(0);
    });
  }, { threshold: 0.3 });
  observer.observe(term);
})();

// ===== Scroll-driven timeline: fill + per-point reveal (Experience + Process) =====
// Shared by the Experience and "How I Actually Work" timelines — both call the
// same initScrollTimeline() below; the only difference between the sections is
// markup/CSS, not behaviour. Data-driven, so it works for any number of
// .timeline-item entries; a container only needs .timeline, a two-layer line
// (.timeline-track + .timeline-track-fill) and one .timeline-node per item.
//
// Progressive enhancement. Without JS (or with prefers-reduced-motion) the
// timeline renders in its final, fully-visible static state — continuous accent
// line, every node and card shown. With JS we track how far the section has
// scrolled through the viewport, scale the accent fill to match, and reveal
// each item (dot pop + card) exactly when the fill reaches that item's node.
//
// IntersectionObserver + a rAF-throttled scroll listener is used instead of
// CSS animation-timeline: view() because the latter is Chromium/Safari-only and
// can't cleanly drive the data-driven per-node reveal-once logic below.
function initScrollTimeline(timeline) {
  if (!timeline) return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) return; // static final state is already the default CSS

  var track = timeline.querySelector('.timeline-track');
  var fill = timeline.querySelector('.timeline-track-fill');
  var items = Array.prototype.slice.call(timeline.querySelectorAll('.timeline-item'));
  if (!track || !fill || !items.length) return;

  var CARD_DELAY = 100; // ms after dot pop before card content (task: 80-120ms)
  timeline.classList.add('tl-js');

  // Data-driven: each node's position is measured as a fraction of the track
  // (0 = first node, 1 = last). Node tops only move on layout, not on scroll,
  // so this is re-measured on resize only.
  var fractions = [];
  function measure() {
    var trackRect = track.getBoundingClientRect();
    var h = trackRect.height || 1;
    fractions = items.map(function (item) {
      var node = item.querySelector('.timeline-node');
      var top = node ? node.getBoundingClientRect().top : trackRect.top;
      return Math.min(1, Math.max(0, (top - trackRect.top) / h));
    });
    items.forEach(function (item) {
      item.style.setProperty('--d', CARD_DELAY + 'ms');
    });
  }

  // Progress 0 when the section top crosses 75% of the viewport, 1 when the
  // section bottom crosses 35% — the line finishes just before the last card
  // leaves view, so every reveal lands while its card is comfortably visible.
  function progressOf() {
    var r = timeline.getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var start = vh * 0.75;
    var end = vh * 0.35;
    var span = r.height + start - end;
    if (span <= 0) return 1;
    return Math.min(1, Math.max(0, (start - r.top) / span));
  }

  var revealed = [];
  function update() {
    var p = progressOf();
    fill.style.transform = 'scaleY(' + p.toFixed(4) + ')';
    for (var i = 0; i < items.length; i++) {
      if (revealed[i]) continue;
      // Reveal when the line has reached the node (p >= fraction) AND has
      // actually started drawing (p > 0 — matters only for the origin node,
      // which sits at fraction 0 and would otherwise pop on page load while
      // the section is still off-screen).
      if (p >= fractions[i] && (fractions[i] > 0 || p > 0)) {
        revealed[i] = true;
        items[i].classList.add('timeline-item--in');
      }
    }
  }

  function onResize() { measure(); onScroll(); }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      update();
    });
  }

  var seen = false;
  function attach() {
    if (seen) return;
    seen = true;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    update();
  }
  function detach() {
    seen = false;
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
  }

  measure();

  // Write the initial fill immediately: the CSS default (scaleY 1) is only the
  // no-JS/reduced-motion static state. With JS active the line must start at
  // the current scroll progress (0 when the section is still below viewport),
  // not flash full-height until IntersectionObserver first fires.
  update();

  // Only listen to scroll while the section is near the viewport; a 25%
  // rootMargin keeps reveals primed just before the section arrives.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) attach(); else detach();
      });
    }, { rootMargin: '25% 0px 25% 0px' }).observe(timeline);
  } else {
    attach();
  }
}

(function () {
  initScrollTimeline(document.querySelector('.timeline--experience'));
  initScrollTimeline(document.querySelector('.timeline--process'));
})();

// ===== Skills marquee: hover slowdown =====
// The scrolling itself is a pure CSS @keyframes animation (components.css);
// this block only changes the SPEED while hovering so the pills can be read
// comfortably. It ramps the CSS animation's playbackRate via the Web Animations
// API (smooth deceleration, no position jump), falling back to a CSS duration
// swap (.marquee--slow) where Element.getAnimations() is unavailable. Touch
// devices can't hover, so they just run at the default calm speed. Reduced-
// motion users get the static reflow from CSS — nothing to slow down here.
(function () {
  var marquee = document.querySelector('.skills-marquee');
  if (!marquee) return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) return;

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var touchable = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
  if (!(finePointer || !touchable)) return;

  var tracks = Array.prototype.slice.call(marquee.querySelectorAll('.marquee-track'));
  if (!tracks.length) return;

  var SLOW_RATE = 0.14; // ~7x slower while hovering
  var canWAAPI = tracks.every(function (t) {
    return typeof t.getAnimations === 'function';
  });
  var raf = 0;

  function ramp(targetRate) {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }

    if (!canWAAPI) {
      marquee.classList.toggle('marquee--slow', targetRate < 1);
      return;
    }

    var anims = [];
    tracks.forEach(function (t) {
      t.getAnimations().forEach(function (a) {
        if (a.playState !== 'idle') anims.push(a);
      });
    });
    if (!anims.length) return;

    (function step() {
      var done = true;
      anims.forEach(function (a) {
        var next = a.playbackRate + (targetRate - a.playbackRate) * 0.12;
        if (Math.abs(targetRate - next) < 0.004) {
          if (a.playbackRate !== targetRate) a.playbackRate = targetRate;
        } else {
          a.playbackRate = next;
          done = false;
        }
      });
      if (done) { raf = 0; return; }
      raf = requestAnimationFrame(step);
    })();
  }

  marquee.addEventListener('mouseenter', function () { ramp(SLOW_RATE); });
  marquee.addEventListener('mouseleave', function () { ramp(1); });
})();

// ===== Custom cursor: dot + ring (fine pointers only) =====
// Replaces the native pointer with two fixed elements: an instant accent dot
// (positioned purely via CSS custom props written on mousemove, no rAF) and a
// lerped ring that chases it through the shared `damp` easing — the "lag" is a
// deliberate ease, and the loop self-stops once the ring catches up. The ring
// swells on anything matching HOVERABLE (links, buttons, cards).
//
// Touch devices and reduced-motion users never get the class/overlay — the
// native cursor stays untouched. Text fields hand back to the native I-beam:
// the custom cursor hides itself over them so typing/caret behavior is intact.
(function () {
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) return; // native cursor untouched

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var touchable = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
  if (!(finePointer || !touchable)) return;

  var HOVERABLE = 'a, button, [role="button"], .project, .project-link, .skill-chip, .tag, ' +
    '.contact-card, .hobby, .social-icon, .bug-toggle, .timeline-card, .commit, ' +
    '.nav-brand, .ticket-mini .btn';

  var host = document.createElement('div');
  host.className = 'cursor-host';
  host.setAttribute('aria-hidden', 'true');
  host.innerHTML = '<span class="cursor-dot"></span>' +
    '<span class="cursor-ring"><span class="cursor-ring__core"></span></span>';
  document.documentElement.classList.add('has-cursor');
  document.body.appendChild(host);

  var state = {
    current: { x: 0, y: 0 },
    target: { x: 0, y: 0 }
  };
  var running = false;
  var shown = false;

  function show() {
    if (shown) return;
    shown = true;
    host.classList.add('cursor-visible');
  }

  function hide() {
    if (!shown) return;
    shown = false;
    host.classList.remove('cursor-visible', 'cursor-hover', 'cursor-text');
  }

  function start() {
    if (running) return;
    running = true;
    requestAnimationFrame(loop);
  }

  function loop() {
    state.current.x = damp(state.current.x, state.target.x);
    state.current.y = damp(state.current.y, state.target.y);
    host.style.setProperty('--ring-x', state.current.x.toFixed(2) + 'px');
    host.style.setProperty('--ring-y', state.current.y.toFixed(2) + 'px');
    var settled = state.current.x === state.target.x && state.current.y === state.target.y;
    if (settled) { running = false; return; }
    requestAnimationFrame(loop);
  }

  // The dot is driven only by these vars (updated on mousemove, no animation
  // frame), so it follows the pointer instantly; the ring eases in behind it.
  document.addEventListener('mousemove', function (e) {
    state.target.x = e.clientX;
    state.target.y = e.clientY;
    host.style.setProperty('--cursor-x', e.clientX + 'px');
    host.style.setProperty('--cursor-y', e.clientY + 'px');
    show();
    start();
  });

  document.documentElement.addEventListener('mouseleave', hide);

  // Hover swell + text-field hand-off via event delegation; `closest` keeps it
  // fast over the whole page and pointer-events:none means the host can never
  // block a click.
  document.addEventListener('mouseover', function (e) {
    var el = e.target;
    if (!el || typeof el.closest !== 'function') return;
    if (el.closest('input, textarea, select, [contenteditable="true"]')) {
      host.classList.add('cursor-text');
      host.classList.remove('cursor-hover');
      return;
    }
    host.classList.remove('cursor-text');
    if (el.closest(HOVERABLE)) host.classList.add('cursor-hover');
  });

  document.addEventListener('mouseout', function (e) {
    var el = e.target;
    if (!el || typeof el.closest !== 'function') return;
    if (el.closest(HOVERABLE) &&
        (!e.relatedTarget || typeof e.relatedTarget.closest !== 'function' ||
         !e.relatedTarget.closest(HOVERABLE))) {
      host.classList.remove('cursor-hover');
    }
  });
})();
