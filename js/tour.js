/* Samouczek „spotlight” (wersja testowa): jedna sekcja podświetlona z opisem, reszta strony przyciemniona.
   Start automatyczny przy pierwszej wizycie, potem z przycisku „Jak to działa?”. Klawisze: → / Enter dalej, ← wstecz, Esc zamyka. */
'use strict';
const Tour = (() => {
  const KEY = 'offgrid-tour-v1';
  const q = s => document.querySelector(s);
  const card = s => { const e = q(s); return e ? e.closest('.card') || e : null; };
  const cardWith = (sel, text) => { for (const e of document.querySelectorAll(sel)) if (e.textContent.trim().startsWith(text)) return e.closest('.card') || e; return null; };
  const visible = e => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; };
  /* kroki: sel zwraca element do podświetlenia (null = brak/ukryty → krok pomijany; samo „center” = okno na środku) */
  const STEPS = [
    { center: true, group: 'Start', title: 'Witaj! Przewodnik w 2 minuty', text: 'Pokażemy, co wpisać i gdzie szukać wyniku. Podświetlona sekcja to ta, którą właśnie omawiamy, reszta jest przyciemniona. Stronę możesz przewijać w trakcie.' },
    { sel: () => q('#stepper'), group: 'Start', title: 'Cztery kroki', text: 'Idziesz od lewej do prawej: Dom, Sprzęt, Wynik, Optymalizacja. Wynik przelicza się sam po każdej zmianie.' },
    { sel: () => card('#profiles'), group: 'Dom', title: 'Wybierz typ domu', text: 'Kliknij profil najbliższy Twojej sytuacji. Ustawi typowe urządzenia i zużycie, które potem możesz zmienić.' },
    { sel: () => q('.usage'), group: 'Dom', title: 'Wpisz zużycie prądu', text: 'Weź roczne zużycie z rachunku i wpisz je albo ustaw suwakiem. To najważniejsza dana, od niej zależy dobór zestawu.' },
    { sel: () => q('.tariff-card'), group: 'Dom', title: 'Podaj cenę prądu', text: 'Wpisz cenę za 1 kWh z faktury (z dystrybucją, brutto). Przy taryfie z tańszą strefą ustaw jej godziny.' },
    { sel: () => card('#modes'), group: 'Dom', title: 'Wybierz sposób pracy', text: 'Zdecyduj, czy dom zostaje podłączony do sieci, czy ma działać bez niej. Wskaż też liczbę faz z umowy z operatorem.' },
    { sel: () => q('.loc'), group: 'Dom', title: 'Wskaż miejscowość', text: 'Wybierz najbliższe miasto, od niego zależy, ile słońca dostaną panele. Na początek wystarczą dane demonstracyjne.' },
    { sel: () => q('#heatCard .heat-head'), group: 'Ogrzewanie', title: 'Ogrzewasz węglem lub drewnem?', text: 'Ten opcjonalny moduł pokaże, ile opału zaoszczędzisz, grzejąc wodę nadwyżką prądu z paneli. Wyłączysz go przełącznikiem.' },
    { sel: () => q('#heatCard .heat-body > .hstep:nth-child(1)'), group: 'Ogrzewanie', title: 'Ile ciepła zużywasz', text: 'Wpisz roczne zużycie i cenę opału. Nie znasz zużycia? Wybierz drugą opcję i podaj metraż domu.' },
    { sel: () => q('#heatCard .heat-body > .hstep:nth-child(2)'), group: 'Ogrzewanie', title: 'Ciepła woda', text: 'Podaj liczbę osób w domu. Wodę grzejemy nadwyżką przez cały rok, więc to najpewniejsza oszczędność.' },
    { sel: () => q('#heatCard .heat-body > .hstep:nth-child(3)'), group: 'Ogrzewanie', title: 'Czym grzać wodę', text: 'Zaznacz maty grzewcze albo bufor z wodą, albo oba. Wybierz też grzałkę lub pompę ciepła.' },
    { sel: () => q('#heatCard .heat-body > .hstep:nth-child(4)'), group: 'Ogrzewanie', title: 'Koszty ogrzewania', text: 'Wpisz koszt bufora, sprzętu i montażu, jeśli ich jeszcze nie masz. Dzięki temu zwrot będzie uczciwy.' },
    { sel: () => q('#gPanels'), group: 'Sprzęt', title: 'Dobierz panele', text: 'Wybierz model i liczbę paneli. Aplikacja pilnuje, żeby pasowały do falownika.' },
    { sel: () => q('#gInv'), group: 'Sprzęt', title: 'Wybierz falownik', text: 'Nie wiesz, co wybrać? Kliknij „Podpowiedz zestaw ✦”, a dobierzemy cały zestaw do Twojego zużycia.' },
    { sel: () => q('#gBat'), group: 'Sprzęt', title: 'Dodaj magazyn energii', text: 'Magazyn trzyma nadwyżkę na wieczór i noc. Zmień liczbę modułów albo wybierz brak magazynu.' },
    { sel: () => q('#compatCard'), group: 'Sprzęt', title: 'Sprawdź zgodność', text: 'Zielone znaczniki oznaczają, że zestaw do siebie pasuje. Ostrzeżenie pokaże, co poprawić, a obok jest przycisk naprawy.' },
    { sel: () => q('#sim .sim-toolbar'), group: 'Wynik', title: 'Obejrzyj symulację', text: 'Wybierz porę roku lub datę i naciśnij ▶. Zobaczysz, jak instalacja pracuje godzina po godzinie.' },
    { sel: () => q('#scene'), group: 'Wynik', title: 'Przepływy energii', text: 'Linie pokazują, dokąd płynie prąd: z paneli do domu, magazynu i bufora ciepła, który stoi obok domu.' },
    { sel: () => q('#sim .tl-card'), group: 'Wynik', title: 'Doba na wykresie', text: 'Kliknij wykres, żeby przeskoczyć do wybranej godziny i zobaczyć, co wtedy dzieje się w domu.' },
    { sel: () => q('#s3 .summary'), group: 'Wynik', title: 'Rachunek przed i po', text: 'Porównanie, ile płacisz za prąd bez paneli, a ile z nimi.' },
    { sel: () => q('#heatResult'), group: 'Wynik', title: 'Zwrot z ogrzewaniem', text: 'Tutaj zobaczysz, o ile krócej zwróci się instalacja po doliczeniu oszczędności na opale.' },
    { sel: () => card('#advice'), group: 'Optymalizacja', title: 'Porady', text: 'Podpowiedzi, co zmienić, żeby instalacja była tańsza albo szybciej się zwracała.' },
    { sel: () => q('#s4 .map-card'), group: 'Optymalizacja', title: 'Mapa opłacalności', text: 'Kliknij komórkę, żeby zastosować inną liczbę paneli i wielkość magazynu.' },
    { sel: () => card('#scenarios'), group: 'Optymalizacja', title: 'Porównaj warianty', text: 'Ten sam dom w kilku wariantach, na przykład z magazynem i bez. Widać, który zwraca się najszybciej.' },
    { sel: () => q('#openCloud'), group: 'Na koniec', title: 'Załóż konto, żeby nie stracić danych', text: 'Kliknij „Konto” i załóż darmowe konto (e-mail i hasło). Zapiszesz projekty w chmurze i wrócisz do nich z dowolnego urządzenia.' },
    { sel: () => q('.nav-act'), group: 'Na koniec', title: 'Zapisz i wydrukuj', text: 'Możesz też zapisać projekt do pliku, wczytać go później albo pobrać raport PDF. „Zaawansowane” to dokładniejsze ustawienia.' },
    { center: true, group: 'Na koniec', title: 'Gotowe', text: 'Pamiętaj o koncie, jeśli chcesz zachować swoje dane. Przewodnik wrócisz przyciskiem „Jak to działa?” u góry strony.' }
  ];

  let ov = null, hole = null, tip = null, idx = 0, active = false, raf = 0, lastKey = '', list = [], prevFocus = null;
  const store = { get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }, set(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* tryb prywatny */ } } };

  function build() {
    ov = document.createElement('div'); ov.className = 'tour-ov'; ov.setAttribute('aria-hidden', 'true');
    hole = document.createElement('div'); hole.className = 'tour-hole'; ov.appendChild(hole);
    tip = document.createElement('div'); tip.className = 'tour-tip'; tip.setAttribute('role', 'dialog'); tip.setAttribute('aria-modal', 'true'); tip.setAttribute('aria-labelledby', 'tourT');
    document.body.append(ov, tip);
    ov.addEventListener('click', e => e.stopPropagation());
    tip.addEventListener('click', e => {
      const b = e.target.closest('[data-tr]'); if (!b) return; const a = b.dataset.tr;
      if (a === 'next') go(1); else if (a === 'prev') go(-1); else if (a === 'skip') close(true);
    });
  }
  /* kroki, których element jest teraz niedostępny (np. moduł ogrzewania wyłączony), są pomijane */
  const resolve = () => STEPS.map((s, i) => ({ s, i, el: s.center ? null : s.sel() })).filter(x => x.s.center || visible(x.el));
  function go(d) {
    const n = idx + d; if (n < 0) return; if (n >= list.length) return close(true);
    idx = n; show();
  }
  function show() {
    const { s, el } = list[idx]; lastKey = '';
    const total = list.length, last = idx === total - 1;
    tip.innerHTML = `<div class="tt-top"><span class="tt-grp">${s.group}</span><button type="button" class="tt-x" data-tr="skip" aria-label="Zamknij przewodnik">✕</button></div>
      <h3 id="tourT">${s.title}</h3><p>${s.text}</p>
      <div class="tt-bar"><span style="width:${((idx + 1) / total * 100).toFixed(1)}%"></span></div>
      <div class="tt-nav"><small>${idx + 1} / ${total}</small><div>${idx > 0 ? '<button type="button" class="btn tiny" data-tr="prev">← Wstecz</button>' : '<button type="button" class="btn tiny ghost" data-tr="skip">Pomiń</button>'}<button type="button" class="btn tiny primary" data-tr="next">${last ? 'Zakończ' : 'Dalej →'}</button></div></div>`;
    tip.classList.toggle('center', !!s.center);
    if (el && el.closest('#nav')) window.scrollTo({ top: 0, behavior: 'auto' }); /* górny pasek chowa się przy przewijaniu, więc wracamy na samą górę */
    else if (el) {
      const r = el.getBoundingClientRect(), off = window.innerWidth < 700 ? 120 : 170;
      window.scrollTo({ top: Math.max(0, r.top + window.scrollY - off), behavior: 'auto' });
    }
    const nb = tip.querySelector('[data-tr="next"]'); if (nb) nb.focus({ preventScroll: true });
    place();
  }
  function place() {
    if (!active) return;
    const { s, el } = list[idx], vw = window.innerWidth, vh = window.innerHeight;
    const tr = tip.getBoundingClientRect(), centered = !!s.center || !el;
    let key, hx, hy, hw, hh;
    if (centered) { hx = vw / 2; hy = vh / 2; hw = 0; hh = 0; key = 'c|' + vw + '|' + vh; }
    else {
      const r = el.getBoundingClientRect(), pad = 8;
      hx = Math.max(4, r.left - pad); hy = Math.max(4, r.top - pad);
      hw = Math.min(vw - 4, r.right + pad) - hx; hh = Math.min(vh - 4, r.bottom + pad) - hy;
      /* okienko stoi zawsze w tym samym miejscu; jeśli zasłania dół sekcji, podświetlenie kończy się nad nim */
      const overlapX = hx < tr.right + 8 && hx + hw > tr.left - 8;
      if (overlapX && hy < tr.top && hy + hh > tr.top - 12) hh = Math.max(24, tr.top - 12 - hy);
      key = [hx, hy, hw, hh, vw, vh].map(Math.round).join('|');
    }
    if (key === lastKey) return; lastKey = key;
    Object.assign(hole.style, { left: hx + 'px', top: hy + 'px', width: hw + 'px', height: hh + 'px', borderRadius: hw ? '16px' : '50%' });
  }
  const loop = () => { if (!active) return; place(); raf = requestAnimationFrame(loop); };
  function onKey(e) {
    if (!active) return;
    if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'ArrowRight' || (e.key === 'Enter' && !e.target.closest('[data-tr="prev"],[data-tr="skip"]'))) { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    else if (e.key === 'Tab') { const f = [...tip.querySelectorAll('button')]; if (!f.length) return; const i = f.indexOf(document.activeElement), n = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i + 1) % f.length; e.preventDefault(); f[n].focus({ preventScroll: true }); }
  }
  function start(from) {
    if (active) return; if (!ov) build();
    list = resolve(); if (!list.length) return;
    prevFocus = document.activeElement; idx = Math.min(from || 0, list.length - 1); active = true; lastKey = '';
    document.body.classList.add('tour-on'); document.documentElement.classList.add('tour-on'); ov.classList.add('on'); tip.classList.add('on');
    show(); raf = requestAnimationFrame(loop);
  }
  function close(done) {
    if (!active) return; active = false; cancelAnimationFrame(raf);
    ov.classList.remove('on'); tip.classList.remove('on'); document.body.classList.remove('tour-on'); document.documentElement.classList.remove('tour-on');
    if (done) store.set('done'); if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function init() {
    const b = document.getElementById('tourBtn'); if (b) b.addEventListener('click', () => { window.scrollTo(0, 0); start(0); });
    document.addEventListener('keydown', onKey);
    if (!/[?&]notour\b/.test(location.search) && !store.get()) setTimeout(() => start(0), 1200);
  }
  return { init, start, close, get active() { return active; }, count: () => resolve().length };
})();
