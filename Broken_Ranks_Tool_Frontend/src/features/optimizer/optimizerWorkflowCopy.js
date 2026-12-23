// Presentation only. The existing optimizer settings/model remain the source of truth.
const WORKFLOWS = {
    BUILD_FROM_SCRATCH: {
        title: "Dobierz drify od zera",
        goal: "Zdefiniuj build, który chcesz uzyskać",
        description: "Wybierz gotowy profil profesji lub ustaw własne cele i priorytety.",
        options: "Zabezpiecz wyposażenie, które chcesz zachować.",
        result: "Porównaj osiągnięte wartości z celami i obejrzyj alternatywne warianty.",
    },
    ADVISOR: {
        title: "Popraw istniejący build",
        goal: "Wybierz, co chcesz poprawić",
        description:
            "Określ główny bonus, oczekiwany przyrost i statystyki, których nie chcesz stracić.",
        options: "Określ dozwolone działania, zakupy oraz elementy wyłączone z rekomendacji.",
        result: "Przeczytaj plan działań, porównaj zmiany i zdecyduj, czy zastosować rekomendację.",
    },
    REORGANIZE: {
        title: "Rozmieść posiadane drify",
        goal: "Wybierz operację na kamieniach",
        description:
            "Ulepsz, wstaw lub zwolnij miejsce, używając rzeczy z aktualnego ekwipunku i plecaka.",
        options: "Zablokuj przedmioty i drify, których nie wolno przenosić.",
        result: "Sprawdź kolejność przełożeń, zmiany statystyk oraz stan po reorganizacji.",
    },
};

export const optimizerWorkflow = (mode) => WORKFLOWS[mode] || WORKFLOWS.BUILD_FROM_SCRATCH;
