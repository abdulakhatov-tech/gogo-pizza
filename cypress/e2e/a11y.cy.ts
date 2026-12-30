// Accessibility (WCAG) tekshiruvi — axe-core orqali.
// Faqat "critical" va "serious" buzilishlarga yiqiladi; barcha buzilishlar logga chiqadi.

function logViolations(
  violations: { id: string; impact?: string; nodes: { target: unknown[]; failureSummary?: string }[]; help: string }[],
) {
  const lines = violations.flatMap((v) => [
    `  [${v.impact}] ${v.id} — ${v.help}`,
    ...v.nodes.map((n) => `      → ${JSON.stringify(n.target)}  ${(n.failureSummary || "").replace(/\s+/g, " ").slice(0, 160)}`),
  ]);
  cy.task("log", `\n${violations.length} ta a11y buzilishi:\n${lines.join("\n")}`);
}

const SERIOUS = { includedImpacts: ["critical", "serious"] };

describe("Accessibility (axe)", () => {
  it("menyu sahifasi (/app)", () => {
    cy.visit("/app");
    cy.get('[aria-label="Savatga qo\'shish"]', { timeout: 20000 }).should("exist"); // menyu yuklandi
    cy.injectAxe();
    cy.checkA11y(undefined, SERIOUS, logViolations);
  });

  it("admin login sahifasi (/admin/login)", () => {
    cy.visit("/admin/login");
    cy.contains("Admin panel").should("be.visible");
    cy.injectAxe();
    cy.checkA11y(undefined, SERIOUS, logViolations);
  });
});
