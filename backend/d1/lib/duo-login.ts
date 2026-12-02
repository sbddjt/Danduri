import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
export function handleName(v: unknown) {
  const name = typeof v === "string" ? v.trim().toLowerCase() : "";
  return /^[a-z0-9][a-z0-9._-]{3,31}$/.test(name) ? name : "";
}
export const validPassword = (v: unknown): v is string =>
  typeof v === "string" && Array.from(v).length >= 15 && v.length <= 128;
function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(
      password,
      salt,
      32,
      { N: 16384, r: 8, p: 5, maxmem: 33554432 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
}
export async function newPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return { salt, verifier: (await derive(password, salt)).toString("hex") };
}
export async function verifyPassword(
  password: string,
  row: { salt: string; verifier: string } | null,
) {
  const computed = await derive(
    password,
    row?.salt || "cdb7de4532083d01adf6ab1fe19f902d",
  );
  const matches = timingSafeEqual(
    computed,
    Buffer.from(row?.verifier || "00".repeat(32), "hex"),
  );
  return !!row && matches;
}
