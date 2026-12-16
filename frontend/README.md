# Frontend DORY

Aplikacja w przeglądarce, uruchamiana na pełnym ekranie laptopa (układ poziomy 16:9).

Odpowiada za:

- awatar 2D (SVG) i jego animacje dla każdego stanu rozmowy;
- automat stanów interakcji (XState) – odwzorowanie schematów z `docs/schematy-interakcji`;
- detekcję twarzy z kamery (MediaPipe, obraz przetwarzany tylko lokalnie);
- nagrywanie mowy z wykrywaniem jej końca (VAD) i odtwarzanie odpowiedzi;
- napisy, źródła odpowiedzi, pasek stanu i tryb zapasowy (przycisk + pole tekstowe).

Odpowiedzi daje backend (`../backend`) przez WebSocket `/ws`. Do testów interfejsu bez backendu jest podstawiony
asystent (mock) za tym samym interfejsem.

## Uruchomienie

Wymaga Node.js 22.12 lub nowszego. W folderze `frontend`:

```bash
npm install
npm run dev
```

Aplikacja działa pod adresem http://localhost:5173. Serwer deweloperski przekazuje `/ws` do backendu na porcie 8000
(uruchomienie: `../backend/README.md`; oba naraz: `..\start.ps1`). Bez backendu DORA po 3 próbach połączenia (co 5 s) pokazuje „DORA jest
chwilowo niedostępna” i sprawdza połączenie co 30 s.

Bez backendu, z podstawionym asystentem (PowerShell): `$env:VITE_ASSISTANT = 'mock'; npm run dev`. Testy (`npm test`)
zawsze używają podstawionego asystenta.

## Jak używać

- **Bez użycia rąk:** po zgodzie na kamerę DORA wita osobę, która patrzy w ekran ok. 0,5–1 m od laptopa. Odejście na
  dłużej niż 5 s kończy rozmowę.
- **Zapasowo:** przycisk „Rozpocznij rozmowę” / „Zakończ” na pasku, podpowiedzi pytań i pole tekstowe (Enter wysyła).
  Esc w dowolnej chwili kończy rozmowę. Wszystko działa z klawiatury (Tab, Enter, Esc).
- **Ustawienia** (ikona w prawym górnym rogu): kamera, mikrofon, głośność, napisy, automatyczne powitanie,
  rozpoznawanie mowy przez przeglądarkę (tylko do testów – wysyła dźwięk do Google). Zapamiętywane w przeglądarce
  (`localStorage`, klucz `dora.settings`).
- **Tryb zapasowy:** bez kamery rozmowę zaczyna przycisk; bez mikrofonu lub dźwięku pod rozmową pojawia się komunikat,
  a odpowiedź jest zawsze dostępna jako tekst.

## Panel deweloperski `?debug`

Tylko w `npm run dev`: http://localhost:5173/?debug. Panel w lewym dolnym rogu pozwala przejść wszystkie warianty ze
schematów bez kamery i mikrofonu:

- przyciski zdarzeń: twarz wykryta / zniknęła, początek i koniec mowy, transkrypcja poprawna / niezrozumiała /
  „koniec”, „DORA skończyła mówić”, backend niedostępny / wrócił;
- wybór zachowania asystenta: odpowiada, błąd, brak odpowiedzi (limit 30 s) – tylko z `VITE_ASSISTANT=mock`;
- suwak „usta” i odczyty: stan automatu, licznik nieudanych prób, szerokość twarzy w kadrze (do kalibracji progu
  `FACE_MIN_WIDTH` w `src/config/interaction.ts`).

| Wariant ze schematów | Jak przejść w `?debug`                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------ |
| 1. Przebieg prawidł. | Twarz wykryta → DORA skończyła mówić → Początek/Koniec mowy → Transkrypcja poprawna        |
| 2. Przerwanie        | w czasie słuchania „Powiedziano »koniec«”, albo Esc / „Zakończ”, albo „Twarz zniknęła”     |
| 3. Błędne dane       | 3× (Początek/Koniec mowy → Transkrypcja niezrozumiała → DORA skończyła mówić) → pożegnanie |
| 4. Błąd systemu      | asystent „błąd” lub „brak odpowiedzi” → przeprosiny; „Backend niedostępny” → ekran błędu   |

## Skrypty

| Polecenie            | Działanie                                                           |
| -------------------- | ------------------------------------------------------------------- |
| `npm run dev`        | serwer deweloperski z automatycznym odświeżaniem                    |
| `npm run build`      | sprawdzenie typów i wersja produkcyjna w `dist/`                    |
| `npm run preview`    | podgląd wersji produkcyjnej                                         |
| `npm run lint`       | analiza kodu (oxlint)                                               |
| `npm run format`     | formatowanie kodu (Prettier)                                        |
| `npm test`           | testy jednorazowo (Vitest)                                          |
| `npm run test:watch` | testy w trybie obserwacji zmian                                     |
| `npm run check`      | typy + lint + formatowanie + testy – do uruchomienia przed commitem |

## Technologie

React 19, TypeScript 7, Vite 8, Vitest 5 z Testing Library, oxlint, Prettier.
