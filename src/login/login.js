import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './login.css';

const form = document.getElementById('login-form');
const pwInput = document.getElementById('inp-password');
const toggleBtn = document.getElementById('btn-toggle-pw');
const errEl = document.getElementById('login-error');
const submitBtn = document.getElementById('btn-login');

const params = new URLSearchParams(window.location.search);
const nextRaw = params.get('next') || '/';
const safeNext = nextRaw.startsWith('/') && !nextRaw.startsWith('//') && !nextRaw.startsWith('/login')
  ? nextRaw
  : '/';

// Already authenticated? Jump straight inside
fetch('/api/auth', { cache: 'no-store' })
  .then((r) => r.json())
  .then((d) => {
    if (d?.authenticated) window.location.replace(safeNext);
  })
  .catch(() => {});

toggleBtn.addEventListener('click', () => {
  const isPw = pwInput.type === 'password';
  pwInput.type = isPw ? 'text' : 'password';
  toggleBtn.textContent = isPw ? '🙈' : '👁';
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errEl.classList.add('hidden');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Verifying...';

  try {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pwInput.value })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Invalid passcode.');
    }
    window.location.replace(safeNext);
  } catch (err) {
    errEl.textContent = err.message || 'Sign-in failed.';
    errEl.classList.remove('hidden');
    pwInput.select();
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = '🔒 Unlock Portal';
  }
});
