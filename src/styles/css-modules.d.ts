/**
 * Side-effect CSS imports (M1-T7). The scaffold shipped no vite-env.d.ts,
 * and tsconfig sets noUncheckedSideEffectImports — this wildcard keeps
 * `import "./styles/index.css"` typed without a client-types file owned
 * by another task. If a vite-env.d.ts lands later, delete this file.
 */
declare module "*.css";
