import { timingSafeEqual } from "node:crypto";

export function localMode(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return env["DECISIONHARBOR_MODE"] === "local";
}

export function validLocalAuthorization(value: string | null, password: string | undefined): boolean {
  if (!password || password.length < 16 || !value?.startsWith("Basic ")) return false;
  const supplied = Buffer.from(value.slice(6), "base64");
  const expected = Buffer.from(`operator:${password}`, "utf8");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
