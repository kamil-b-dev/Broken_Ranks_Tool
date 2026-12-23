# Warsztat drifów — przebudowa UX

Gałąź `optimizer-redesign` rozwija `ui-redesign` i zachowuje stylistykę Broken Ranks Tool:
ciemne tło, złote akcenty, prostokątne obramowania i czytelną hierarchię.

## Przepływ

1. **Od zera** — wybór profilu profesji (prosty) lub własnych celów i priorytetów
   (zaawansowany).
2. **Doradca** — cel poprawy aktualnego buildu, strategia i ochrona wybranych
   parametrów, następnie zakres dopuszczalnych zmian.
3. **Reorganizacja** — ulepszenie, wstawienie drifa lub zwolnienie miejsca z
   wykorzystaniem posiadanego ekwipunku.

Każde zadanie prowadzi od celu, przez ograniczenia, do uruchomienia i raportu.
Na desktopie podsumowanie buildu i uruchomienie są obok konfiguracji, a raport
wykorzystuje pełną szerokość. Na telefonie blokady i dopuszczalne zmiany można
rozwinąć bez opuszczania konfiguracji; wynik pozostaje osobnym widokiem.
Poprzednie adresy sekcji mobilnych nadal działają.

## Granice zmian

Nie zmieniono algorytmów optymalizacji, API, modelu danych ani formatu zapisów.
Zachowano blokady, priorytety, anulowanie, historię, archiwum, ponowne nakładanie
wyników i istniejące zasady bezpieczeństwa. Poprawny wynik główny trybu Od zera
nadal jest nakładany automatycznie (interfejs informuje o tym przed uruchomieniem).
Rekomendacje doradcy, reorganizacja i warianty alternatywne zachowują dotychczasowe
warunki ręcznego zastosowania.

Testy regresji obejmują wybór zadania, konfigurację mobilną, przekazywanie
parametrów do API, fokus i przejście konfiguracja–wynik oraz szerokości raportu.
