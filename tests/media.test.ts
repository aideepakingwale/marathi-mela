import { describe, expect, it } from "vitest";
import { SAFE_FILE_NAME, sniffMedia } from "@/lib/media-types";

const bytes = (...parts: (number[] | string)[]) => {
  const out: number[] = [];
  for (const p of parts) out.push(...(typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p));
  while (out.length < 32) out.push(0);
  return new Uint8Array(out);
};

describe("media type detection", () => {
  it("recognises photos by their bytes", () => {
    expect(sniffMedia(bytes([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe("image/jpeg");
    expect(sniffMedia(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.ext).toBe("png");
    expect(sniffMedia(bytes("RIFF", [0, 0, 0, 0], "WEBPVP8 "))?.mime).toBe("image/webp");
  });

  it("recognises videos", () => {
    expect(sniffMedia(bytes([0, 0, 0, 0x20], "ftypisom"))).toEqual({ kind: "VIDEO", mime: "video/mp4", ext: "mp4" });
    expect(sniffMedia(bytes([0, 0, 0, 0x14], "ftypqt  "))?.ext).toBe("mov");
    expect(sniffMedia(bytes([0x1a, 0x45, 0xdf, 0xa3]))?.mime).toBe("video/webm");
  });

  it("refuses everything else, including disguised files and HEIC", () => {
    expect(sniffMedia(bytes("<svg xmlns="))).toBeNull();
    expect(sniffMedia(bytes("<!DOCTYPE html>"))).toBeNull();
    expect(sniffMedia(bytes("%PDF-1.7"))).toBeNull();
    expect(sniffMedia(bytes([0, 0, 0, 0x18], "ftypheic"))).toBeNull();
    expect(sniffMedia(new Uint8Array([0xff, 0xd8]))).toBeNull();
  });

  it("only serves generated file names", () => {
    expect(SAFE_FILE_NAME.test("0123456789abcdef0123456789abcdef.jpg")).toBe(true);
    expect(SAFE_FILE_NAME.test("../.env")).toBe(false);
    expect(SAFE_FILE_NAME.test("0123456789abcdef0123456789abcdef.svg")).toBe(false);
    expect(SAFE_FILE_NAME.test("0123456789ABCDEF0123456789abcdef.jpg")).toBe(false);
  });
});
