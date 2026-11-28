import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { gagal } from "./http.js";

const ISSUER = "kapasitas-api";
const AUDIENCE = "kapasitas-web";

export function buatToken(user) {
  return jwt.sign({ v: user.token_version }, env.jwtSecret, {
    algorithm: "HS256",
    subject: String(user.id),
    issuer: ISSUER,
    audience: AUDIENCE,
    expiresIn: env.jwtTtl,
    jwtid: randomUUID(),
  });
}

export function bacaToken(token) {
  try {
    const p = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"], issuer: ISSUER, audience: AUDIENCE });
    if (typeof p.sub !== "string" || !/^[1-9][0-9]{0,14}$/.test(p.sub) || !Number.isSafeInteger(p.v)) {
      throw new Error("klaim tidak valid");
    }
    return { userId: Number(p.sub), versi: p.v };
  } catch (e) {
    const kedaluwarsa = e.name === "TokenExpiredError";
    return gagal(401, kedaluwarsa ? "TOKEN_EXPIRED" : "TOKEN_INVALID", kedaluwarsa ? "Sesi berakhir. Silakan login lagi." : "Token tidak valid.");
  }
}
