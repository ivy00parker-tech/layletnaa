import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
export function verifyTelegram(initData: string, token: string, now = Date.now()) {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash") ?? "";
  params.delete("hash");
  const check = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const expected = createHmac("sha256", secret).update(check).digest();
  const actual = Buffer.from(hash, "hex");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    throw new Error("تعذّر التحقق من حساب تيليجرام");
  const age = now / 1000 - Number(params.get("auth_date"));
  if (!Number.isFinite(age) || age < -30 || age > 86400)
    throw new Error("انتهت الجلسة، أعد فتح التطبيق من تيليجرام");
  return z
    .object({ id: z.number().int().positive(), first_name: z.string() })
    .parse(JSON.parse(params.get("user") ?? "{}"));
}
