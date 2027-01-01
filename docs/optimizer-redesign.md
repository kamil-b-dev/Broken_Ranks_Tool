# Warsztat drifów — przebudowa UX

Gałąź `optimizer-redesign` rozwija `ui-redesign` i zachowuje stylistykę Broken Ranks Tool:
ciemne tło, złote akcenty, prostokątne obramowania i czytelną hierarchię.

## Przepływ

1. **Od zera** — własne cele, priorytety i limity. Dawny wybór trybu prostego
   usunięto z interfejsu; wczytane stare ustawienia są migrowane do edytowalnych
   celów, a nie do nowego presetu profesji. Publiczny kontrakt API zachowuje
   dotychczasową obsługę starszych żądań.
2. **Doradca** — cel poprawy aktualnego buildu, strategia i ochrona wybranych
   parametrów, następnie zakres dopuszczalnych zmian.
3. **Reorganizacja** — ulepszenie, wstawienie drifa lub zwolnienie miejsca z
   wykorzystaniem posiadanego ekwipunku.

Każde zadanie prowadzi od celu, przez ograniczenia, do uruchomienia i raportu.
Na desktopie kompaktowy pasek zadania, podsumowania buildu i uruchomienia
zostawia miejsce na równoczesny podgląd celów, ustawień i raportu. Przy szerokości
od 1280 px są trzy kolumny; od 1024 px cele i raport są obok siebie, z ustawieniami
poniżej celów. Blokady są domyślnie rozwinięte na desktopie, ale można je zwinąć;
stan rozwinięcia nie resetuje się przy zmianie zadania.
Długa lista priorytetów ma własne przewijanie, z paskiem narzędzi na zewnątrz.
Na telefonie blokady i dopuszczalne zmiany można rozwinąć bez opuszczania
konfiguracji; wynik pozostaje osobnym widokiem. Każdy z trzech trybów ma
spójny, dekoracyjny emblemat SVG bez dodatkowego pobierania grafik. Poprzednie adresy sekcji
mobilnych nadal działają. Dłuższy raport lub lista przedmiotów mogą wymagać
przewijania, lecz nie trzeba zmieniać widoku, aby porównać ustawienia i rezultat.

## Hierarchia informacji

Pasek źródła i uruchomienia ma drugorzędną formę; nie powtarza czasu ostatnich
obliczeń ani numeracji etapów. Komunikat o automatycznym nakładaniu wyniku lub
konieczności ręcznego zastosowania pozostaje widoczny przy głównej akcji.
Wybrana statystyka, waga priorytetu i osiągnięta wartość mają większy kontrast
i rozmiar. Raport pokazuje cel obok wyniku oraz licznik osiągniętych celów
wyliczony z istniejących statusów prezentacji (także po zmianie wariantu).
Liczba kamieni, brak kary i informacje techniczne pozostają dostępne; status
osiągnięcia celu jest oznaczony tekstem, symbolem i kolorem.
Powtarzające się tytuły sekcji nie zajmują drugiego wiersza, ale zachowują
nazwy dostępne dla czytników ekranu. Pomoc blokad pozostaje bezpośrednio
obok ich przełącznika; zerowa kara i opis wariantu głównego nie obciążają
widoku. Opisy trzech zadań są skrócone, a ostrzeżenia związane z działaniem
optymalizatora nadal widoczne.
Pasek uruchomienia nie powtarza liczby wybranych celów ani nazwy trybu;
gdy celów brakuje, przycisk pozostaje nieaktywny i wyjaśnia powód.
Lista blokad pomija puste, niezablokowane sloty oraz puste gniazda, które
nie mają akcji. Przedmioty bez drifów nadal można blokować jako całość,
a pozycje z istniejącymi blokadami pozostają widoczne. Indeksy gniazd
przekazywane do modelu są zachowane. Pusty raport pokazuje pojedynczy
komunikat o braku wyniku.

## Doradca: układ decyzji i rekomendacji

Doradca ma szerszą kolumnę wyniku niż pozostałe zadania. Główny cel,
oczekiwany efekt i strategia są przed tabelą chronionych modyfikatorów;
wspólny nagłówek dopuszczalnego spadku zastępuje powtarzane etykiety.
Dopuszczalne działania i limity wyszukiwania pozostają obok.
Po komunikacie o wyniku widać propozycję wraz z poprawą, uporządkowany
plan działań, porównanie wartości statystyk oraz ocenę realizacji celów.
Dopiero po tym przeglądzie dostępny jest przycisk ręcznego zastosowania
wybranego wariantu. To zmiana prezentacji, a nie kolejności działań
wyznaczonych przez solver ani zasad ich stosowania.

## Reorganizacja: operacja, ograniczenia i instrukcja

Na desktopie trzy operacje i ich pola pozostają w lewej kolumnie, a limit
przełożeń, odkładanie do plecaka, ochrona modyfikatorów i blokady są
widoczne równocześnie w środkowej kolumnie. Na telefonie zaawansowane
ograniczenia pozostają rozwijane. W zadaniu zwalniania miejsca osobno
widać wolne gniazda i wolną pojemność.
Raport pokazuje potwierdzone kroki w kolejności z istniejącego modelu,
z wyraźnym rodzajem działania, kamieniem oraz miejscem źródłowym i
docelowym. Przed instrukcją nadal pojawia się ostrzeżenie o wymaganej
dodatkowej pojemności plecaka lub braku potwierdzonej sekwencji.
Pojemności i statystyki porównują wartości przed i po; cofnięcie jest
obok instrukcji, z dotychczasową blokadą przy ryzyku nadpisania zmian.

## Materiały wizualne reorganizacji

Trzy operacje wykorzystują istniejące zoptymalizowane tekstury z `src/assets/ui`:
`hammered-black-iron-texture.webp` (ulepszanie: ciepłe złoto),
`panel-oxblood-texture.webp` (wstawianie: stonowana czerwień i miedź)
i `dark-basalt-texture.webp` (zwalnianie miejsca: chłodna stal).
Materiał wyróżnia aktywną operację, formularz, ograniczenia i instrukcję
wyniku, ale nie zastępuje czytelnych etykiet ani kolorów ostrzeżeń.
Raport wykorzystuje zadanie zapisane wraz z wynikiem, a nie aktualnie
wybraną kartę. Brak nowych plików graficznych; nieaktywne karty nie
wymagają pobierania własnej tekstury.

## Granice zmian

Nie zmieniono algorytmów optymalizacji, API, modelu danych ani formatu zapisów.
Zachowano blokady, priorytety, anulowanie, historię, archiwum, ponowne nakładanie
wyników i istniejące zasady bezpieczeństwa. Poprawny wynik główny trybu Od zera
nadal jest nakładany automatycznie (interfejs informuje o tym przed uruchomieniem).
Rekomendacje doradcy, reorganizacja i warianty alternatywne zachowują dotychczasowe
warunki ręcznego zastosowania.

Testy regresji obejmują wybór zadania, konfigurację mobilną, przekazywanie
parametrów do API, fokus i przejście konfiguracja–wynik oraz szerokości raportu.
