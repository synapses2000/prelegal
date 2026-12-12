import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: "jsdom",
    // e2e/ holds Playwright specs, which Vitest must not pick up.
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
