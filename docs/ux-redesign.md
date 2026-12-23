# Redesign UX Broken Ranks Tool

Gałąź `ui-redesign` jest oddzielona od bieżącego procesu wydawania `dev → master`. Nie zawiera migracji bazy danych, zmian kontraktu API ani modyfikacji algorytmów. Po zatwierdzeniu poprawek na `dev` synchronizujemy zmiany w tę gałąź przed kolejnym etapem. Nie wdrażamy bez wspólnej akceptacji.

## Punkt odniesienia

Przegląd istniejącego UI: ekran startowy nie tłumaczy różnicy między zadaniami ani nie prowadzi do optymalizacji; w kreatorze użytkownik od razu widzi naraz rozbudowane pola i wiele prawie jednakowo ważnych opcji; na telefonie lista dwunastu slotów jest długa, a zakładki w układzie 3+1 zajmują dodatkowy wiersz; tryby optymalizatora mają same nazwy bez wyjaśnienia, kiedy użyć każdego; planer prezentuje wszystkie parametry przed wyborem celu i punktu startowego. Mocne strony do zachowania: kalkulator, rzeczywiste statystyki, możliwość importu istniejącego buildu z pliku, zapisy lokalne i historia, elastyczne tryby zaawansowane, rozdzielone prezentacje mobilna i desktopowa, motyw fantasy i oryginalne istniejące ikony.

## Kierunek

- **Najpierw zadanie, potem ustawienia.** Start: kontynuuj lub utwórz build, importuj, optymalizuj, zaplanuj rozwój. Krótkie opisy efektów zamiast samej nazwy narzędzia. Powrót do zapisanych buildów i kopii zapasowych jest zawsze czytelny.
- **Warstwy informacji.** Pokazuj najpierw to, co potrzebne do wykonania zadania. Zaawansowane ograniczenia, szczegóły wszystkich akcji, tabele i opcje pozostają dostępne. Nie zmieniaj domyślnych reguł gry bez odrębnej decyzji.
- **Jedna wyraźna akcja na etap.** Przycisk do następnego kroku nie powinien wyglądać jak kilkanaście alternatywnych opcji. Na desktopie utrzymać gęsty widok porównawczy dla doświadczonych graczy, bez rozciągania pól na pełną szerokość tylko dlatego, że jest miejsce.
- **Wyrazisty dark fantasy.** Istniejące ikony oraz ilustracja jako nastrój; ciemne kute materiały, ostre krawędzie i prostokątna geometria bez zaokrąglonych boxów, jasny tekst, złoty akcent aktywnego elementu. Zachować rozpoznawalny klimat Broken Ranks, nie upodabniać go do generycznych paneli SaaS. Używać ornamentu celowo i nie chować tekstu w fakturze. Interaktywne elementy z widocznym focusem, co najmniej 44 px tam, gdzie możliwe, nie sygnalizować stanu wyłącznie kolorem. Na telefonie sprawdzić realne szerokości 320, 390 i 430 px.

## Podział odpowiedzialności

| Frontend | Backend |
|---|---|
| układ ekranów, dostępność, kolejność i progresywne ujawnianie opcji, teksty i tłumaczenia | reguły gry, autorytatywna walidacja żądań, ograniczenia i dane katalogowe |
| nawigacja, lokalne zapisy, zarządzanie niezatwierdzonymi formularzami i stanem widoku | kalkulator, optymalizator i planer, wyszukiwanie i ocena wariantów |
| prezentacja danych z aktualnych kontraktów API, istniejące akcje i hooki | odpowiedzi API, źródła statystyk i statusy wyników |

Nie duplikować formuł, zasad pojemności i priorytetów w komponentach prezentacyjnych. Nie wolno generować „lepszych” statystyk w komponentach. Istniejące walidacje wejścia i przekształcenia domenowe frontendu pozostają w oddzielonych modułach; ewentualne przenoszenie ich na backend należy traktować jako osobny projekt integracyjny z testami. Nowe widoki korzystają z istniejących hooków, DTO, reguł katalogu i funkcji zapisu. Brak zmian kluczy localStorage i formatów exportu.

## Kolejność

