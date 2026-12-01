import { describe, expect, it } from "vitest";
import { suggestions, transliterate, transliterateWord as t } from "../src/lib/marathi-translit";

describe("phonetic Marathi typing", () => {
  it.each([
    ["deepak", "दीपक"],
    ["namaskaar", "नमस्कार"],
    ["maraaThi", "मराठी"],
    ["puraN", "पुरण"],
    ["poLi", "पोळी"],
    ["paaNi", "पाणी"],
    ["mi", "मी"],
    ["tu", "तू"],
    ["sankraant", "संक्रांत"],
    ["chandan", "चंदन"],
    ["anna", "अन्न"],
    ["janma", "जन्म"],
    ["kanyaa", "कन्या"],
    ["kRuShNa", "कृष्ण"],
    ["dnyaan", "ज्ञान"],
    ["xatriya", "क्षत्रिय"],
    ["shree", "श्री"],
    ["gaNapatee", "गणपती"],
    ["thaaLee", "थाळी"],
    ["kOfee", "कॉफी"],
    ["aai", "आई"],
    ["ghar", "घर"],
    ["swaagat", "स्वागत"],
    ["melaa", "मेला"],
    ["meLaa", "मेळा"],
    ["gooL", "गूळ"],
    ["tiLagooL", "तिळगूळ"],
  ])("%s → %s", (input, out) => expect(t(input)).toBe(out));

  it("keeps spaces, numbers and Devanagari already typed", () => {
    expect(transliterate("guDhee paaDavaa 2027, मेळा")).toBe("गुढी पाडवा 2027, मेळा");
  });

  it("reads a capitalised name as lower case first, and offers the hard-sound and ण/ळ spellings", () => {
    expect(suggestions("Deepak")[0]).toBe("दीपक");
    expect(suggestions("Deepak")).toContain("डीपक");
    expect(suggestions("poli")).toEqual(["पोली", "पोळी"]);
    expect(suggestions("ghar")).toEqual(["घर"]);
  });
});
