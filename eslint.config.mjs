
import { defineConfig } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,

  // Vendored QR encoder is CommonJS by design. Keep all other lint rules enabled.
  { files: ["src/app/admin/orders/print/qr-vendor/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } },
  { ignores: [".next/**", "out/**", "build/**", "node_modules/**", "dist/**", "coverage/**", "next-env.d.ts"] },
]);
