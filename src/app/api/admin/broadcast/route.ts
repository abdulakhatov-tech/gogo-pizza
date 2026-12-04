import { NextResponse } from "next/server";
import { adminRoute, ensureRole } from "@/lib/admin-api";
import { Broadcast, BroadcastDoc, getSettings } from "@/lib/models";
import { broadcastInput } from "@/lib/validators";
import { buildDiscountMessage, countPromoRecipients, discountedProducts } from "@/lib/broadcast";

export const dynamic = "force-dynamic";

function brief(b: BroadcastDoc) {
  return {
    id: String(b._id),
    message: b.message,
    total: b.total,
    sent: b.sent,
    failed: b.failed,
    blocked: b.blocked,
    status: b.status,
    createdAt: b.createdAt,
  };
}

export const GET = adminRoute(async () => {
  await ensureRole("owner");
  const [settings, recipients, discounted, active, last] = await Promise.all([
    getSettings(),
    countPromoRecipients(),
    discountedProducts(),
    Broadcast.findOne({ status: "sending" }).sort({ createdAt: -1 }).lean<BroadcastDoc>(),
    Broadcast.findOne({ status: "done" }).sort({ createdAt: -1 }).lean<BroadcastDoc>(),
  ]);
  return NextResponse.json({
    recipients,
    discounted,
    suggested: buildDiscountMessage(settings.shopName, discounted),
    active: active ? brief(active) : null,
    last: last ? brief(last) : null,
  });
});

export const POST = adminRoute(async (req: Request) => {
  await ensureRole("owner");
  const { message } = broadcastInput.parse(await req.json());

  // Bir vaqtda faqat bitta e'lon yuborilsin — avvalgisi tugamagan bo'lsa, o'shani davom ettirish kerak
  const active = await Broadcast.findOne({ status: "sending" }).lean<BroadcastDoc>();
  if (active) {
    return NextResponse.json(
      { error: "Oldingi e'lon hali tugamadi. Avval uni yakunlang yoki davom ettiring.", activeId: String(active._id) },
      { status: 409 },
    );
  }

  const total = await countPromoRecipients();
  if (!total) {
    return NextResponse.json({ error: "Hali botdan foydalangan mijoz yo'q — e'lon yuboriladigan odam topilmadi." }, { status: 400 });
  }

  const role = await ensureRole("owner");
  const b = await Broadcast.create({ message, total, by: role });
  return NextResponse.json({ id: String(b._id), total });
});
