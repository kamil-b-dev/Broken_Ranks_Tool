# Kopia postępu ścieżki rozwoju

Przycisk **Pobierz projekt** zapisuje konfigurację ścieżki oraz postęp (poziom gracza, wykonane etapy i przygotowane zakupy), jeżeli zapisany postęp odpowiada bieżącym danym wejściowym. Plik zachowuje format projektu v3, rozszerzony o opcjonalne pole `progress`. Dotychczasowe pliki v1–v3 nadal można wczytywać.

1. Wybierz **Wczytaj projekt** i wskaż plik JSON.
2. Wygeneruj plan. Aplikacja sprawdzi zgodność danych wejściowych i wyliczonego skrótu instrukcji. Oznaczenia i poziom z pliku zostaną przywrócone tylko dla zgodnego planu; zmiana instrukcji wymaga ponownego oznaczenia etapów.
3. Wybierz **Zapisz przywrócony postęp**, aby utrwalić wynik w tej przeglądarce. Przed zapisem aplikacja zachowa kopię bajtów poprzedniego lokalnego checkpointu pod kluczem odzyskiwania. Jeśli brakuje miejsca, poprzedni zapis pozostanie bez zmian. Zmiany w wyświetlonym importowanym planie można przed zapisaniem pobrać ponownie do pliku.

Nie przenoś samych oznaczeń między niezgodnymi planami. Kopia projektu nie obejmuje biblioteki buildów ani archiwum analiz: są to oddzielne obszary danych.
