import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/admin-api";
import { getSettings, Settings } from "@/lib/models";
import { settingsInput } from "@/lib/validators";

export const dynamic = "force-dynamic";

export const GET = adminRoute(async () => NextResponse.json({ settings: await getSettings() }));

export const PATCH = adminRoute(async (req: Request) => {
  const data = settingsInput.partial().parse(await req.json());
  const settings = await Settings.findOneAndUpdate({ key: "main" }, data, { new: true, upsert: true }).lean();
  return NextResponse.json({ settings });
});
