import { defineConfig } from "cypress";

export default defineConfig({
  e2e: {
    // Dev/preview server manzili. CI yoki boshqa portda: CYPRESS_BASE_URL bilan o'zgartiring.
    baseUrl: process.env.CYPRESS_BASE_URL || "http://localhost:3100",
    supportFile: "cypress/support/e2e.ts",
    specPattern: "cypress/e2e/**/*.cy.ts",
    video: false,
    defaultCommandTimeout: 15000,
    setupNodeEvents(on) {
      on("task", {
        log(message: string) {
          // eslint-disable-next-line no-console
          console.log(message);
          return null;
        },
      });
    },
  },
});
