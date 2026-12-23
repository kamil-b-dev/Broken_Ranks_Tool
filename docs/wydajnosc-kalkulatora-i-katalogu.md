# Wydajność kalkulatora, planera i katalogu

Eksperyment oparty na `dev` (`311aac4f`). Nie zmienia reguł gry, wzorów,
zaokrągleń, limitów wyszukiwania, API ani sposobu zapisu buildów.

## Zmiany

- Walidacja drifów kompiluje wyrażenie dla nazwy wbudowanego drifa raz i
  stosuje je wyłącznie do epików oraz setów. Pozostałe warunki walidacji są
  nadal wykonywane.
- Odczyt poziomu gwiazdek nie tworzy za każdym razem kopii tablicy enum.
  Walidacja statystyk sprawdza klasyfikację specjalną tylko wówczas, gdy
  liczba nie jest poprawną całkowitą statystyką bazową.
- Parser wartości katalogowych pamięta maksymalnie 256 krótkich,
  poprawnych wartości `BigDecimal`. Kolizje zastępują zapis, zamiast
  zmieniać interpretację liczby. Błędy nadal zawierają nazwę bieżącego pola.
- Frontend leniwie indeksuje po ID tylko migawki niezmiennego katalogu
  załadowane z API; tymczasowe listy dalej używają zwykłego wyszukiwania.
  Porównanie ID po konwersji do tekstu i pierwszeństwo pierwszego dopasowania
  są zachowane.

## Pomiar lokalny

Java 21, ta sama maszyna i konfiguracja JVM (256–1200 MiB), bez profilera
podczas pomiaru A/B. Jeden rozgrzewkowy przebieg wyłączono z każdej serii.

| Operacja | Mediana przed | Mediana po | Próby po rozgrzewce |
| --- | ---: | ---: | ---: |
| Kalkulator, pełny build maga 140 | 17,85 ms | 15,74 ms | 15 |
| Planer, zbalansowana ścieżka do maga 140 | 2,271 s | 1,707 s | 4 |

Porównano 16 pełnych odpowiedzi kalkulatora i 5 pełnych odpowiedzi planera.
Wartości, wyposażenie, etapy i liczba ocenionych kandydatów pozostały takie
same. Pominięto jedynie czas pracy oraz kolejność elementów zbioru
`orbBonusTypes` (zmieniała się już między uruchomieniami tego samego kodu).

Mikropomiar JS na odpowiedzi rzeczywistego katalogu (174 przedmioty,
120 drifów, 104 orby) i 1226 odczytach ID ze ścieżki planera, powtórzonych
500 razy: mediana ~470 ms przed i ~26 ms po, po utworzeniu indeksu.
To pomiar samego wyszukiwania, nie całego renderowania ani aplikacji.

Wyniki są lokalnym pomiarem reprezentatywnego buildu, nie gwarancją czasu
odpowiedzi dla każdego buildu, urządzenia lub obciążenia produkcji.
