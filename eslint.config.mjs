
import { defineConfig } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,

  { ignores: [".next/**", "out/**", "build/**", "node_modules/**", "dist/**", "coverage/**", "next-env.d.ts"] },
]);
