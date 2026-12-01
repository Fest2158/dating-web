/* =========================================================
   CONFIG
   ========================================================= */
const STORE_KEY = 'drken_registrations';
const ADMIN_EMAIL = 'gloryholy316@gmail.com'; // where "Send payment details" emails originate
const PRICES = { standard: 20, matchmaking: 100 };
const LABELS = { standard: 'Standard Registration', matchmaking: 'Private Matchmaking' };

/* =========================================================
   HELPERS
   ========================================================= */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

function toast(msg, isErr = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.toggle('err', isErr);
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 3600);
}

function money(n) { return '$' + n + ' USD'; }

function makeRef() {
  const d = new Date();
  const stamp = String(d.getFullYear()).slice(2)
    + String(d.getMonth() + 1).padStart(2, '0')
    + String(d.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return 'AML-' + stamp + '-' + rand;
}

function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
  if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
  return Math.floor(diff / 86400) + 'd ago';
}

/* =========================================================
   MODAL / STEP LOGIC
   ========================================================= */
const overlay   = $('#overlay');
const form      = $('#regForm');
const modalHead = $('#modalHead');
const successPanel = $('#successPanel');
const backBtn   = $('#backBtn');
const nextBtn   = $('#nextBtn');
const submitBtn = $('#submitBtn');

let currentStep = 1;
const TOTAL_STEPS = 4;

function openRegister(plan) {
  // Reset the form each time it opens
  form.reset();
  currentStep = 1;
  $$('.step').forEach(s => s.classList.toggle('active', s.dataset.step === '1'));
  $$('.invalid').forEach(el => el.classList.remove('invalid'));
  $$('.err-msg').forEach(el => el.classList.remove('show'));
  $$('.chip').forEach(c => c.classList.remove('on'));
  $('#bioCount').textContent = '0';
  $('#strengthBar').style.width = '0';
  modalHead.hidden = false;
  form.hidden = false;
  successPanel.hidden = true;

  // Preselect a plan
  const target = $$('input[name="plan"]').find(r => r.value === plan);
  if (target) target.checked = true;
  updatePlanSummary();

  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  setTimeout(() => $('#fullName').focus(), 120);
}

