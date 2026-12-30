/**
 * AI buyurtma parserining eval to'plami.
 *
 * Ishga tushirish:
 *   ANTHROPIC_API_KEY=sk-... npm run eval:ai
 *
 * Har bir test case uchun parser chaqiriladi va 4 mezon bo'yicha baholanadi:
 *   - items (0.6): mahsulot + o'lcham + soni to'g'ri moslanganmi
 *   - type  (0.2): delivery/pickup/null to'g'rimi
 *   - address (0.1): manzil borligi kutilganiga mos kelganmi
 *   - unmatched (0.1): menyuda yo'q narsa to'g'ri ajratilganmi
 * case >= 0.8 bo'lsa "o'tdi". Umumiy o'tish foizi chiqariladi.
 */

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseOrder, type MenuForAI, type OrderDraft } from "../src/lib/ai/order-parser";

const HERE = dirname(fileURLToPath(import.meta.url));
const DIR = join(HERE, "..", "evals", "order-parser");

interface ExpectedItem { name: string; size: string | null; qty: number }
interface Expected {
  items: ExpectedItem[];
  type: "delivery" | "pickup" | null;
  address: boolean;
  unmatched: boolean;
}
interface Case { name: string; text: string; expect: Expected }

const PASS_THRESHOLD = 0.8; // case
const SUITE_THRESHOLD = 0.8; // umumiy o'tish foizi

const menu: MenuForAI = JSON.parse(readFileSync(join(DIR, "menu.fixture.json"), "utf8"));
const cases: Case[] = JSON.parse(readFileSync(join(DIR, "cases.json"), "utf8"));

function scoreItems(expected: ExpectedItem[], draft: OrderDraft): number {
  if (expected.length === 0 && draft.items.length === 0) return 1;
  const got = [...draft.items];
  let matched = 0;
  for (const e of expected) {
    const idx = got.findIndex(
      (g) => g.name === e.name && g.qty === e.qty && (e.size === null || g.size === e.size),
    );
    if (idx >= 0) {
      matched++;
      got.splice(idx, 1); // har draft item bir marta sanaladi
    }
  }
  // Kutilgan + ortiqcha itemlar maxrajda — ortiqcha item ham ballni kamaytiradi.
  return matched / Math.max(expected.length, draft.items.length);
}

function scoreCase(c: Case, draft: OrderDraft) {
  const items = scoreItems(c.expect.items, draft);
  const type = c.expect.type === draft.type ? 1 : 0;
  const address = c.expect.address === (draft.address != null) ? 1 : 0;
  const unmatched = c.expect.unmatched === (draft.unmatched.length > 0) ? 1 : 0;
  const total = items * 0.6 + type * 0.2 + address * 0.1 + unmatched * 0.1;
  return { items, type, address, unmatched, total };
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log("⏭  ANTHROPIC_API_KEY sozlanmagan — eval o'tkazib yuborildi.");
    console.log("   Ishga tushirish: ANTHROPIC_API_KEY=sk-... npm run eval:ai");
    return;
  }

  console.log(`\nAI buyurtma parseri — eval (${cases.length} ta case)\n`);
  const results: { name: string; score: number; pass: boolean }[] = [];

  for (const c of cases) {
    let draft: OrderDraft;
    try {
      draft = await parseOrder(c.text, menu);
    } catch (e) {
      console.log(`❌ ${c.name}\n   XATO: ${e instanceof Error ? e.message : e}`);
      results.push({ name: c.name, score: 0, pass: false });
      continue;
    }
    const s = scoreCase(c, draft);
    const pass = s.total >= PASS_THRESHOLD;
    results.push({ name: c.name, score: s.total, pass });

    const got = draft.items.map((i) => `${i.qty}×${i.name}${i.size ? ` (${i.size})` : ""}`).join(", ") || "—";
    console.log(
      `${pass ? "✅" : "❌"} ${c.name}  [${(s.total * 100).toFixed(0)}%]\n` +
        `   matn: "${c.text}"\n` +
        `   natija: ${got} | type=${draft.type} | addr=${draft.address ?? "—"} | unmatched=[${draft.unmatched.join("; ")}]\n` +
        `   ball: items=${s.items.toFixed(2)} type=${s.type} addr=${s.address} unmatched=${s.unmatched}`,
    );
  }

  const passed = results.filter((r) => r.pass).length;
  const rate = passed / results.length;
  const avg = results.reduce((a, r) => a + r.score, 0) / results.length;

  console.log("\n" + "─".repeat(50));
  console.log(`O'tdi: ${passed}/${results.length} (${(rate * 100).toFixed(0)}%)  ·  o'rtacha ball: ${(avg * 100).toFixed(0)}%`);
  console.log("─".repeat(50) + "\n");

  if (rate < SUITE_THRESHOLD) {
    console.error(`❌ Eval yiqildi: o'tish foizi ${(rate * 100).toFixed(0)}% < ${(SUITE_THRESHOLD * 100).toFixed(0)}%`);
    process.exit(1);
  }
  console.log("✅ Eval o'tdi.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
