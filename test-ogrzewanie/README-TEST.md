# Wersja testowa: ogrzewanie i CWU

Kopia aplikacji z dodatkową, opcjonalną sekcją „Ogrzewanie i ciepła woda” (krok 1) i kartą wyników (krok 3).
Główna aplikacja (katalog nadrzędny) nie jest zmieniana.

- `js/heating.js` – logika (zapotrzebowanie z opału lub metrażu, bufor, CWU, COP, finanse łączne)
- `js/heating-ui.js` – interfejs; `css/heating.css` – style
- testy: `node tests/heating.test.cjs` (oraz engine/compat)

Kolejność rozdziału energii: dom → magazyn → CWU → bufor → (sprzedaż, domyślnie 0). Grzanie tylko z nadwyżki, która dziś przepada.
