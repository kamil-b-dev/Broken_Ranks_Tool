# Motywy frontendu

Układ i zachowanie komponentów znajdują się w dotychczasowych plikach CSS obok komponentów. Wygląd (kolory, typografia, obramowania, tekstury i stany wizualne) znajduje się w `Broken_Ranks_Tool_Frontend/src/styles/themes/`.

## Obecny motyw

Domyślny motyw to `broken-ranks`. Plik `styles/tokens.css` wewnątrz jego katalogu zawiera wspólną paletę, fonty i role kolorów. Pozostałe pliki motywu odpowiadają ścieżkom arkuszy strukturalnych: np. `features/builder/styles/builder-theme.css` zawiera wygląd kreatora. Arkusze strukturalne importują odpowiedni plik przez alias `@theme`. Obrazy w motywie można wskazywać przez `@assets/`.

Zmiany globalne zacznij od tokenów. Sekcja `@theme` w `tokens.css` steruje też kolorami klas narzędziowych Tailwind. Reguły szczególne dla komponentu zmieniaj w odpowiadającym mu pliku motywu. Zachowaj osobne role kolorów dla kategorii modyfikatorów, rzadkości i komunikatów.

## Nowy motyw

1. Skopiuj cały katalog `src/styles/themes/broken-ranks` do katalogu o nowej nazwie, np. `night`.
2. Zmień `night/styles/tokens.css` oraz potrzebne arkusze komponentów i tekstury. Zachowaj nazwy plików importowanych przez `@theme`.
3. Uruchom frontend z `VITE_UI_THEME=night` w środowisku lub pliku `.env.local`. W PowerShell: `$env:VITE_UI_THEME="night"; npm run dev`. Przy budowaniu produkcji ustaw tę samą zmienną przed `npm run build`.
4. Sprawdź desktop i mobile oraz testy. Bez ustawienia zmiennej używany jest `broken-ranks`.

Wybór jest wykonywany przy uruchomieniu Vite lub budowaniu, nie w ustawieniach użytkownika. Nieprawidłowa lub nieistniejąca nazwa powoduje czytelny błąd zamiast cichego przełączenia motywu.

## Nowy komponent

W arkuszu strukturalnym pozostaw układ, responsywność i zachowanie. Dodaj plik wyglądu pod tą samą ścieżką w każdym zainstalowanym motywie i importuj go przez `@import "@theme/ścieżka.css";` na początku arkusza. Test `uiTheme.test.js` sprawdza dostępność importów w motywie domyślnym.
