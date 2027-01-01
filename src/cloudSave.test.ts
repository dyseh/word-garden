import { describe, it, expect } from "vitest";
import { emptyFamily, addProfile, addGarden } from "./family";
import { answerGame, newGame, parseWords, practiceMissed } from "./game";
import { CONFLICT, decodeCloud, encodeCloud, reconcile } from "./cloudSave";

const guest = emptyFamily();
const local = {
  family: addProfile(guest, "Sunny", "fox", "p"),
  revision: 2,
  pending: true,
};
const remote = { family: guest, revision: 3, pending: false };

describe("family account saves", () => {
  it("round-trips a review and the full harvest together", () => {
    let game = newGame(parseWords("seed"), "Garden");
    game = answerGame(game, "sead", false).game;
    game = practiceMissed(answerGame(game, "seed", false).game);
    const family = addGarden(local.family, "p", game, "g");
    expect(decodeCloud(encodeCloud({ ...local, family }))).toEqual({
      family,
      revision: 3,
      pending: false,
    });
  });
  it("loads on sign-in and preserves offline changes if the server hasn't moved", () => {
    expect(reconcile(undefined, remote)).toBe(remote);
    expect(reconcile({ ...local, pending: false }, remote)).toBe(remote);
    expect(reconcile(local, { ...remote, revision: 2 })).toBe(local);
    expect(reconcile({ ...local, revision: 0 }, undefined)?.pending).toBe(true);
  });
  it("keeps both copies when updates conflict", () => {
    expect(() => reconcile(local, remote)).toThrow(CONFLICT);
    expect(() => reconcile(local, undefined)).toThrow(CONFLICT);
    expect(reconcile(local, { ...remote, family: local.family })?.pending).toBe(
      false,
    );
  });
  it("rejects broken data and oversized uploads", () => {
    expect(() => decodeCloud({ revision: 3, family: "{}" })).toThrow();
    expect(() =>
      decodeCloud({ revision: 0, family: JSON.stringify(guest) }),
    ).toThrow();
    const family = { ...guest, extra: "🌱".repeat(260000) };
    expect(() => encodeCloud({ ...local, family })).toThrow("too large");
  });
});
