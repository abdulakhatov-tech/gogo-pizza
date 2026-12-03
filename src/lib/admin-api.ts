import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { connectDB } from "./db";
import { OrderError } from "./orders";

/** Admin API handlerlari uchun umumiy o'rash: bazaga ulanish va xatolarni chiroyli qaytarish */
export function adminRoute<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      await connectDB();
      return await fn(...args);
    } catch (e) {
      if (e instanceof ZodError) return NextResponse.json({ error: e.issues[0]?.message ?? "Noto'g'ri ma'lumot" }, { status: 400 });
      if (e instanceof OrderError) return NextResponse.json({ error: e.message }, { status: 400 });
      console.error(e);
      return NextResponse.json({ error: e instanceof Error ? e.message : "Server xatosi" }, { status: 500 });
    }
  };
}
