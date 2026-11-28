import { describe, expect, it } from "vitest";
import {
  containsSensitivePII,
  maskSensitiveValue,
  normalizeIndicDigits,
  validateFieldValue,
} from "@/lib/privacy";
import { parseDigitsOnDevice } from "@/lib/localExtract";

describe("containsSensitivePII", () => {
  it("catches Aadhaar-style numbers, spaced or not", () => {
    expect(containsSensitivePII("my number is 1234 5678 9012")).toBe(true);
    expect(containsSensitivePII("123456789012")).toBe(true);
    expect(containsSensitivePII("1234-5678-9012")).toBe(true);
  });
  it("catches bank account lengths", () => {
    expect(containsSensitivePII("account 123456789")).toBe(true);
    expect(containsSensitivePII("98765432101234")).toBe(true);
  });
  it("catches OTPs", () => {
    expect(containsSensitivePII("my otp is 482913")).toBe(true);
    expect(containsSensitivePII("ಒಟಿಪಿ 4829")).toBe(true);
  });
  it("catches digits in Devanagari, Kannada, Tamil, Telugu and Malayalam numerals", () => {
    expect(containsSensitivePII("१२३४५६७८९०१२")).toBe(true);
    expect(containsSensitivePII("೧೨೩೪೫೬೭೮೯೦೧೨")).toBe(true);
    expect(containsSensitivePII("௧௨௩௪௫௬௭௮௯௦௧௨")).toBe(true);
    expect(containsSensitivePII("౧౨౩౪౫౬౭౮౯౦౧౨")).toBe(true);
    expect(containsSensitivePII("൧൨൩൪൫൬൭൮൯൦൧൨")).toBe(true);
  });
  it("catches long runs of spoken digit words", () => {
    expect(containsSensitivePII("one two three four five six seven eight nine zero one two")).toBe(true);
    expect(containsSensitivePII("एक दो तीन चार पाँच छह सात आठ नौ शून्य एक दो")).toBe(true);
    expect(containsSensitivePII("ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು ಆರು ಏಳು ಎಂಟು ಒಂಬತ್ತು ಸೊನ್ನೆ ಒಂದು ಎರಡು")).toBe(true);
  });
  it("allows ordinary answers and a plain mobile number", () => {
    expect(containsSensitivePII("my name is Ramaiah")).toBe(false);
    expect(containsSensitivePII("ನನ್ನ ಹೆಸರು ರಾಮಯ್ಯ")).toBe(false);
    expect(containsSensitivePII("I am 65 years old")).toBe(false);
    expect(containsSensitivePII("9845012345")).toBe(false);
    expect(containsSensitivePII("24000")).toBe(false);
  });
  it("does not allow a mobile-looking number next to an account word", () => {
    expect(containsSensitivePII("bank account 9845012345")).toBe(true);
  });
});

describe("masking and parsing", () => {
  it("masks private values", () => {
    expect(maskSensitiveValue("123456789012", "aadhaar")).toBe("XXXX-XXXX-9012");
    expect(maskSensitiveValue("123456789012", "bank_account")).toBe("XXXXXX9012");
    expect(maskSensitiveValue("123456", "otp")).toBe("••••••");
  });
  it("normalises Indian numerals", () => {
    expect(normalizeIndicDigits("೧೨३")).toBe("123");
  });
  it("parses spoken digits on the device", () => {
    expect(parseDigitsOnDevice("one two three")).toBe("123");
    expect(parseDigitsOnDevice("ಒಂದು ಎರಡು ಮೂರು")).toBe("123");
    expect(parseDigitsOnDevice("१ २ ३")).toBe("123");
  });
});

describe("validateFieldValue", () => {
  const phone = { type: "tel" as const, required: true, validation: { pattern: "^[6-9][0-9]{9}$", minLength: 10, maxLength: 10 } };
  it("validates phone numbers", () => {
    expect(validateFieldValue(phone, "9845012345").valid).toBe(true);
    expect(validateFieldValue(phone, "1845012345").valid).toBe(false);
    expect(validateFieldValue(phone, "").valid).toBe(false);
  });
  it("validates number ranges", () => {
    const age = { type: "number" as const, required: true, validation: { min: 60, max: 120 } };
    expect(validateFieldValue(age, "65").valid).toBe(true);
    expect(validateFieldValue(age, "59").valid).toBe(false);
    expect(validateFieldValue(age, "abc").valid).toBe(false);
  });
});
