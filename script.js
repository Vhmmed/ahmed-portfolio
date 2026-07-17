// ===== Config =====
// Update this date each time you push a site change.
var LAST_UPDATED = "Jul 2026";

// Fill the "Last updated" indicator in the navbar.
(function () {
  var el = document.querySelector('.update-date');
  if (el) el.textContent = LAST_UPDATED;
})();


// ===== Scroll reveal =====
// Sections with class="reveal" fade + slide up on first viewport entry.
// Respects prefers-reduced-motion (CSS handles disabling the transition).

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
// Toggles the date/time visibility to recreate the real bug.

(function () {
  var ticket = document.getElementById('bug-demo');
  var toggle = document.getElementById('bug-toggle');
  if (!ticket || !toggle) return;

  toggle.addEventListener('click', function () {
    var isBugged = ticket.classList.toggle('bug-active');
    toggle.textContent = isBugged ? 'Restore the date' : 'Simulate the bug';
  });
})();


// ===== Contact form (Formspree) =====
// Handles submission via fetch and shows success/error feedback.

(function () {
  var form = document.getElementById('contact-form');
  var status = document.getElementById('form-status');
  if (!form || !status) return;

  form.addEventListener('submit', function (e) {
    e.preventDefault();

    var data = new FormData(form);

    fetch(form.action, {
      method: 'POST',
      body: data,
      headers: { Accept: 'application/json' }
    })
      .then(function (res) {
        if (res.ok) {
          status.textContent = 'Message sent — I\'ll get back to you soon.';
          status.className = 'form-status success';
          form.reset();
        } else {
          return res.json().then(function (body) {
            throw new Error(body.error || 'Something went wrong.');
          });
        }
      })
      .catch(function (err) {
        status.textContent = err.message || 'Failed to send. Try emailing me directly.';
        status.className = 'form-status error';
      });
  });
})();


// ===== Nav scroll-spy =====
// Highlights the active section's icon in the fixed navbar.
// Uses IntersectionObserver with rootMargin spanning from -40% top to
// -40% bottom, so a section is "active" when it crosses the central
// 20% band of the viewport. Falls back to hero when at page top.

(function () {
  var nav = document.querySelector('.nav-icons');
  if (!nav) return;

  var icons = nav.querySelectorAll('.nav-icon');
  var sections = [];

  icons.forEach(function (icon) {
    var id = icon.getAttribute('href').replace('#', '');
    var target = id === '' || id === 'hero' ? document.querySelector('.hero') : document.getElementById(id);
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

  // Default: highlight home when at top
  setActive(sections[0].icon);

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
