# Backend

API Spring Boot 4 uruchamiane na Javie 21. Spring Framework, Jackson 3, Hibernate i Tomcat korzystają ze spójnych wersji zarządzanych przez BOM Spring Boot.

Pakiety najwyższego poziomu odpowiadają funkcjom i kierunkowi zależności:

- `catalog` — publiczny odczyt katalogu i DTO inicjalizujące frontend,
- `equipment` — reguły domenowe, walidacja i kalkulator statystyk,
- `optimization` — doradca oraz silnik optymalizacji,
- `progressionpath` — automatyczna ścieżka od poziomu 1 do wskazanego celu,
  z planem przedmiotów oraz przeniesień i ulepszeń konkretnych sztuk kamieni,
- `core` — konfiguracja i współdzielona infrastruktura HTTP.

W silniku reorganizacji `OwnedDrifSearch` odpowiada za przeszukiwanie, kolejność i wybór kandydatów, natomiast `OwnedDrifConstraints` za kontrolę zasobów, pojemności, blokad, ochrony modyfikatorów i poprawności wyniku. Oba korzystają z tych samych reguł domeny sprzętu oraz kalkulatora. `ProgressionTargetPlanningService` koordynuje walidację, projekcję etapów wstecz i odtworzenie operacji do przodu w jednej sesji katalogu.

`POST /api/progression-path/plan` przyjmuje profesję, poziom i wyposażenie docelowe
oraz opcjonalne sloty biżuterii zarezerwowane jako „res”. Planner generuje etapy
przedmiotów i wcześniejsze konfiguracje drifów oraz orbów. Przejście epik → legenda
uwzględnia wymagane 9★ epika i reset do 1★ legendy. Wynik sprawdza wspólnym
kalkulatorem i odtwarzaniem tożsamości zasobów; nie obniża poziomu ani rozmiaru
kamieni. Nie deklaruje optimum ani wyceny ekonomicznej. Endpoint współdzieli limit kosztownych
obliczeń z optymalizatorem. Szczegóły opisuje [ścieżka rozwoju](../docs/sciezka-rozwoju.md).

Lokalny profil czyta wersjonowany katalog z `database/catalog/broken_ranks.db`.
Zasady jego aktualizacji opisuje `database/README.md`.

Po zmianie DTO uruchom backend ponownie. Odświeżenie Vite aktualizuje frontend,
ale działająca JVM zachowuje wcześniej wczytane klasy. Starszy backend odrzuci
nowe pola żądania, np. `balanceStats` i `minItemLevelGap`, jako `MALFORMED_JSON`.
Nie wyłączaj ścisłej walidacji nieznanych pól w celu obejścia różnicy wersji.

```powershell
./mvnw spring-boot:run
./mvnw clean verify
```

Podczas pracy nad jednym obszarem uruchamiaj jego testy bez `clean`, aby Maven
mógł zachować skompilowane klasy:

```powershell
./mvnw "-Dtest=ReorganizationTaskPreflightTests,ReorganizationTaskTests" test
./mvnw "-Dtest=AbuseProtectionFilterTests,RequestRateLimiterTests" test
```

Takie uruchomienie nie zastępuje `clean verify` przed pełną weryfikacją pokrycia.
JaCoCo dopisuje wykonania do lokalnego pliku, więc raport po wybranych testach
może zawierać dane z wcześniejszych uruchomień.

Testy Maven domyślnie nie wypisują SQL. W testach bez własnego nadpisania można
włączyć go diagnostycznie przez `-Dspring.jpa.show-sql=true`. Wspólne ustawienie pozwala zwykłym testom
`@SpringBootTest` korzystać z tego samego kontekstu zamiast tworzyć osobny
wyłącznie dla wyciszenia SQL.