function closeRegister() {
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

$('#closeModal').addEventListener('click', closeRegister);
$('#successClose').addEventListener('click', closeRegister);
overlay.addEventListener('click', e => { if (e.target === overlay) closeRegister(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeRegister(); closeAdmin(); }
});

function showStep(n) {
  currentStep = n;
  $$('.step').forEach(s => s.classList.toggle('active', +s.dataset.step === n));

  const titles = {
    1: 'Step 1 of 4 · Account details',
    2: 'Step 2 of 4 · Your profile',
    3: 'Step 3 of 4 · Membership plan',
    4: 'Step 4 of 4 · Review & confirm'
  };
  $('#stepLabel').textContent = titles[n];
  $('#progressBar').style.width = (n / TOTAL_STEPS * 100) + '%';

  backBtn.style.visibility = n === 1 ? 'hidden' : 'visible';
  nextBtn.hidden   = n === TOTAL_STEPS;
  submitBtn.hidden = n !== TOTAL_STEPS;

  if (n === 4) buildReview();
  overlay.scrollTo({ top: 0, behavior: 'smooth' });
}

nextBtn.addEventListener('click', () => {
  if (!validateStep(currentStep)) return;
  if (currentStep < TOTAL_STEPS) showStep(currentStep + 1);
});
backBtn.addEventListener('click', () => {
  if (currentStep > 1) showStep(currentStep - 1);
});

/* =========================================================
   VALIDATION
   ========================================================= */
function fail(inputId, msgKey) {
  const input = document.getElementById(inputId);
  if (input) { input.classList.add('invalid'); input.focus(); }
  const msg = $(`.err-msg[data-for="${msgKey || inputId}"]`);
  if (msg) msg.classList.add('show');
  return false;
}
function clearErrors() {
  $$('.invalid').forEach(el => el.classList.remove('invalid'));
  $$('.err-msg').forEach(el => el.classList.remove('show'));
}
$$('.field input, .field select, .field textarea').forEach(el => {
  el.addEventListener('input', () => {
    el.classList.remove('invalid');
    const m = $(`.err-msg[data-for="${el.id}"]`);
    if (m) m.classList.remove('show');
  });
});

function getAge(dateStr) {
  if (!dateStr) return 0;
  const b = new Date(dateStr), now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

function validateStep(step) {
  clearErrors();

  if (step === 1) {
    const name = $('#fullName').value.trim();
    if (name.length < 3) return fail('fullName');

    const email = $('#email').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return fail('email');

    const phone = $('#phone').value.trim();
    if (phone.replace(/\D/g, '').length < 7) return fail('phone');

    const pw = $('#password').value;
    if (pw.length < 8) return fail('password');

    if ($('#confirmPassword').value !== pw) return fail('confirmPassword');
    return true;
  }

  if (step === 2) {
    if (getAge($('#birthdate').value) < 18) return fail('birthdate');
    if (!$('#gender').value) return fail('gender');
    if (!$('#seek').value) return fail('seek');
    if ($('#country').value.trim().length < 2) return fail('country');
    if ($('#city').value.trim().length < 2) return fail('city');
    if ($('#occupation').value.trim().length < 2) return fail('occupation');
    if ($('#bio').value.trim().length < 40) return fail('bio');

    if ($$('.chip.on').length < 2) {
      $('.err-msg[data-for="chips"]').classList.add('show');
      toast('Please choose at least 2 interests.', true);
      return false;
    }
    return true;
  }

  if (step === 3) {
    if (!$$('input[name="plan"]').some(r => r.checked)) {
      toast('Please select a membership plan.', true);
      return false;
    }
    return true;
  }

  if (step === 4) {
    if (!$('#terms').checked) {
      $('.err-msg[data-for="terms"]').classList.add('show');
      toast('Please accept the terms to continue.', true);
      return false;
    }
    return true;
  }
  return true;
}

/* =========================================================
   PLAN SUMMARY / REVIEW
   ========================================================= */
function selectedPlan() {
  const r = $$('input[name="plan"]').find(x => x.checked);
  return r ? { key: r.value, price: +r.dataset.price, label: r.dataset.label } : { key: 'standard', price: 20, label: 'Standard Registration' };
}

function updatePlanSummary() {
  const p = selectedPlan();
  $('#sumPlan').textContent  = p.label;
  $('#sumTotal').textContent = money(p.price);
}
$$('input[name="plan"]').forEach(r => r.addEventListener('change', updatePlanSummary));

function buildReview() {
  const p = selectedPlan();
  const interests = $$('.chip.on').map(c => c.textContent).join(', ') || '—';
  const rows = [
    ['Name',        $('#fullName').value.trim()],
    ['Email',       $('#email').value.trim()],
    ['Phone',       $('#phone').value.trim()],
    ['Age',         getAge($('#birthdate').value) + ' years'],
    ['Location',    $('#city').value.trim() + ', ' + $('#country').value.trim()],
    ['Occupation',  $('#occupation').value.trim()],
    ['Interests',   interests],
    ['Plan',        p.label],
    ['Total due',   money(p.price)]
  ];

  $('#reviewBox').innerHTML = rows.map(([k, v], i) => {
    const total = i === rows.length - 1;
    return `<div class="summary-row${total ? ' total' : ''}">
              <span>${k}</span><span>${escapeHtml(String(v))}</span>
            </div>`;
  }).join('');
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* =========================================================
   CHIPS / BIO COUNTER / PASSWORD STRENGTH
   ========================================================= */
$('#chips').addEventListener('click', e => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  chip.classList.toggle('on');
  if ($$('.chip.on').length >= 2) $('.err-msg[data-for="chips"]').classList.remove('show');
});

$('#bio').addEventListener('input', e => {
  const len = e.target.value.length;
  if (len > 300) e.target.value = e.target.value.slice(0, 300);
  $('#bioCount').textContent = Math.min(len, 300);
});

$('#password').addEventListener('input', e => {
  const v = e.target.value;
  let score = 0;
  if (v.length >= 8) score++;
  if (/[A-Z]/.test(v)) score++;
  if (/[0-9]/.test(v)) score++;
  if (/[^A-Za-z0-9]/.test(v)) score++;
  const bar = $('#strengthBar');
  const widths = ['0%', '25%', '50%', '75%', '100%'];
  const colors = ['#f2e6eb', '#e03131', '#f59f00', '#74b816', '#0f8a5b'];
  bar.style.width = widths[score];
  bar.style.background = colors[score];
});

/* =========================================================
   SUBMIT → save registration + notify admin
   ========================================================= */
form.addEventListener('submit', e => {
  e.preventDefault();
  if (!validateStep(4)) return;

  const plan = selectedPlan();
  const ref  = makeRef();

  const record = {
    id: Date.now(),
    ref,
    name:      $('#fullName').value.trim(),
    email:     $('#email').value.trim(),
    phone:     $('#phone').value.trim(),
    age:       getAge($('#birthdate').value),
    gender:    $('#gender').value,
    seek:      $('#seek').value,
    location:  $('#city').value.trim() + ', ' + $('#country').value.trim(),
    occupation:$('#occupation').value.trim(),
    bio:       $('#bio').value.trim(),
    interests: $$('.chip.on').map(c => c.textContent),
    planKey:   plan.key,
    plan:      plan.label,
    amount:    plan.price,
    method:    $('#payMethod').value,
    notes:     $('#notes').value.trim(),
    status:    'pending',           // pending → paid
    createdAt: new Date().toISOString()
  };

  saveRegistration(record);

  /* ---------------------------------------------------------
     REAL-WORLD HOOK:
     Replace the block below with a fetch() to your backend /
     Formspree / EmailJS endpoint so YOU get an email or SMS:

     fetch('https://your-endpoint.example/new-registration', {
       method:'POST',
       headers:{'Content-Type':'application/json'},
       body: JSON.stringify(record)
     });
  --------------------------------------------------------- */

  // Show success screen
  $('#refOut').textContent   = ref;
  $('#emailOut').textContent = record.email;
  modalHead.hidden = true;
  form.hidden = true;
  successPanel.hidden = false;
  overlay.scrollTo({ top: 0, behavior: 'smooth' });

  toast('✅ Registration received — admin has been notified.');
});

/* =========================================================
   STORAGE
   ========================================================= */
function getRegistrations() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; }
  catch { return []; }
}
function saveRegistration(rec) {
  const list = getRegistrations();
  list.unshift(rec);
  localStorage.setItem(STORE_KEY, JSON.stringify(list));
  renderAdmin();
}
function updateRegistration(id, patch) {
  const list = getRegistrations().map(r => r.id === id ? { ...r, ...patch } : r);
  localStorage.setItem(STORE_KEY, JSON.stringify(list));
  renderAdmin();
}

