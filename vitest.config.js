import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Kept separate from vite.config.js so tests don't load the tailwind/flowbite
// plugins, which keep the Vite server alive after the run finishes.
export default defineConfig({
  plugins: [react()],
  test: {
    include: ["src/**/*.test.{js,jsx}"],
    environment: "jsdom",
  },
});
