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
    { center: true, group: 'Start', title: 'Witaj w Studio Off-Grid', text: 'To krótki przewodnik (ok. 2 minuty) po całym procesie: od danych o domu, przez dobór sprzętu i ogrzewania, po wynik i optymalizację. Podświetlona jest jedna sekcja, reszta strony jest przyciemniona. Przechodź dalej przyciskami albo strzałkami na klawiaturze.' },
    { sel: () => q('#stepper'), group: 'Start', title: 'Cztery kroki', text: 'Cały proces to: Dom → Sprzęt → Wynik → Optymalizacja. Kliknięcie w pasku przenosi od razu do danej części. Wszystko liczy się na bieżąco, nie ma przycisku „oblicz”.' },
    { sel: () => card('#profiles'), group: '1 · Twój dom', title: 'Zacznij od typu domu', text: 'Wybierz profil najbliższy Twojej sytuacji (mieszkanie, dom rodzinny, dom z pompą ciepła, auto elektryczne, działka bez sieci). Ustawia typowe urządzenia i zużycie — później możesz to zmienić.' },
    { sel: () => q('.usage'), group: '1 · Twój dom', title: 'Roczne zużycie prądu', text: 'Znasz zużycie z rachunku? Wpisz je albo przesuń suwak. To najważniejsza dana wejściowa — im dokładniejsza, tym lepszy dobór zestawu.' },
    { sel: () => q('.tariff-card'), group: '1 · Twój dom', title: 'Taryfa i cena prądu', text: 'Wpisz cenę za kWh z faktury (sprzedaż + dystrybucja, brutto). Przy taryfie wielostrefowej ustaw godziny stref — od tego zależy, czy opłaca się ładować magazyn w tańszej strefie.' },
    { sel: () => card('#modes'), group: '1 · Twój dom', title: 'Jak ma działać instalacja', text: 'Wybierz, czy dom zostaje podłączony do sieci (z magazynem lub bez), czy ma działać całkowicie bez niej. Wskaż też liczbę faz przyłącza — sprawdzisz ją w umowie z operatorem.' },
    { sel: () => q('.loc'), group: '1 · Twój dom', title: 'Lokalizacja i pogoda', text: 'Wskaż najbliższą miejscowość — od niej zależą nasłonecznienie i temperatury. „Odśwież pogodę” pobiera dane pogodowe, „Dane demonstracyjne” używa typowego roku.' },
    { sel: () => q('#heatCard .heat-head'), group: '1 · Ogrzewanie (opcja)', title: 'Ogrzewanie i ciepła woda', text: 'Opcjonalny moduł: sprawdza, ile węgla lub drewna zastąpisz nadwyżką prądu z paneli, która inaczej by przepadła. Włączasz go przełącznikiem po prawej.' },
    { sel: () => q('#heatCard .heat-body > .hstep:nth-child(1)'), group: '1 · Ogrzewanie (opcja)', title: 'Ile ciepła zużywasz dziś', text: 'Podaj zużycie opału (to najdokładniejsze) albo metraż i standard domu, ceny oraz sprawność kotła. Z tego wyliczamy zapotrzebowanie na ciepło.' },
    { sel: () => q('#heatCard .heat-body > .hstep:nth-child(2)'), group: '1 · Ogrzewanie (opcja)', title: 'Ciepła woda', text: 'Liczba domowników i to, czy latem palisz w kotle. Ciepła woda przyjmuje nadwyżkę przez cały rok, więc to najpewniejsze źródło oszczędności.' },
    { sel: () => q('#heatCard .heat-body > .hstep:nth-child(3)'), group: '1 · Ogrzewanie (opcja)', title: 'Co przyjmie nadwyżkę', text: 'Nadwyżka trafia po kolei: zasobnik CWU → maty grzewcze → bufor z wodą. Włącz to, co masz lub planujesz (może być same maty albo sam bufor) i wybierz grzałkę lub pompę ciepła.' },
    { sel: () => q('#heatCard .heat-body > .hstep:nth-child(4)'), group: '1 · Ogrzewanie (opcja)', title: 'Koszty ogrzewania', text: 'Wpisz koszt bufora, sprzętu i montażu. Dodają się do nakładu na instalację, więc zwrot „prąd + ogrzewanie” jest realistyczny.' },
    { sel: () => q('#gPanels'), group: '2 · Sprzęt', title: 'Panele fotowoltaiczne', text: 'Wybierz model i liczbę paneli. Liczba jest ograniczona dachem i napięciem falownika — pilnujemy tego na bieżąco.' },
    { sel: () => q('#gInv'), group: '2 · Sprzęt', title: 'Falownik', text: 'Wybierz falownik albo kliknij „Podpowiedz zestaw ✦” — dobierzemy panele, falownik i magazyn do Twojego zużycia.' },
    { sel: () => q('#gBat'), group: '2 · Sprzęt', title: 'Magazyn energii', text: 'Magazyn przechowuje nadwyżkę na wieczór i noc. Zmień liczbę modułów albo wybierz brak magazynu — wynik przeliczy się od razu.' },
    { sel: () => card('#wiring'), group: '2 · Sprzęt', title: 'Schemat połączeń', text: 'Tak zostaną połączone elementy wybranego zestawu.' },
    { sel: () => q('#compatCard'), group: '2 · Sprzęt', title: 'Kontrola zgodności', text: 'Zielone znaczniki oznaczają, że zestaw do siebie pasuje. Ostrzeżenia mówią o przekroczeniu napięć, prądów lub mocy — obok są przyciski z propozycją naprawy.' },
    { sel: () => q('#sim .sim-toolbar'), group: '3 · Wynik', title: 'Symulacja na żywo: sterowanie', text: 'Wybierz dzień (lato, zima, najtrudniejszy) albo datę i naciśnij ▶. Możesz przyspieszyć 2× lub 4×.' },
    { sel: () => q('#scene'), group: '3 · Wynik', title: 'Scena przepływów energii', text: 'Panele, falownik, magazyn, dom i sieć — oraz bufor ciepła przy domu. Linie pokazują przepływy: żółta z paneli, błękitna do domu, zielona do i z magazynu, czerwona na ogrzewanie wody.' },
    { sel: () => q('#sim .tl-card'), group: '3 · Wynik', title: 'Doba godzina po godzinie', text: 'Produkcja, zużycie i stan magazynu w ciągu doby. Kliknij wykres albo przeciągnij suwak, żeby przeskoczyć do wybranej godziny.' },
    { sel: () => q('#heatSim'), group: '3 · Wynik', title: 'Bufor ciepła w liczbach', text: 'Ile nadwyżki trafia na grzanie, ile ciepła jest w buforze i matach oraz czy kocioł tego dnia pali.' },
    { sel: () => q('#s3 .summary'), group: '3 · Wynik', title: 'Rachunek przed i po', text: 'Ile płacisz za prąd bez paneli, a ile po instalacji, oraz dokąd trafia energia z paneli (dom, magazyn, ciepło, zmarnowana).' },
    { sel: () => q('#heatResult'), group: '3 · Wynik', title: 'Wynik: prąd + ogrzewanie', text: 'Porównanie samego prądu z prądem i ogrzewaniem: roczna oszczędność, nakład, zwrot i zysk w horyzoncie. Pokazuje też, ile opału zastąpiono w kolejnych miesiącach.' },
    { sel: () => cardWith('#s3 .card h3', 'Rok w energii'), group: '3 · Wynik', title: 'Rok w energii', text: 'Produkcja, zużycie i pobór z sieci w kolejnych miesiącach.' },
    { sel: () => card('#advice'), group: '4 · Optymalizacja', title: 'Porady dla Twojego zestawu', text: 'Konkretne wskazówki, co zmienić, żeby instalacja była tańsza, pewniejsza albo szybciej się zwracała.' },
    { sel: () => q('#s4 .map-card'), group: '4 · Optymalizacja', title: 'Mapa opłacalności', text: 'Sprawdzamy wszystkie kombinacje liczby paneli i wielkości magazynu na wybranym falowniku. Kliknij komórkę, żeby zastosować ją w zestawie.' },
    { sel: () => card('#scenarios'), group: '4 · Optymalizacja', title: 'Porównanie wariantów', text: 'Ten sam dom i ta sama taryfa: z panelami, z magazynem, bez nich. Widać, który wariant daje najniższy rachunek i najszybszy zwrot.' },
    { sel: () => cardWith('#s4 .card h3', 'Finanse w horyzoncie'), group: '4 · Optymalizacja', title: 'Finanse w horyzoncie inwestycji', text: 'Skumulowany przepływ pieniężny z uwzględnieniem wzrostu cen prądu, degradacji paneli i wymiany magazynu.' },
    { sel: () => q('.nav-act'), group: 'Na koniec', title: 'Ustawienia, zapis i raport', text: 'Zaawansowane: parametry instalacji, magazynu, obciążeń i finansów. Konto i projekty w chmurze, zapis i wczytanie projektu do pliku oraz raport PDF.' },
    { center: true, group: 'Na koniec', title: 'To wszystko', text: 'Przewodnik możesz uruchomić ponownie w każdej chwili przyciskiem „Jak to działa?” u góry strony. Powodzenia z doborem!' }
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
    if (el && !el.closest('.nav, .stepper-wrap')) {
      const r = el.getBoundingClientRect(), vh = window.innerHeight, top = r.top + window.scrollY - Math.min(190, vh * .3);
      window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
    }
    const nb = tip.querySelector('[data-tr="next"]'); if (nb) nb.focus({ preventScroll: true });
    place();
  }
  function place() {
    if (!active) return;
    const { s, el } = list[idx], vw = window.innerWidth, vh = window.innerHeight;
    let key, hx, hy, hw, hh;
    if (s.center || !el) { hx = vw / 2; hy = vh / 2; hw = 0; hh = 0; key = 'c|' + vw + '|' + vh; }
    else {
      const r = el.getBoundingClientRect(), pad = 8;
      hx = Math.max(4, r.left - pad); hy = Math.max(4, r.top - pad);
      hw = Math.min(vw - 4, r.right + pad) - hx; hh = Math.min(vh - 4, r.bottom + pad) - hy;
      if (hh < 20) { hh = 20; }
      key = [hx, hy, hw, hh, vw, vh].map(Math.round).join('|');
    }
    if (key === lastKey) return; lastKey = key;
    Object.assign(hole.style, { left: hx + 'px', top: hy + 'px', width: hw + 'px', height: hh + 'px', borderRadius: hw ? '16px' : '50%' });
    const tw = Math.min(380, vw - 24); tip.style.width = tw + 'px';
    const th = tip.offsetHeight; let tx, ty;
    if (s.center || !el) { tx = (vw - tw) / 2; ty = Math.max(12, (vh - th) / 2); }
    else {
      const below = vh - (hy + hh) - 14, above = hy - 14;
      tx = Math.min(Math.max(12, hx + hw / 2 - tw / 2), vw - tw - 12);
      if (below >= th) ty = hy + hh + 14;
      else if (above >= th) ty = hy - th - 14;
      else { /* sekcja zajmuje cały ekran: opis z boku albo dokowany u dołu */
        const right = vw - (hx + hw) - 14, left = hx - 14;
        if (right >= tw) { tx = hx + hw + 14; ty = Math.max(12, Math.min(vh - th - 12, hy)); }
        else if (left >= tw) { tx = hx - tw - 14; ty = Math.max(12, Math.min(vh - th - 12, hy)); }
        else { tx = (vw - tw) / 2; ty = vh - th - 14; }
      }
    }
    tip.style.left = Math.round(tx) + 'px'; tip.style.top = Math.round(ty) + 'px';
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
