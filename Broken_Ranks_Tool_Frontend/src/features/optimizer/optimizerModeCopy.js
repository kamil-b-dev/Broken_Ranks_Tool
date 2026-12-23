// Presentation copy only: mode selection and request construction remain in existing model code.
export const OPTIMIZER_MODE_COPY = {
    BUILD_FROM_SCRATCH: "Dobierz drify od nowa do wybranych celów.",
    SIMPLE: "Wybierz profil profesji i najważniejsze preferencje.",
    ADVANCED: "Ustaw własne cele, priorytety i ograniczenia drifów.",
    ADVISOR: "Sprawdź, co warto zmienić w aktualnym buildzie.",
    REORGANIZE: "Rozmieść ponownie posiadane kamienie i wyposażenie.",
};

// These warnings describe the existing application behavior. They do not decide whether a result is applied.
export const optimizerRunHint = ({ mode, backpackOnly = false, priorityCount }) => {
    if (priorityCount === 0) return "Dodaj przynajmniej jeden cel, aby uruchomić optymalizację.";
    if (mode === "ADVISOR") return "Doradca nie zmienia buildu, dopóki nie zastosujesz propozycji.";
    if (mode === "REORGANIZE" || backpackOnly)
        return "Poprawny wynik może automatycznie zmienić roboczy build i plecak.";
    return "Poprawny wynik główny jest zakładany automatycznie. Warianty alternatywne stosujesz ręcznie.";
};
