import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_UI_THEME = "broken-ranks";
const themesDirectory = fileURLToPath(new URL("../src/styles/themes/", import.meta.url));

/** Resolves an installed build-time theme without accepting arbitrary paths. */
export function resolveUiTheme(name = DEFAULT_UI_THEME, directory = themesDirectory) {
    if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name))
        throw new Error(`Invalid UI theme name: ${name}`);
    const theme = join(directory, name);
    if (!existsSync(join(theme, "styles", "base.css")))
        throw new Error(`UI theme "${name}" is not installed in src/styles/themes.`);
    return theme;
}
