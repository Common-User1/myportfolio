import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const banImports = (patterns, message) => ({
  "no-restricted-imports": ["error", { patterns: [{ group: patterns, message }] }],
});

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "node_modules/**", "coverage/**", "next-env.d.ts"]),

  // No class inheritance anywhere (composition over inheritance). Extending Error is allowed.
  {
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "ClassDeclaration[superClass][superClass.name!='Error']",
          message: "Use composition instead of class inheritance.",
        },
      ],
    },
  },

  // Layer boundaries (TECHNICAL_PLAN.md §1.1). Dependencies point inward only.
  {
    files: ["src/domain/**/*.ts"],
    rules: banImports(
      ["@/server/*", "@/components/*", "@/app/*", "next", "next/*", "react", "react/*", "node:*"],
      "The domain layer is pure: no framework, UI, server, or Node imports.",
    ),
  },
  {
    files: ["src/server/application/**/*.ts"],
    rules: banImports(
      ["**/infrastructure/*", "@/components/*", "@/app/*", "next", "next/*", "react", "react/*"],
      "Application code depends on ports, never on adapters, UI, or the framework.",
    ),
  },
  {
    files: ["src/components/**/*.{ts,tsx}", "src/app/**/*.{ts,tsx}", "src/lib/**/*.ts"],
    rules: banImports(
      ["@/server/infrastructure/*", "@/server/application/*", "**/infrastructure/*"],
      "Presentation reaches the server only through @/server/container.",
    ),
  },
  {
    files: ["src/components/**/*.{ts,tsx}"],
    rules: banImports(
      ["@/server/*"],
      "Components receive data as props; they never import server code.",
    ),
  },
]);
