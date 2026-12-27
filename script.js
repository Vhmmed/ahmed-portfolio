(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };
  var calm = matchMedia('(prefers-reduced-motion: reduce)');

  // Theme: the system decides until the visitor presses the button.
  var toggle = $('theme-toggle');
  function isDark() {
    return root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  }
  function label() { toggle.setAttribute('aria-label', isDark() ? 'Switch to light theme' : 'Switch to dark theme'); }
  toggle.addEventListener('click', function () {
    var next = isDark() ? 'light' : 'dark';
    var apply = function () { root.dataset.theme = next; label(); };
    try { localStorage.setItem('ahmed-theme', next); } catch (e) {}
    if (document.startViewTransition && !calm.matches) document.startViewTransition(apply); else apply();
  });
  label();

  // Top bar and phone menu
  var menu = $('menu'), burger = $('burger');
  function setMenu(open) { menu.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); }
  burger.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
  menu.addEventListener('click', function () { setMenu(false); });
  addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); burger.focus(); }
  });

  // ---- Motion ----
  // Each scene gets its scroll progress as CSS variables; the CSS does the drawing.
  // Values ease towards the scroll position, so a mouse wheel moves as smoothly as a trackpad.
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var ease = function (v) { v = clamp(v); return v * v * (3 - 2 * v); };
  var stage = document.querySelector('.stage');
  var slides = stage ? [].slice.call(stage.querySelectorAll('.slide')) : [];
  var jumps = stage ? [].slice.call(stage.querySelectorAll('[data-jump]')) : [];
  var tall = matchMedia('(min-height:560px)');
  var words = [], beats = [].slice.call(document.querySelectorAll('.beat'));

  function jump(i) {
    var top = stage.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + (stage.offsetHeight - innerHeight) * ((i + 0.04) / slides.length), behavior: 'smooth' });
  }

  var draw = {
    hero: function (el, p) { set(el, '--p', p); },
    say: function (el, p) {
      words.forEach(function (w, i) { set(w, '--o', 0.16 + 0.84 * clamp(p * 1.25 * words.length - i + 1)); });
    },
    stage: function (el, p) {
      var t = p * slides.length, now = 0;
      slides.forEach(function (s, i) {
        var w = i ? ease((t - i + 0.32) / 0.32) : 1, l = clamp((t - i) / 0.68);
        if (w > 0.5) now = i;
        set(s, '--w', w);
        set(s, '--r', ease((l - 0.22) / 0.16) + ease((l - 0.6) / 0.16));
      });
      jumps.forEach(function (b, i) { if (i === now) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    },
    notch: function (el, p) { set(el, '--o', ease((p - 0.12) / 0.45)); set(el, '--t', ease((p - 0.6) / 0.2)); },
    fix: function (el, p) {
      set(el, '--b', ease((p - 0.18) / 0.13)); set(el, '--x', ease((p - 0.52) / 0.14));
      set(el, '--k', ease((p - 0.8) / 0.07)); set(el, '--c', ease((p - 0.34) / 0.08));
      beats.forEach(function (b, i) {
        var from = [-1, 0.21, 0.54, 0.77][i], to = [0.17, 0.5, 0.73, 2][i];
        var inn = ease((p - from) / 0.05), out = ease((p - to) / 0.04);
        set(b, '--o', inn * (1 - out)); b.style.setProperty('--y', ((1 - inn) * 26 - out * 26).toFixed(1) + 'px');
      });
    },
    'p-hero': function (el, p) { set(el, '--p', p); },
    connect: function (el, p) { set(el, '--p', ease(p * 1.1 - 0.1)); },
    cv: function (el, p) { set(el, '--p', ease(p)); },
    'p-video': function (el, p) { set(el, '--p', ease(p)); }
  };
  function set(el, name, v) {
    v = v.toFixed(4);
    if (el['_' + name] !== v) { el['_' + name] = v; el.style.setProperty(name, v); }
  }

  if (root.classList.contains('motion')) {
    var say = $('say');
    if (say) {
      say.innerHTML = say.textContent.trim().split(/\s+/).map(function (w) { return '<span>' + w + '</span>'; }).join(' ');
      words = [].slice.call(say.children);
    }
    var scenes = [].slice.call(document.querySelectorAll('[data-scene]')).map(function (el) {
      return { el: el, kind: el.classList[0] === 'wrap' ? el.classList[1] : el.classList[0], p: null, e: null };
    });
    var ticking = false;
    var frame = function () {
      var vh = innerHeight, moving = false;
      scenes.forEach(function (s) {
        var r = s.el.getBoundingClientRect();
        var pinned = s.kind === 'hero' || s.kind === 'say' || s.kind === 'stage' || s.kind === 'notch' || (s.kind === 'fix' && tall.matches);
        var to = pinned ? clamp(-r.top / Math.max(1, r.height - vh))
          : s.kind === 'p-hero' ? clamp(-r.top / r.height)
          : clamp((vh - r.top) / Math.min(vh * 0.85, r.height));
        var near = r.top < vh * 1.5 && r.bottom > -vh * 0.5;
        s.p = s.p === null || !near ? to : s.p + (to - s.p) * 0.16;
        if (Math.abs(to - s.p) < 0.0004) s.p = to; else moving = true;
        if (s.kind === 'stage') set(s.el, '--e', ease((vh - r.top) / vh));
        draw[s.kind](s.el, s.p);
      });
      ticking = moving;
      if (moving) requestAnimationFrame(frame);
    };
    var wake = function () { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', wake);
    addEventListener('pageshow', wake);
    wake();

    jumps.forEach(function (b, i) { b.addEventListener('click', function () { jump(i); }); });
    // Tabbing to a link in a covered slide brings that slide up.
    slides.forEach(function (s, i) {
      s.addEventListener('focusin', function (e) { if (tall.matches && e.target.matches(':focus-visible')) jump(i); });
    });

    var rise = new IntersectionObserver(function (entries) {
      entries.filter(function (e) { return e.isIntersecting; }).forEach(function (e, i) {
        e.target.style.setProperty('--d', Math.min(i, 5) * 0.08 + 's');
        e.target.classList.add('on');
        rise.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.rv').forEach(function (el) { rise.observe(el); });
  }

  // Highlight the section being read
  var here = [].slice.call(menu.querySelectorAll('a')).filter(function (a) { return a.pathname === location.pathname && document.querySelector(a.hash); });
  if (here.length) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var a = here.find(function (x) { return x.hash === '#' + e.target.id; });
        if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    here.forEach(function (a) { spy.observe(document.querySelector(a.hash)); });
  }

  // Silent clips play only while visible, and never with reduced motion.
  var clips = document.querySelectorAll('video[data-loop]');
  if (clips.length && 'IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting && !calm.matches && !v.dataset.held) {
          var p = v.play(); if (p) p.catch(function () {});
        } else if (!e.isIntersecting && !v.paused) { v.dataset.auto = '1'; v.pause(); }
      });
    }, { threshold: 0.35 });
    clips.forEach(function (v) {
      // A visitor who pauses a clip keeps it paused.
      v.addEventListener('pause', function () { if (v.dataset.auto) delete v.dataset.auto; else v.dataset.held = '1'; });
      v.addEventListener('play', function () { delete v.dataset.held; });
      seen.observe(v);
    });
  }

  // Contact form. With a key it sends through Web3Forms; without one it opens the
  // visitor's email app with the message filled in.
  var form = $('form');
  if (form) {
    var note = $('form-note'), send = form.querySelector('[type=submit]');
    var tell = function (text, kind) { note.textContent = text; note.className = 'form-note ' + (kind || ''); };
    var check = function (f) {
      var v = f.value.trim(), msg = '';
      if (!v) msg = f.name === 'message' ? 'Write a short message first.' : f.name === 'name' ? 'Add your name.' : 'Add your email so I can reply.';
      else if (f.type === 'email' && !f.checkValidity()) msg = 'This email looks incomplete.';
      $(f.getAttribute('aria-describedby')).textContent = msg;
      if (msg) f.setAttribute('aria-invalid', 'true'); else f.removeAttribute('aria-invalid');
      return !msg;
    };
    var fields = [].slice.call(form.querySelectorAll('.field input, .field textarea'));
    fields.forEach(function (f) { f.addEventListener('input', function () { if (f.hasAttribute('aria-invalid')) check(f); }); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = fields.filter(function (f) { return !check(f); });
      if (bad.length) { bad[0].focus(); return; }
      if (form.elements.botcheck.checked) return;
      var name = form.elements.name.value.trim(), email = form.elements.email.value.trim(), text = form.elements.message.value.trim();
      if (!form.dataset.key) {
        location.href = 'mailto:' + form.dataset.email + '?subject=' + encodeURIComponent('Message from ' + name) + '&body=' + encodeURIComponent(text + '\n\n' + name + '\n' + email);
        tell('If nothing opened, write to ' + form.dataset.email + '.');
        return;
      }
      send.disabled = true; tell('Sending…');
      fetch('https://api.web3forms.com/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ access_key: form.dataset.key, subject: 'Portfolio: message from ' + name, from_name: name, name: name, email: email, message: text })
      }).then(function (r) { return r.json(); }).then(function (r) {
        if (!r.success) throw new Error(r.message);
        form.reset(); tell('Sent. Thank you, ' + name + '. I will reply by email.', 'good');
      }).catch(function () {
        tell('It did not send. Your text is still here: try again, or write to ' + form.dataset.email + '.', 'bad');
      }).then(function () { send.disabled = false; });
    });
  }

  // Image viewer
  var viewer = $('viewer');
  if (viewer && viewer.showModal) {
    var img = viewer.querySelector('img'), cap = viewer.querySelector('figcaption');
    document.querySelectorAll('[data-view]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        img.src = a.href; img.alt = a.dataset.caption; cap.textContent = a.dataset.caption;
        viewer.showModal();
      });
    });
    viewer.addEventListener('click', function (e) { if (e.target !== img) viewer.close(); });
    viewer.addEventListener('close', function () { img.removeAttribute('src'); });
  }
})();
