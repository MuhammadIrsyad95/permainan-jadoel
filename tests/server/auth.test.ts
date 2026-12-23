/** Production-style token verification (no emulator): made-up tokens never get a seat. */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Client } from "@colyseus/sdk";

delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
delete process.env.FIREBASE_DATABASE_EMULATOR_HOST;
delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
process.env.FIREBASE_PROJECT_ID = "permainan-jadoel";

const PORT = 2598;
let server: { gracefullyShutdown(exit: boolean): Promise<void> };

before(async () => {
  const { startServer } = await import("../../server/src/app");
  server = await startServer(PORT);
});
after(() => server.gracefullyShutdown(false));

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const claims = {
  iss: "https://securetoken.google.com/permainan-jadoel",
  aud: "permainan-jadoel",
  sub: "korban",
  iat: Math.floor(Date.now() / 1000),
  exp: Math.floor(Date.now() / 1000) + 3600,
};

const attempts: [string, string | undefined][] = [
  ["no token", undefined],
  ["garbage", "not-a-token"],
  ["unsigned token naming a victim", `${encode({ alg: "none", typ: "JWT" })}.${encode(claims)}.`],
  ["self-signed token", `${encode({ alg: "RS256", kid: "mine", typ: "JWT" })}.${encode(claims)}.c2lnbmF0dXJl`],
];

for (const [label, token] of attempts) {
  test(`server refuses: ${label}`, async () => {
    const client = new Client(`ws://localhost:${PORT}`);
    if (token) client.auth.token = token;
    const profile = { name: "Penyusup", uid: "korban" };
    await assert.rejects(client.create("kelereng", { profile, uid: "korban" }), /auth_required/);
    await assert.rejects(client.joinOrCreate("petak_umpet", { profile }), /auth_required/);
  });
}
