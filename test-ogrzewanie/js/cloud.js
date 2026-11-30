/* Konta użytkowników i zapis projektów w chmurze (Supabase: Auth + PostgREST, bez SDK).
   Klucz publishable jest publiczny z założenia — dostęp do danych chroni RLS (każdy widzi tylko swoje projekty). */
'use strict';
const Cloud = (() => {
  const URL_ = 'https://jfqcllvwoltwfvvtispu.supabase.co', KEY = 'sb_publishable_iXdxdzT7t_oirfG48dhc7Q_VsKvrrTe', LS = 'studio-offgrid-session';
  let ses = null, mode = 'login', list = [];
  const $q = id => document.getElementById(id);
  const esc2 = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  try { ses = JSON.parse(localStorage.getItem(LS) || 'null'); } catch { ses = null; }
  const persist = () => { try { ses ? localStorage.setItem(LS, JSON.stringify(ses)) : localStorage.removeItem(LS); } catch { /* brak storage */ } };

  async function api(path, { method = 'GET', body, auth = true, headers = {} } = {}) {
    const h = { apikey: KEY, 'Content-Type': 'application/json', ...headers };
    if (auth && ses) h.Authorization = 'Bearer ' + ses.access_token; else h.Authorization = 'Bearer ' + KEY;
    let res = await fetch(URL_ + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
    if (res.status === 401 && auth && ses?.refresh_token) {
      if (await refresh()) { h.Authorization = 'Bearer ' + ses.access_token; res = await fetch(URL_ + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }); }
    }
    const txt = await res.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch { /* nie JSON */ }
    if (!res.ok) throw Error(msg(j) || 'Błąd ' + res.status);
    return j;
  }
  function msg(j) {
    const m = (j && (j.msg || j.message || j.error_description || j.error)) || '';
    if (/invalid login/i.test(m)) return 'Nieprawidłowy e-mail lub hasło.';
    if (/email not confirmed/i.test(m)) return 'Potwierdź adres e-mail (link w wiadomości od Supabase), potem zaloguj się.';
    if (/already registered/i.test(m)) return 'To konto już istnieje — zaloguj się.';
    if (/password/i.test(m) && /6|short|weak/i.test(m)) return 'Hasło jest za słabe (min. 8 znaków).';
    if (/rate limit/i.test(m)) return 'Za dużo prób — odczekaj chwilę i spróbuj ponownie.';
    return m;
  }
  async function refresh() {
    try {
      const res = await fetch(URL_ + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: ses.refresh_token }) });
      if (!res.ok) throw Error(); setSession(await res.json()); return true;
    } catch { ses = null; persist(); paint(); return false; }
  }
  const setSession = j => { ses = { access_token: j.access_token, refresh_token: j.refresh_token, email: j.user?.email || ses?.email || '' }; persist(); };

  async function submit(e) {
    e.preventDefault(); const em = $q('cEmail').value.trim(), pw = $q('cPass').value, st = $q('cStatus');
    st.className = 'status'; st.textContent = '…';
    try {
      if (mode === 'reset') { await api('/auth/v1/recover', { method: 'POST', auth: false, body: { email: em } }); st.textContent = 'Jeśli konto istnieje, wysłaliśmy link do zmiany hasła.'; return; }
      if (mode === 'signup') {
        if (pw.length < 8) throw Error('Hasło musi mieć co najmniej 8 znaków.');
        const j = await api('/auth/v1/signup', { method: 'POST', auth: false, body: { email: em, password: pw } });
        if (j.access_token) { setSession(j); st.textContent = ''; paint(); await reload(); return; }
        st.textContent = 'Konto utworzone. Kliknij link potwierdzający w wiadomości e-mail, potem zaloguj się.'; setMode('login'); return;
      }
      const j = await api('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email: em, password: pw } });
      setSession(j); $q('cPass').value = ''; st.textContent = ''; paint(); await reload();
    } catch (err) { st.className = 'status err'; st.textContent = err.message; }
  }
  function setMode(m) {
    mode = m; const t = { login: ['Zaloguj się', 'Zaloguj'], signup: ['Załóż konto', 'Załóż konto'], reset: ['Odzyskaj hasło', 'Wyślij link'] }[m];
    $q('cTitle').textContent = t[0]; $q('cGo').textContent = t[1]; $q('cPassRow').hidden = m === 'reset';
    $q('cSwitch').innerHTML = m === 'login' ? 'Nie masz konta? <a href="#" data-cm="signup">Załóż je</a> · <a href="#" data-cm="reset">Nie pamiętam hasła</a>' : '<a href="#" data-cm="login">Wróć do logowania</a>';
  }
  async function reload() {
    if (!ses) return;
    try { list = await api('/rest/v1/projects?select=id,name,updated_at&order=updated_at.desc'); } catch (err) { list = []; toast('Nie udało się pobrać projektów: ' + err.message, 6000); }
    paint();
  }
  function paint() {
    const on = !!ses; $q('cAuth').hidden = on; $q('cApp').hidden = !on;
    $q('openCloud').querySelector('.lbl').textContent = on ? ' ' + ses.email.split('@')[0] : ' Konto';
    if (!on) return;
    $q('cUser').textContent = ses.email;
    if (!$q('cName').value) $q('cName').value = 'Mój projekt';
    $q('cList').innerHTML = list.length ? list.map(p => `<li><div><b>${esc2(p.name)}</b><small>${new Date(p.updated_at).toLocaleString('pl-PL')}</small></div><div class="row"><button class="btn tiny" data-load="${p.id}" type="button">Wczytaj</button><button class="btn tiny" data-over="${p.id}" type="button" title="Nadpisz obecnym zestawem">Nadpisz</button><button class="btn tiny" data-del="${p.id}" type="button" aria-label="Usuń">✕</button></div></li>`).join('') : '<li class="empty">Brak zapisanych projektów. Ustaw zestaw i kliknij „Zapisz w chmurze".</li>';
  }
  const snapshot = () => ({ version: 2, config: c, source: 'demo' });
  async function save(overId) {
    const name = $q('cName').value.trim() || 'Mój projekt', body = { name, data: snapshot() };
    try {
      if (overId) await api('/rest/v1/projects?id=eq.' + encodeURIComponent(overId), { method: 'PATCH', body, headers: { Prefer: 'return=minimal' } });
      else await api('/rest/v1/projects', { method: 'POST', body, headers: { Prefer: 'return=minimal' } });
      toast('Zapisano w chmurze.'); await reload();
    } catch (err) { toast('Nie udało się zapisać: ' + err.message, 6000); }
  }
  async function load(id) {
    try {
      const r = await api('/rest/v1/projects?select=name,data&id=eq.' + encodeURIComponent(id));
      if (!r[0]) throw Error('Nie znaleziono projektu');
      const o = r[0].data; if (![1, 2].includes(o.version) || !o.config) throw Error('Nieobsługiwany format');
      c = cleanConfig(o.config); source = 'demo'; weatherMap = pvMap = loadMap = forecastData = null; weatherSignature = '';
      renderStep1(); renderAdvanced(); calculate(); fetchWeather(false); close(); toast('Wczytano: ' + r[0].name);
    } catch (err) { toast('Nie udało się wczytać: ' + err.message, 6000); }
  }
  async function del(id) {
    if (!confirm('Usunąć ten projekt z chmury?')) return;
    try { await api('/rest/v1/projects?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); await reload(); } catch (err) { toast(err.message, 6000); }
  }
  function open() { $q('cloudBack').hidden = false; $q('cloud').hidden = false; requestAnimationFrame(() => { $q('cloudBack').classList.add('on'); $q('cloud').classList.add('on'); }); paint(); reload(); }
  function close() { $q('cloudBack').classList.remove('on'); $q('cloud').classList.remove('on'); setTimeout(() => { $q('cloudBack').hidden = true; $q('cloud').hidden = true; }, 250); }
  function logout() { ses = null; list = []; persist(); paint(); }

  function init() {
    $q('openCloud').onclick = open; $q('closeCloud').onclick = close; $q('cloudBack').onclick = close;
    $q('cForm').addEventListener('submit', submit); $q('cLogout').onclick = logout; $q('cSave').onclick = () => save();
    $q('cloud').addEventListener('click', e => {
      const t = e.target.closest('[data-cm],[data-load],[data-over],[data-del]'); if (!t) return;
      if (t.dataset.cm) { e.preventDefault(); setMode(t.dataset.cm); }
      else if (t.dataset.load) load(t.dataset.load); else if (t.dataset.over) save(t.dataset.over); else if (t.dataset.del) del(t.dataset.del);
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$q('cloud').hidden) close(); });
    setMode('login'); paint(); if (ses) refresh().then(ok => ok && reload());
  }
  return { init };
})();
