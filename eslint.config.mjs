import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextCoreWebVitals,
  ...nextTypeScript,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@next/next/no-html-link-for-pages": "off",
      "react-hooks/purity": "off",
      "react-hooks/set-state-in-effect": "off",
      "react/no-unescaped-entities": "off",
    },
  },
  globalIgnores([
    ".agents/**",
    ".impeccable/**",
    ".next/**",
    ".next-e2e/**",
    ".codebase-memory/**",
    "public/**",
    "coverage/**",
    "node_modules/**",
    "playwright-report/**",
    "server/_core/**",
    "test-results/**",
  ]),
]);
