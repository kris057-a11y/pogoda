# Pogoda: Posada i Radom

Aplikacja na Androida: jedna prognoza złożona z 10 modeli, wiatr, rosa, przymrozek, temperatura gleby oraz ocena, czy dojdzie burza, z powiadomieniami w tle. Bez logowania.

**Pobierz:** https://github.com/kris057-a11y/pogoda/releases/latest/download/pogoda.apk

Dane: Open-Meteo (CC BY 4.0), IMGW-PIB (przetworzone), MET Norway, RainViewer, Blitzortung.org (tylko użytek prywatny). To pomoc, a nie system ostrzegania o zagrożeniu życia.

## Budowa

- `www/` – aplikacja: `logika.js` (obliczenia), `zrodla.js` (radar, pioruny), `aplikacja.js` (widoki), `bryla.js` (bryła 3D), `tlo.js` (sprawdzanie w tle)
- `android/` – powłoka na Androida i `buduj.sh`
- `testy/` – `node testy/logika.mjs`; `emulator.sh` uruchamia GitHub Actions
- Każda zmiana na `main` buduje i wydaje nowe APK.

## Stały klucz podpisu

Żeby nowe wersje instalowały się na starej, dodaj sekret `HASLO_KLUCZA` (co najmniej 20 losowych znaków): Settings → Secrets and variables → Actions → New repository secret. Klucz powstanie sam przy następnym budowaniu.
