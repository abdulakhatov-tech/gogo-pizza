// Mijozning buyurtma oqimi (saytdan, Telegramsiz) — uchdan-uchiga.
// Haqiqiy buyurtma YARATILMAYDI: checkout'da bo'sh forma validatsiyasigacha boramiz,
// shunda test bazaga yozmaydi va Telegram xabari yubormaydi.

describe("Buyurtma oqimi (web)", () => {
  it("menyu → savat → checkout → validatsiya", () => {
    cy.visit("/app");

    // Menyu yuklanishini kutamiz (mahsulot qo'shish tugmasi paydo bo'lsin)
    cy.get('[aria-label="Savatga qo\'shish"]', { timeout: 20000 }).first().as("quickAdd");

    // Birinchi mahsulotni savatga qo'shamiz
    cy.get("@quickAdd").click();
    // Ko'p o'lchamli mahsulot bo'lsa — oyna ochiladi, undagi tugmani bosamiz
    cy.get("body").then(($b) => {
      if ($b.find("button:contains(\"Savatga qo'shish ·\")").length) {
        cy.contains("button", "Savatga qo'shish ·").click();
      }
    });

    // Savat tugmasi (web) paydo bo'ladi → savatga o'tamiz
    cy.contains("button", "🛒 Savat", { timeout: 10000 }).click();

    // Rasmiylashtirishга o'tamiz
    cy.contains("button", "Rasmiylashtirish").click();

    // Bo'sh forma bilan buyurtma berib ko'ramiz → validatsiya xatosi chiqishi kerak
    cy.contains("button", "Buyurtma berish").click();
    cy.contains(/kiriting|to'liq/i).should("be.visible");
  });
});
