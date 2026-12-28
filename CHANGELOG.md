# Changelog

Zmiany w Broken Ranks Tool. Wersją bazową 1.0.0 jest aktualny stan gałęzi `master` (`e401b4b`).
Wersja 1.1.0 jest rozwijana na `dev2` i pozostaje niewydana do czasu przeglądu i akceptacji.

## [1.1.0] — niewydana

### Interfejs i wygoda obsługi

- Przebudowano stronę startową oraz nawigację na komputerze i telefonie. Najważniejsze zadania są łatwiejsze do odnalezienia.
- Uporządkowano kreator ekwipunku: wyszukiwanie i filtrowanie w katalogu, szybszy dostęp do aktywnego slotu i podsumowania buildu. Usunięto dodatkowy przycisk wyszukiwania i porównania w edytorze desktopowym; usunięto również oddzielny podgląd wymiany na komputerze i telefonie. Zwykły wybór przedmiotu i katalog pozostają dostępne.
- Usunięto nadmiarowe przyciski przewijania między sekcjami oraz powrotu do kreatora. Zachowano właściwą nawigację mobilną.
- Wyniki statystyk mają subtelne linie nad i pod każdym wierszem, w kolorach kategorii.
- Przebudowano warsztat drifów wokół trzech zadań: **Od zera**, **Doradca** i **Reorganizacja**. Na komputerze cele, ustawienia i wynik można porównywać obok siebie; na telefonie konfiguracja i raport mają czytelne osobne widoki.
- Nazwy modyfikatorów mają wspólne kolory na komputerze i telefonie: ofensywne czerwone, defensywne niebieskie, użytkowe zielone.
- Wyróżniono priorytety, wartości docelowe i osiągnięte wyniki, ograniczono powtarzające się opisy i mało istotne informacje. Blokady i zaawansowane ustawienia pozostają dostępne.
- Lista priorytetów i limitów przewija się we własnym obszarze, gdy jest długa; pasek narzędzi pozostaje poza przewijaniem. Działa również z klawiaturą i na telefonie. Na szerokim desktopie obie listy (bonusy i priorytety) dopasowują się do wysokości kolumny ustawień i blokad.
- Dodano trzy lekkie, autorskie ikony wektorowe warsztatu drifów i ujednolicono typografię wszystkich obszarów z krojem oraz domyślnym złotym kolorem tekstu używanym w ekwipunku. Zachowano kolory kategorii, ostrzeżeń i błędów.
- Uporządkowano raport Doradcy: widoczna propozycja, plan działań, porównanie statystyk, ochrona parametrów i jawne zastosowanie rekomendacji.
- Rozróżniono operacje reorganizacji (ulepszanie, wstawianie, zwalnianie miejsca), wykorzystując istniejące tekstury. Instrukcje zmian wyraźniej pokazują źródło, cel, zużycie pojemności i efekt przed/po.
- Uproszczono planer rozwoju: wybór punktu startowego i celu przed szczegółowymi ustawieniami; wyeksponowano następny etap, zakupy, ulepszenia i przeniesienia.
- Dodano wygodniejsze wyszukiwanie i sortowanie biblioteki buildów oraz filtrowanie archiwum wyników.
- Zachowano oryginalną stylistykę ciemnych materiałów, ostrych krawędzi i złotych akcentów oraz dotychczasowe zasady stosowania wyników optymalizacji.

### Optymalizacja drifów

- W tworzeniu układu z katalogu pomijane są mniejsze rozmiary drifów, jeśli większy rozmiar mieści się w przedmiocie i daje co najmniej tak dobry bonus na każdym wspólnym poziomie. Jawne ograniczenia rozmiaru oraz tryby korzystające z posiadanych kamieni są zachowane.
- Maksymalizacja rozważa więcej dopuszczalnych kombinacji poziomu i rozmiaru kamieni.
- Dla złożonych buildów dodano ograniczony budżetem etap skoordynowanych zamian i ponownego podziału pojemności. Wynik nadal podlega walidacji i ocenie według ustalonych przez gracza celów.
- W teście Maga Ognia 140 wzorowanym na publicznym buildzie osiągnięto 99,25% Abafa zamiast 93,96% oraz wszystkie pozostałe cele tego testu, bez wymuszania rozmieszczenia drifów.
- Nie zmieniono reguł gry, wzorów kalkulatora ani formatu żądań optymalizatora. Algorytm pozostaje heurystyczny; nie gwarantuje globalnie optymalnego rozwiązania.
- Usunięto z interfejsu tryb prosty. Tworzenie od zera odbywa się według jawnie edytowalnych priorytetów i limitów. Import dawnych ustawień zachowuje zapisane własne cele oraz dane profilu; jeżeli brak własnych celów, proponuje ich migrację do zwykłych priorytetów. Dawne miękkie preferencje ilościowe nie mają dokładnego odpowiednika, dlatego migracja informuje o konieczności przeglądu limitów. Zachowano obsługę starszego kontraktu API.

