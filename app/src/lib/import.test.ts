import { describe, expect, it } from "vitest";
import { parseRows } from "./import";

const map = { number: 0, name: 1, info: -1 };

describe("cek data peserta", () => {
  it("menandai nomor yang kehilangan 0 di depan dan bisa disamakan", () => {
    const rows = [["001", "Andi"], ["002", "Budi"], ["3", "Citra"], ["004", "Dewi"], ["5", "Eka"]];
    const r = parseRows(rows, map);
    expect(r.short).toBe(2);
    expect(r.padLen).toBe(3);
    const fixed = parseRows(rows, map, { pad: 3 });
    expect(fixed.short).toBe(0);
    expect(fixed.people.map((p) => p.number)).toEqual(["001", "002", "003", "004", "005"]);
  });
  it("tidak menandai nomor biasa tanpa format 0 di depan", () => {
    const r = parseRows([["1", "A"], ["2", "B"], ["10", "C"], ["11", "D"], ["12", "E"]], map);
    expect(r.short).toBe(0);
  });
  it("setelah disamakan, nomor yang jadi kembar dihitung duplikat", () => {
    const r = parseRows([["007", "A"], ["7", "B"], ["008", "C"]], map, { pad: 3 });
    expect(r.people.length).toBe(2);
    expect(r.dup).toBe(1);
  });
  it("mendeteksi nomor rusak format ilmiah dan nama kembar", () => {
    const r = parseRows([["1.23457E+11", "Andi Pratama"], ["002", "andi pratama"], ["003", "Budi"]], map);
    expect(r.sci).toBe(1);
    expect(r.sameName).toBe(2);
    // Baris bermasalah tampil duluan di pratinjau.
    expect(r.preview[0].flag).toBe("sci");
  });
});
