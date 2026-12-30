import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "desktop/**",
    "mcp/**",
    "extension/**",
    "dist/**",
    ".cache/**",
    "website/.next/**",
    "website/next-env.d.ts",
    "website/src/from-app/**",
  ]),
]);

export default eslintConfig;