### Zapisy i kopie zapasowe

- Projekt ścieżki rozwoju może obejmować poziom gracza, wykonane etapy i przygotowane zakupy. Przywracanie postępu wymaga zgodności wygenerowanego planu; dotychczasowe pliki projektów nadal działają.
- Dodano import pojedynczych wyników oraz eksport i import całego archiwum wyników optymalizatora, z pomijaniem identycznych duplikatów i ochroną istniejących zapisów.
- Poprawiono rozstrzyganie konfliktów nazw buildów bez względu na wielkość liter oraz spójność limitu zapisów na komputerze.
- Dane gracza nadal pozostają lokalne w przeglądarce. Nie zmieniono istniejącego formatu eksportu buildów.

### Wydajność

- Ograniczono kopiowanie stanów, tworzenie kluczy pamięci podręcznej oraz alokacje przy agregacji metryk optymalizatora.
- Zmniejszono koszty powtarzanej walidacji i parsowania wartości katalogowych; wyszukiwanie przedmiotów, drifów i orbów według ID korzysta z leniwego indeksu dla niezmiennego katalogu.
- W lokalnych pomiarach tego samego buildu mediana czasu zbalansowanej ścieżki rozwoju spadła z 2,271 s do 1,707 s, a kalkulacji z 17,85 ms do 15,74 ms. Wyniki obliczeń i etapy planera pozostały zgodne.
- Przyspieszenie samego etapu wyszukiwania optymalizatora względem wcześniejszej wersji eksperymentu nie zmieniło wyników ani budżetów poszukiwań. Pomiary nie są gwarancją czasu na produkcji.

### Poprawki i utrzymanie

- Uporządkowano odpowiedzialności formularzy reorganizacji, planera, konfiguracji optymalizatora, walidacji importu buildów oraz wyszukiwania po posiadanych drifach. Bez zmiany kontraktów API, formatów zapisów ani algorytmów.

- Poprawiono obsługę zarezerwowanych slotów i aktualnego wyposażenia jako punktu startowego planera.
- Zachowano znaczniki historii w zagnieżdżonych widokach mobilnych oraz poprawiono semantykę przełączników blokad.
- Zaktualizowano zależności bezpieczeństwa, w tym Spring Boot, Tomcat, biblioteki npm i pakiety obrazu systemowego.
- Usprawniono obsługę chwilowych błędów API GitHub w monitoringu produkcji.
- Rozszerzono kontrolę kontenera przed promocją zmian na `master`; dodano testy regresji optymalizatora, zapisów, planera i interfejsu.

### Status przed wydaniem

- Wersja integracyjna (`cd7700d`) przeszła lokalnie 919 testów backendu, 1106 testów frontendu, kontrakty API oraz sześć scenariuszy przeglądarkowych.
- Nowy interfejs wymaga przeglądu właściciela. W eksperymencie Łucznika 12/12 algorytm znalazł układ z większą wartością obronną, kosztem części ofensywy względem 1.0; ten kompromis wymaga oceny przed wydaniem.
- Presety profesji zastępujące dawny tryb prosty oraz przyrostowe przeliczanie statystyk to osobne, przyszłe prace.

Szczegóły: [redesign UX](docs/ux-redesign.md), [warsztat drifów](docs/optimizer-redesign.md), [eksperyment optymalizatora](docs/eksperyment-optymalizator-2026-12-23.md), [wydajność kalkulatora i katalogu](docs/wydajnosc-kalkulatora-i-katalogu.md).

## [1.0.0] — wersja bazowa (`master`)

- Kreator ekwipunku i kalkulator statystyk.
- Automatyczny optymalizator drifów według kryteriów gracza, Doradca oraz reorganizacja posiadanego ekwipunku.
- Planer ścieżki rozwoju postaci, w tym start od aktualnego buildu i obowiązkowe etapy.
- Biblioteka buildów, porównania, wersje, notatki, kopie zapasowe, import i eksport oraz archiwum analiz.
- Obsługa komputerów i urządzeń mobilnych, polska i angielska wersja interfejsu.

[1.1.0]: https://github.com/kamil-b-dev/Broken_Ranks_Tool/compare/e401b4b...dev2
[1.0.0]: https://github.com/kamil-b-dev/Broken_Ranks_Tool/tree/e401b4b7b482caa673b4ace0a153302b77ed9cae
