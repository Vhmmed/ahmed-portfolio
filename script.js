// ===== Scroll reveal =====
// Sections with class="reveal" fade + slide up on first viewport entry.
// Respects prefers-reduced-motion (CSS handles disabling the transition).

(function () {
  var reveals = document.querySelectorAll('.reveal');
  if (!reveals.length) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // If reduced motion is on, show everything immediately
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
