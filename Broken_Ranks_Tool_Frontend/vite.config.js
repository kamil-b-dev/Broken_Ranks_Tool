import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { configDefaults } from "vitest/config";
import { env } from "node:process";
import { fileURLToPath } from "node:url";
import { resolveUiTheme } from "./scripts/ui-theme.mjs";
import { mutationPlugin } from "./scripts/mutation-cases.mjs";
import { seoPagesPlugin } from "./scripts/seo-pages.mjs";

const domainTests = [
    "src/shared/domain/**/*.test.js",
    "src/shared/api/equipmentApi.test.js",
    "src/shared/api/openApiContract.test.js",
    "src/shared/i18n/translation.test.js",
    "src/features/builder/backpack/backpack*.test.js",
    "src/features/builder/builderWorkspaceDomain.test.js",
    "src/features/builder/character/characterDevelopmentDomain.test.js",
    "src/features/builder/gear-slot/gearSlotDomain.test.js",
    "src/features/builder/gear-slot/gearSlotPresentation.test.js",
    "src/features/builder/item-database/itemDatabaseDomain.test.js",
    "src/features/builder/item-database/itemDatabasePresentation.test.js",
    "src/test/uiTheme.test.js",
    "src/features/builder/stats-panel/statsPanelDomain.test.js",
    "src/features/builds/comparison/*.test.js",
    "src/features/builds/buildCompatibility.test.js",
    "src/features/builds/gameBuildFile.test.js",
    "src/features/optimizer/optimizerDomain.test.js",
    "src/features/optimizer/optimizerConfiguration.test.js",
    "src/features/optimizer/optimizerLabels.test.js",
    "src/features/optimizer/reorganization/reorganizationConfiguration.test.js",
    "src/features/optimizer/reorganization/reorganizationPreflight.test.js",
    "src/features/optimizer/reorganization/reorganizationReportData.test.js",
    "src/features/optimizer/reorganization/reorganizationSequence.test.js",
    "src/features/optimizer/equipmentOptimizationRequest.test.js",
    "src/features/optimizer/advisor/advisorBuildSignature.test.js",
    "src/features/optimizer/advisor/advisorConfiguration.test.js",
    "src/features/optimizer/advisor/optimizerRecommendation.test.js",
    "src/features/progression-path/progressionProject.test.js",
    "src/features/progression-path/progressionReport.test.js",
    "src/features/progression-path/progressionStoneActions.test.js",
    "src/test/bundleSize.test.js",
    "src/test/coverageFloor.test.js",
];
// https://vite.dev/config/
export default defineConfig(({ mode }) => {
    const settings = loadEnv(mode, process.cwd(), "VITE_");
    return {
        resolve: {
            alias: {
                "@theme": resolveUiTheme(settings.VITE_UI_THEME || undefined),
                "@assets": fileURLToPath(new URL("./src/assets/", import.meta.url)),
            },
        },
        plugins: [
            react(),
            seoPagesPlugin({
                siteUrl: settings.VITE_SITE_URL,
                verification: settings.VITE_GOOGLE_SITE_VERIFICATION,
            }),
            ...(env.BRT_TEST_MUTATION ? [mutationPlugin(env.BRT_TEST_MUTATION)] : []),
        ],
        server: {
            proxy: {
                "/api": env.API_PROXY_TARGET || "http://localhost:8080",
            },
        },
        test: {
            maxWorkers: 4,
            projects: [
                {
                    extends: true,
                    test: {
                        name: "domain",
                        environment: "node",
                        pool: "threads",
                        setupFiles: [],
                        include: domainTests,
                    },
                },
                {
                    extends: true,
                    test: {
                        name: "ui",
                        environment: "jsdom",
                        setupFiles: "./src/test/setup.js",
                        include: ["src/**/*.test.{js,jsx}"],
                        exclude: [...configDefaults.exclude, ...domainTests],
                    },
                },
            ],
            testTimeout: 10000,
            exclude: [...configDefaults.exclude, "e2e/**"],
            coverage: {
                provider: "v8",
                reporter: ["text", "html", "lcov", "json-summary"],
                reportsDirectory: "./coverage",
                include: ["src/**/*.{js,jsx}"],
                exclude: ["src/main.jsx", "src/test/**"],
                thresholds: {
                    statements: 85,
                    branches: 70,
                    functions: 80,
                    lines: 85,
                },
            },
        },
    };
});
