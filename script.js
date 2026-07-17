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


// ===== Contact form — real-time validation + demo submit =====
(function () {
  var form = document.getElementById('contact-form');
  var status = document.getElementById('form-status');
  var submitBtn = document.getElementById('submit-btn');
  if (!form || !status || !submitBtn) return;

  var nameInput = document.getElementById('name');
  var emailInput = document.getElementById('email');
  var messageInput = document.getElementById('message');

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setIconState(wrap, state) {
    wrap.classList.remove('valid', 'invalid');
    var icon = wrap.querySelector('.input-icon');
    if (state === 'valid') {
      wrap.classList.add('valid');
      icon.innerHTML = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="8"/><path d="m6.5 10 2.5 2.5 5-5"/></svg>';
    } else if (state === 'invalid') {
      wrap.classList.add('invalid');
      icon.innerHTML = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="8"/><path d="M10 6v5M10 13.5v.5"/></svg>';
    } else {
      icon.innerHTML = '';
    }
  }

  function validate() {
    var nameOk = nameInput.value.trim().length > 0;
    var emailOk = EMAIL_RE.test(emailInput.value.trim());
    var msgOk = messageInput.value.trim().length > 0;

    setIconState(nameInput.closest('.input-wrap'), nameInput.value.length === 0 ? '' : (nameOk ? 'valid' : 'invalid'));
    setIconState(emailInput.closest('.input-wrap'), emailInput.value.length === 0 ? '' : (emailOk ? 'valid' : 'invalid'));
    setIconState(messageInput.closest('.input-wrap'), messageInput.value.length === 0 ? '' : (msgOk ? 'valid' : 'invalid'));

    submitBtn.disabled = !(nameOk && emailOk && msgOk);
  }

  nameInput.addEventListener('input', validate);
  emailInput.addEventListener('input', validate);
  messageInput.addEventListener('input', validate);

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.textContent = 'Message sent — I\'ll get back to you soon.';
    status.className = 'form-status success';
    form.reset();
    submitBtn.disabled = true;
    setIconState(nameInput.closest('.input-wrap'), '');
    setIconState(emailInput.closest('.input-wrap'), '');
    setIconState(messageInput.closest('.input-wrap'), '');
  });
})();