/* =========================================================
   ADMIN PANEL
   ========================================================= */
const adminPanel = $('#adminPanel');
const adminBody  = $('#adminBody');
const adminCount = $('#adminCount');

function openAdmin()  { adminPanel.classList.add('open'); adminPanel.setAttribute('aria-hidden','false'); renderAdmin(); }
function closeAdmin() { adminPanel.classList.remove('open'); adminPanel.setAttribute('aria-hidden','true'); }

$('#adminFab').addEventListener('click', openAdmin);
$('#adminClose').addEventListener('click', closeAdmin);

function renderAdmin() {
  const list = getRegistrations();
  const pending = list.filter(r => r.status === 'pending').length;

  adminCount.textContent = pending;
  adminCount.classList.toggle('zero', pending === 0);

  if (!list.length) {
    adminBody.innerHTML = `<div class="empty">
      <div style="font-size:2rem;margin-bottom:.6rem">🔔</div>
      No registrations yet.<br>New payment requests will appear here instantly.
    </div>`;
    return;
  }

  adminBody.innerHTML = list.map(r => `
    <div class="notif ${r.status === 'pending' ? 'new' : ''}">
      <div class="n-top">
        <div>
          <div class="n-name">${escapeHtml(r.name)}</div>
          <div class="n-line">${escapeHtml(r.email)} · ${escapeHtml(r.phone)}</div>
        </div>
        <div class="n-time">${timeAgo(r.createdAt)}</div>
      </div>
      <div class="n-line" style="margin-top:.35rem">
        ${escapeHtml(r.location)} · Age ${r.age} · ${escapeHtml(r.occupation)}
      </div>
      <span class="n-plan ${r.planKey === 'matchmaking' ? 'mm' : ''}">
        ${escapeHtml(r.plan)} — ${money(r.amount)}
      </span>
      <div class="n-line" style="margin-top:.5rem;font-size:.75rem;color:#8b7a92">
        Ref ${r.ref} · ${escapeHtml(r.method)}
      </div>
      <div class="n-actions">
        <button class="mini-btn rose" onclick="sendPaymentDetails(${r.id})">✉ Send payment details</button>
        ${r.status === 'pending'
          ? `<button class="mini-btn" onclick="markPaid(${r.id})">Mark as paid</button>`
          : `<button class="mini-btn done" disabled>✓ Paid</button>`}
      </div>
    </div>
  `).join('');
}

/* --- send payment details (opens the admin's mail client) --- */
function sendPaymentDetails(id) {
  const r = getRegistrations().find(x => x.id === id);
  if (!r) return;

  const subject = `Payment details for your Amourly registration (${r.ref})`;
  const body =
`Hello ${r.name},

Thank you for registering with Amourly. Your profile is currently under review.

REGISTRATION SUMMARY
--------------------
Reference : ${r.ref}
Plan      : ${r.plan}
Amount    : ${money(r.amount)}
Method    : ${r.method}

PAYMENT DETAILS
---------------
[ Replace these lines with your real payment details ]
Bank name        : ...
Account name     : ...
Account number   : ...
Mobile money no. : ...
PayPal           : ...

Please use your reference (${r.ref}) as the payment note, then reply to this
email with your payment confirmation. Your profile will be activated within
24 hours of confirmation.

Warm regards,
The Amourly Team`;

  window.location.href = `mailto:${encodeURIComponent(r.email)}`
    + `?cc=${encodeURIComponent(ADMIN_EMAIL)}`
    + `&subject=${encodeURIComponent(subject)}`
    + `&body=${encodeURIComponent(body)}`;

  toast('Opening your email app with the payment details…');
}

function markPaid(id) {
  updateRegistration(id, { status: 'paid', paidAt: new Date().toISOString() });
  toast('Marked as paid ✓');
}

/* =========================================================
   INIT
   ========================================================= */
$('#yr').textContent = new Date().getFullYear();
renderAdmin();

// Expose functions for inline onclick handlers
window.openRegister = openRegister;
window.sendPaymentDetails = sendPaymentDetails;
window.markPaid = markPaid;save