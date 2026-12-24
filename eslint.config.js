import js from "@eslint/js";
import tseslint from "typescript-eslint";

const tsFiles = ["src/**/*.ts", "tests/**/*.ts", "harness/**/*.ts"];
const reviewWorkspaceFiles = ["review-workspace/src/**/*.ts", "review-workspace/src/**/*.tsx"];

export default tseslint.config(
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "website/build/**",
      "website/.docusaurus/**",
      "vendor/**",
      "references/**",
      ".*/**",
      "tests/**/*.legacy.ts",
      "tests/helpers/arsu-journey.ts",
    ],
  },
  {
    ...js.configs.recommended,
    files: ["eslint.config.js"],
  },
  {
    ...js.configs.recommended,
    files: tsFiles,
  },
  ...tseslint.configs.strictTypeChecked.map((config) => ({
    ...config,
    files: tsFiles,
  })),
  {
    files: tsFiles,
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-confusing-void-expression": "off",
      "@typescript-eslint/no-unnecessary-condition": "off",
    },
  },
  {
    ...js.configs.recommended,
    files: reviewWorkspaceFiles,
  },
  ...tseslint.configs.recommended.map((config) => ({
    ...config,
    files: reviewWorkspaceFiles,
  })),
  {
    files: reviewWorkspaceFiles,
    rules: {
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-restricted-properties": [
        "error",
        { property: "innerHTML", message: "Forbidden in review-workspace source: use safe React/DOM nodes." },
        { property: "outerHTML", message: "Forbidden in review-workspace source: use safe React/DOM nodes." },
        { property: "insertAdjacentHTML", message: "Forbidden in review-workspace source: use safe React/DOM nodes." },
        { object: "document", property: "write", message: "Forbidden in review-workspace source." },
        { object: "document", property: "writeln", message: "Forbidden in review-workspace source." },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: "Forbidden in review-workspace source: render structured React nodes instead.",
        },
        {
          selector: "Identifier[name='dangerouslySetInnerHTML']",
          message: "Forbidden in review-workspace source.",
        },
      ],
    },
  },
);
