import { describe, expect, it } from "vitest";
import { sampleShow } from "@/engine/sample";
import { BACKUP_FORMAT, backupFilename, parseBackup } from "./backup";

describe("file acara", () => {
  it("membaca file acara yang valid", () => {
    const state = sampleShow();
    const info = parseBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 1, savedAt: "2026-11-30T08:00:00Z", state, assets: {} }));
    expect(info.participants).toBe(state.participants.length);
    expect(info.prizes).toBe(state.sessions.reduce((n, s) => n + s.prizes.length, 0));
    expect(info.file.state.settings.eventTitle).toBe(state.settings.eventTitle);
  });
  it("menolak file lain dengan pesan yang jelas", () => {
    expect(() => parseBackup("bukan json")).toThrow(/bukan file acara/);
    expect(() => parseBackup(JSON.stringify({ hello: 1 }))).toThrow(/bukan file acara/);
    expect(() => parseBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 1, state: { settings: {} } }))).toThrow(/rusak/);
  });
  it("nama file memakai judul acara", () => {
    const s = sampleShow();
    s.settings.eventTitle = "Family Day 2026!";
    expect(backupFilename(s, new Date("2026-11-30T08:05:00Z"))).toBe("acara-family-day-2026-2026-11-30-0805.doorprize");
  });
});
