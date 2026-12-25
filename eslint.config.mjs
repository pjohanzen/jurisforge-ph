import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

/** Icons the design system bans outright (.agents/rules/design-system.md, section 4). */
const bannedIcons = ["Sparkles", "Sparkle", "Wand", "Wand2", "WandSparkles"];

const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "next-env.d.ts",
      "data/**",
      "jurisforge-codal-cat-assets/**",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "lucide-react",
              importNames: bannedIcons,
              message: "Sparkle and wand icons are banned by the design system.",
            },
          ],
        },
      ],
    },
  },
  {
    // Browser code must go through the typed API client, never server modules or raw fetch.
    files: ["src/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "lucide-react",
              importNames: bannedIcons,
              message: "Sparkle and wand icons are banned by the design system.",
            },
          ],
          patterns: [
            {
              group: [
                "@/lib/supabase/admin",
                "@/lib/supabase/server",
                "@/lib/services/*",
                "@/lib/ai/*",
                "@/lib/corpus/load",
                "@google/genai",
              ],
              message: "Server-only module. Use `api` from @/lib/api/client.",
            },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        { name: "fetch", message: "Use `api` from @/lib/api/client." },
      ],
    },
  },
];

export default config;