1. **Start i wspólna nawigacja**: wyraźna hierarchia z czterema zadaniami i ostatnimi buildami (pierwszy wdrażany etap). Poprawa czytelności mobilnego kreatora, układ zwarty i opisy trybów optymalizatora.
2. **Kreator**: szczegółowa reorganizacja slotów, prostsze szukanie przedmiotu, zachowanie dostępnych filtrów, jasne podsumowanie przedmiotu przed wyborem, szybki dostęp do zbiorczych statystyk i następnych akcji. Na desktopie katalog, aktywny slot i podsumowanie w jednym czytelnym widoku.
3. **Optymalizator**: wejście „co chcesz osiągnąć?”, źródło buildu, dobór trybu, cele i opcjonalne blokady, obliczanie, wynik z różnicami przed/po i możliwością jawnego zastosowania. Nie zamieniać automatycznie zakresu istniejących trybów.
4. **Planer rozwoju**: najpierw „co masz?” i „do czego dążysz?”, potem opcjonalne ograniczenia; po obliczeniu najbliższa czynność, lista zakupów/ulepszeń/przeniesień i pełna oś czasu. Oznaczenia postępu i eksport zachowują aktualne kontrakty.
5. **Biblioteka**: czytelna lista i wyszukiwanie, wyraźne akcje otwarcia, porównania, eksportu i kopii. Zachowanie limitów, historii i ochrony danych lokalnych.

Etapy 2–5 wymagają iteracji z użytkownikiem. Kryterium akceptacji: mniej kroków do wykonania kluczowego zadania, brak obcięcia tekstu i poziomego scrolla przy szerokości mobilnej, właściwa semantyka i alternatywne ścieżki klawiaturowe, działające istniejące testy. Pełny przebieg testów frontendu i budżet rozmiaru; przeglądarkowy test realnej nawigacji z danymi testowymi. Nie wypuścić nowego UI kosztem poprawności obliczeń.

## Drugi etap – przebudowane przepływy

- **Kreator:** układ ekwipunek / aktywny slot / katalog na desktopie, szybki skok do statystyk, bezpośredni wybór przedmiotu i osobny katalog z wyszukiwaniem oraz filtrami. Po przeglądzie usunięto dodatkowe okno „Szukaj i porównaj przedmioty” na desktopie oraz panel podglądu wymiany na obu urządzeniach, zachowując normalny wybór przedmiotu na komputerze i telefonie. Na telefonie poprzedni/następny slot i powrót do wyposażenia bez ponownego otwierania listy.
- **Optymalizator:** cel zadania, opis trybu i źródło buildu, widoczne cele i opcjonalne blokady, czytelna akcja uruchomienia, raport i porównanie wariantów. Wynik główny nadal aktualizuje roboczy build tak jak dotąd — informujemy o tym przed uruchomieniem; warianty i propozycje doradcy nadal wymagają jawnego zastosowania. Nie zmieniono zasad optymalizacji ani jej działania.
- **Planer rozwoju:** najpierw cel i punkt startowy; dodatkowe ustawienia można rozwinąć bez utraty wartości. Raport wyróżnia najbliższy etap, przygotowania i operacje na kamieniach, skrót zakupów oraz pełną oś czasu. Obecne zasady zapisu i eksportu pozostają nietknięte.
- **Biblioteka:** wyszukiwanie po nazwie, tagach i notatkach, sortowanie, licznik i nawigacja porównania, łatwy dostęp do kopii zapasowej, rozróżnienie otwarcia/eksportu i działań zmieniających zapis. Archiwum wyników: filtr trybu, otwieranie wyniku i anulowanie usunięcia. Brak zmian formatu danych.
- **Wspólne elementy:** pasek desktopowy zawija się bez przewijania narzędzi w poziomie, zachowany herb i istniejące ikony; na telefonie kanciaste panele i czytelne akcje. Przycisk zadania ekranu startowego ma dostępny opis, a cała jego powierzchnia pozostaje klikalna.

Przyszłe poprawki: przegląd z rzeczywistymi graczami na ich zapisanych buildach i urządzeniach, nie zmiana algorytmów. Przed jakimkolwiek scaleniem do `dev` należy zsynchronizować zaakceptowane poprawki bezpieczeństwa i regresji, uruchomić cały CI z nowych wspólnych źródeł i zweryfikować wynik z właścicielem.
