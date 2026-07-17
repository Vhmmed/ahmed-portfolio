// ===== Config =====
var LAST_UPDATED = "Jul 2026";

// Fill the "Last updated" indicator in the navbar.
(function () {
  var el = document.querySelector('.update-date');
  if (el) el.textContent = LAST_UPDATED;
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


// ===== Nav scroll-spy (icon-based) =====
(function () {
  var nav = document.querySelector('.nav-icons');
  if (!nav) return;

  var icons = nav.querySelectorAll('.nav-icon');
  var sections = [];

  icons.forEach(function (icon) {
    var id = icon.getAttribute('href').replace('#', '');
    var target = id === '' ? document.querySelector('.hero') : document.getElementById(id);
    if (target) sections.push({ el: target, icon: icon });
  });

  if (!sections.length) return;

  var activeIcon = null;

  function setActive(icon) {
    if (activeIcon === icon) return;
    if (activeIcon) activeIcon.classList.remove('active');
    icon.classList.add('active');
    activeIcon = icon;
  }

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        var match = sections.find(function (s) { return s.el === entry.target; });
        if (match) setActive(match.icon);
      }
    });
  }, {
    rootMargin: '-40% 0px -40% 0px',
    threshold: 0
  });

  sections.forEach(function (s) { observer.observe(s.el); });
})();
