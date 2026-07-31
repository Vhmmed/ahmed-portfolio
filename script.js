// ===== Config =====
var LAST_UPDATED = "Jul 2026";

// Fill the "Last updated" indicator in the navbar.
(function () {
  var el = document.querySelector('.update-date');
  if (el) el.textContent = LAST_UPDATED;
})();


// ===== Theme toggle (dark/light) =====
// Default is dark. A small inline snippet in the <head> applies a stored
// theme before first paint; this script owns the button + persistence.
(function () {
  var root = document.documentElement;
  var btn = document.getElementById('theme-toggle');

  function setTheme(mode, persist) {
    root.dataset.theme = mode;
    var isLight = mode === 'light';
    if (btn) {
      btn.setAttribute('aria-pressed', String(isLight));
      btn.setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
    }
    if (persist) {
      try { localStorage.setItem('ahmed-theme', mode); } catch (e) {}
    }
  }

  if (btn) {
    var isLight = root.dataset.theme === 'light';
    btn.setAttribute('aria-pressed', String(isLight));
    btn.setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
    btn.addEventListener('click', function () {
      setTheme(root.dataset.theme === 'light' ? 'dark' : 'light', true);
    });
  }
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


// ===== Project cards → detail pages (progressive enhancement) =====
// Cards stay inert when JS is off; links inside (GitHub) keep working.
(function () {
  var cards = document.querySelectorAll('.project[data-slug]');
  if (!cards.length) return;

  function openCard(card) {
    window.location.href = 'projects/' + card.getAttribute('data-slug') + '.html';
  }

  cards.forEach(function (card) {
    card.addEventListener('click', function (event) {
      if (event.target.closest('a, button, [data-no-nav]')) return;
      openCard(card);
    });

    card.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (event.target !== card) return;
      event.preventDefault();
      openCard(card);
    });

    card.setAttribute('tabindex', '0');
    card.setAttribute('role', 'link');
    card.setAttribute('aria-label', 'Open ' + card.querySelector('h3').textContent + ' project details');
  });
})();


// ===== Nav scroll-spy (text links, desktop + menu) =====
(function () {
  var links = document.querySelectorAll('.nav-link');
  if (!links.length) return;

  var sections = [];

  links.forEach(function (link) {
    var id = link.getAttribute('href').replace('#', '');
    var target = id === '' ? document.querySelector('.hero') : document.getElementById(id);
    if (target) sections.push({ el: target, link: link });
  });

  if (!sections.length) return;

  var activeLink = null;

  function setActive(link) {
    if (activeLink === link) return;
    if (activeLink) activeLink.classList.remove('active');
    link.classList.add('active');
    activeLink = link;
  }

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        var match = sections.find(function (s) { return s.el === entry.target; });
        if (match) setActive(match.link);
      }
    });
  }, {
    rootMargin: '-40% 0px -40% 0px',
    threshold: 0
  });

  sections.forEach(function (s) { observer.observe(s.el); });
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
