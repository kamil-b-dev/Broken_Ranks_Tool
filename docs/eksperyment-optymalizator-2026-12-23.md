# Eksperyment jakości przeszukiwania drifów

Gałąź eksperymentalna od `dev`, bez zmian reguł gry, kalkulatora, kontraktu API, UI i konfiguracji produkcji.

## Mechanizm

- W tworzeniu z katalogu mniejszy rozmiar można pominąć, gdy większy jest dopuszczalny w tym samym przedmiocie i daje co najmniej tak dobry bonus na każdym wspólnym poziomie. Pojemność wynika z poziomu i bazowej mocy moda, nie rozmiaru. Przy jawnych zakresach rozmiaru oraz w trybach korzystających z posiadanych kamieni zachowujemy dotychczasowe możliwości.
- Maksymalizacja rozważa dopuszczalne szablony danego moda, w tym zmianę rozmiaru/poziomu kamienia już w gnieździe, zamiast zawsze brać pierwszy wpis katalogu.
- W złożonych przypadkach endgame (co najmniej osiem optymalizowalnych przedmiotów i cztery cele procentowe/maksymalizowane) dodatkowy deterministyczny, ograniczony budżetem etap przechodzi przez skoordynowane zamiany i ponowny podział pojemności. Stan przejściowy może nie spełniać progów. Publikowany kandydat musi spełniać twarde ograniczenia, przejść walidację, a jego jakość musi być lepsza według istniejącego komparatora opartego na kalkulatorze. Dotychczasowy najlepszy stan nie jest odrzucany na rzecz gorszego. Nie jest to dowód globalnego optimum.

## Przypadek regresyjny

`OptimizationBalancedTargetsTests` używa katalogowego wyposażenia Maga Ognia 140 i celów zainspirowanych publicznym [buildem Jagerek](https://brokenpedia.com/build-calculator/build/5675). W teście nie przekazujemy rozmieszczenia kamieni ani blokad i nie wymuszamy konkretnych gniazd. Oceniana jest wyłącznie jakość obliczonego buildu.

Przed eksperymentem na tym samym żądaniu maksymalizacji Abaf wynosił 93,96%; pozostałe cele były spełnione w granicach istniejącej tolerancji. Po zmianie test wymaga co najmniej 99,25% Abafa i spełnienia pozostałych celów. Wynik dodatkowo porównywany jest z niezależnym wywołaniem kalkulatora. Osobny test sprawdza blokadę kamienia i wymaganie mniejszego rozmiaru.

Nie należy utożsamiać tej konfiguracji z uniwersalnym najlepszym buildem Maga Ognia ani używać jej jako wzorca w kodzie produkcyjnym. Osiągalny wynik sprawdza jakość przeszukiwania, a cele nadal wybiera gracz.
