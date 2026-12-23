// @ts-check
import withNuxt from "./.nuxt/eslint.config.mjs";

// ADR-0008: Alchemy-shaped code lives in the adapter. Only the adapter itself,
// the module that picks adapters (providersFromEvent) and tests may import it.
const ALCHEMY_ADAPTER_IMPORTS = [
  "@server/providers/alchemy",
  "@server/providers/alchemy/*",
  "**/providers/alchemy",
  "**/providers/alchemy/*",
  "./alchemy",
  "./alchemy/*",
];

export default withNuxt(
  {
    name: "custom/rules",
    rules: {
      // Vue rules
      "vue/multi-word-component-names": "off",
      "vue/no-v-html": "warn", // Security warning for v-html
      "vue/require-default-prop": "off", // TypeScript makes this redundant
      "vue/require-explicit-emits": "error", // Better type safety for emits

      // Allow self-closing tags (works with Prettier)
      "vue/html-self-closing": [
        "error",
        {
          html: {
            void: "always", // Allow self-closing for void elements
          },
        },
      ],

      // TypeScript rules (only rules that don't require type information)
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/explicit-function-return-type": "off", // Too strict for Vue
      "@typescript-eslint/no-non-null-assertion": "warn",
      // Note: prefer-nullish-coalescing and prefer-optional-chain require type info
      // They may already be enabled in Nuxt's base config with proper parser setup

      // General rules
      "no-console": process.env.NODE_ENV === "production" ? "warn" : "off",
      "no-debugger": process.env.NODE_ENV === "production" ? "warn" : "off",
      "no-unused-vars": "off", // Use TypeScript version instead
      "prefer-const": "error",
      "no-var": "error",
    },
  },
  {
    name: "custom/alchemy-adapter-boundary",
    files: ["server/**/*.ts", "app/**/*.{ts,vue}", "shared/**/*.ts"],
    ignores: ["server/providers/alchemy/**", "server/providers/fromEvent.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ALCHEMY_ADAPTER_IMPORTS,
              message:
                "Import the Data provider ports from @server/providers instead; only the Alchemy adapter and providersFromEvent may import Alchemy code (ADR-0008).",
            },
          ],
        },
      ],
    },
  },
);
