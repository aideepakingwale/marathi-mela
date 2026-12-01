import { describe, expect, it } from "vitest";
import { formatPence, penceToPoundsInput, poundsToPence } from "@/lib/money";
import { londonLocalToUtc, utcToLondonLocal } from "@/lib/time";
import { csvCell, toCsv } from "@/lib/csv";
import { dishAllergens, parseAllergens, serializeAllergens } from "@/lib/allergens";

describe("money", () => {
  it("parses pounds into pence exactly", () => {
    expect(poundsToPence("30")).toBe(3000);
    expect(poundsToPence("12.5")).toBe(1250);
    expect(poundsToPence("£1,200.99")).toBe(120099);
    expect(poundsToPence("0.1")).toBe(10);
    expect(poundsToPence("-5")).toBeNull();
    expect(poundsToPence("1.234")).toBeNull();
    expect(poundsToPence("abc")).toBeNull();
    expect(poundsToPence("")).toBeNull();
  });
  it("formats pence", () => {
    expect(formatPence(3000)).toBe("£30.00");
    expect(penceToPoundsInput(1250)).toBe("12.50");
    expect(penceToPoundsInput(null)).toBe("");
  });
});

describe("London time", () => {
  it("converts winter and summer times", () => {
    expect(londonLocalToUtc("2027-01-16T11:00")?.toISOString()).toBe("2027-01-16T11:00:00.000Z");
    expect(londonLocalToUtc("2027-04-10T11:00")?.toISOString()).toBe("2027-04-10T10:00:00.000Z");
  });
  it("round-trips", () => {
    for (const v of ["2027-01-16T11:00", "2027-07-01T18:30", "2027-10-31T09:15"]) expect(utcToLondonLocal(londonLocalToUtc(v))).toBe(v);
  });
  it("rejects bad input", () => {
    expect(londonLocalToUtc("16/01/2027")).toBeNull();
    expect(londonLocalToUtc("")).toBeNull();
  });
});

describe("csv", () => {
  it("quotes and blocks formulas", () => {
    expect(csvCell('Say "hi", ok')).toBe('"Say ""hi"", ok"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell(null)).toBe("");
    expect(toCsv([["a", 1], ["b", 2]])).toBe("a,1\r\nb,2\r\n");
  });
});

describe("allergens", () => {
  it("normalises and combines", () => {
    expect(parseAllergens("milk, Gluten,unknown")).toEqual(["MILK", "GLUTEN"]);
    expect(serializeAllergens(["nuts", "MILK", "milk", "bogus"])).toBe("MILK,NUTS");
    expect(dishAllergens(["MILK", "GLUTEN,MILK", ""]).sort()).toEqual(["GLUTEN", "MILK"]);
  });
});
