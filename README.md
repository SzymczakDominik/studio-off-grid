# Zakupowiec · Studio Off-grid v0.3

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
```
(uruchamiane też w GitHub Actions)

## Ograniczenia
- Katalog zawiera typowe klasy sprzętu, nie konkretne produkty; ceny są orientacyjne. Przy zakupie wpisz dane z karty katalogowej (Zaawansowane → własne parametry).
- Pogoda: przy starcie i zmianie miasta pobierana z Open-Meteo; gdy API niedostępne, aplikacja pokazuje dane DEMO.
- To narzędzie pomocnicze, nie zastępuje projektu i uprawnionego instalatora.

Źródła zdjęć (do użytku wewnętrznego): `CREDITS.md`.

## Konta i chmura
Logowanie e-mailem i zapis projektów: Supabase (projekt `studio-off-grid`, tabela `projects` z RLS — każdy widzi tylko swoje). W kodzie jest wyłącznie klucz publishable (publiczny z założenia).
