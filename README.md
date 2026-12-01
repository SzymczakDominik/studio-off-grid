# Studio Off-Grid v0.3

Statyczna aplikacja (HTML + CSS + czysty JavaScript, bez kluczy i bez budowania). Pomaga dobrać instalację PV + falownik + magazyn tak, żeby (1) była technicznie zgodna i (2) dało się odczytać efektywność i oszczędność.

## Uruchomienie
Otwórz `index.html` w przeglądarce (działa z pliku) albo wystaw folder na GitHub Pages.

## Jak to działa
1. **Twój dom** – profil zużycia, taryfa, tryb (on-grid / hybryda / off-grid).
2. **Sprzęt** – panele, falownik, magazyn. Zgodność jest sprawdzana na bieżąco, z przyciskami „napraw".
3. **Wynik** – ocena 0–100, oszczędność, zwrot, samowystarczalność, wykresy.
4. **Optymalizacja** – porady i mapa opłacalności (panele × magazyn).
Symulator na górze pokazuje przepływ energii godzina po godzinie. Opcje szczegółowe: przycisk „Zaawansowane".

## Testy
```
node tests/engine.test.cjs
node tests/compat.test.cjs
node tests/heating.test.cjs
```
(uruchamiane też w GitHub Actions)

## Ograniczenia
- Katalog zawiera typowe klasy sprzętu, nie konkretne produkty; ceny są orientacyjne. Przy zakupie wpisz dane z karty katalogowej (Zaawansowane → własne parametry).
- Pogoda: przy starcie i zmianie miasta pobierana z Open-Meteo; gdy API niedostępne, aplikacja pokazuje dane DEMO.
- To narzędzie pomocnicze, nie zastępuje projektu i uprawnionego instalatora.

Źródła zdjęć (do użytku wewnętrznego): `CREDITS.md`.

## Konta i chmura
Logowanie e-mailem i zapis projektów: Supabase (projekt `studio-off-grid`, tabela `projects` z RLS — każdy widzi tylko swoje). W kodzie jest wyłącznie klucz publishable (publiczny z założenia).

## Ogrzewanie i ciepła woda (opcja)
Opcjonalny moduł w kroku 1 i wyniku w kroku 3: liczy, ile węgla lub drewna zastąpi nadwyżka prądu z paneli, która inaczej by przepadła (zero-export). Kolejność: zasobnik CWU → maty grzewcze (dom jako magazyn, w sezonie grzewczym) → bufor z wodą (cały rok). Kod: `js/heating.js` (logika, bez DOM), `js/heating-ui.js`, `css/heating.css`, testy `tests/heating.test.cjs`. Jest to post-processing wierszy z `solve()`, nie zmienia wyników silnika. Zwrot „prąd + ogrzewanie” jest też w ocenie zestawu.

## Samouczek
Przewodnik „spotlight” (`js/tour.js`, `css/tour.css`): startuje przy pierwszej wizycie, potem z przycisku „Jak to działa?”. Parametr `?notour` wyłącza automatyczny start.
