import {
    mkdtempSync,
    mkdirSync,
    rmSync,
    writeFileSync,
    readdirSync,
    readFileSync,
    existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_UI_THEME, resolveUiTheme } from "../../scripts/ui-theme.mjs";

const source = fileURLToPath(new URL("../", import.meta.url));
let temporary;
afterEach(() => {
    if (temporary) rmSync(temporary, { recursive: true, force: true });
    temporary = undefined;
});

function stylesIn(directory) {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const path = join(directory, entry.name);
        if (entry.isDirectory())
            return path === join(source, "styles", "themes") ? [] : stylesIn(path);
        return entry.name.endsWith(".css") ? [path] : [];
    });
}

describe("UI themes", () => {
    it("resolves the default and separately installed themes", () => {
        expect(DEFAULT_UI_THEME).toBe("broken-ranks");
        expect(existsSync(join(resolveUiTheme(), "styles", "base.css"))).toBe(true);
        temporary = mkdtempSync(join(tmpdir(), "brt-theme-"));
        mkdirSync(join(temporary, "night", "styles"), { recursive: true });
        writeFileSync(join(temporary, "night", "styles", "base.css"), "");
        expect(resolveUiTheme("night", temporary)).toBe(join(temporary, "night"));
    });

    it("rejects invalid names and missing themes", () => {
        expect(() => resolveUiTheme("../broken-ranks")).toThrow("Invalid UI theme name");
        expect(() => resolveUiTheme("missing-theme")).toThrow("is not installed");
    });

    it("keeps every structural stylesheet's theme import available", () => {
        const theme = resolveUiTheme();
        for (const file of stylesIn(source)) {
            const css = readFileSync(file, "utf8");
            for (const match of css.matchAll(/@import\s+["']@theme\/([^"']+)["']/g)) {
                expect(existsSync(join(theme, match[1])), relative(source, file)).toBe(true);
            }
        }
    });
    it("keeps literal colors in the theme, not in layout stylesheets", () => {
        for (const file of stylesIn(source)) {
            const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
            expect(css, relative(source, file)).not.toMatch(
                /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i
            );
        }
    });

    it("resolves every theme asset and exposes shared typography and palette tokens", () => {
        const theme = resolveUiTheme();
        const tokens = readFileSync(join(theme, "styles", "tokens.css"), "utf8");
        expect(tokens).toContain("--theme-font:");
        expect(tokens).toContain("--theme-gold-bright:");
        expect(tokens).toContain("--color-purple-400:");
        for (const file of stylesIn(theme)) {
            const css = readFileSync(file, "utf8");
            for (const match of css.matchAll(/@assets\/([^"')]+)/g))
                expect(existsSync(join(source, "assets", match[1])), relative(theme, file)).toBe(
                    true
                );
        }
    });
});
