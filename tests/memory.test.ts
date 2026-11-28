import { describe, expect, it } from "vitest";
import {
  EMPTY_MEMORY,
  MEMORY_KEYS,
  normalizeMemory,
  sanitizeMemoryValue,
  withConsent,
  withValue,
  withoutValue,
} from "@/lib/memory";
import { SAMPLE_FORMS } from "@/data/forms";

describe("saved memory", () => {
  it("only allows name, village and family", () => {
    expect(MEMORY_KEYS).toEqual(["name", "village", "family"]);
    expect(sanitizeMemoryValue("aadhaar", "Ramaiah")).toBeNull();
    expect(sanitizeMemoryValue("bank", "Ramaiah")).toBeNull();
  });

  it("refuses values that look like Aadhaar, bank numbers or OTPs", () => {
    expect(sanitizeMemoryValue("name", "123456789012")).toBeNull();
    expect(sanitizeMemoryValue("village", "otp 482913")).toBeNull();
    expect(sanitizeMemoryValue("family", "98765432101")).toBeNull();
    expect(sanitizeMemoryValue("name", "R")).toBeNull();
  });

  it("keeps clean values and trims spaces", () => {
    expect(sanitizeMemoryValue("name", "  Ramaiah   Gowda ")).toBe("Ramaiah Gowda");
    expect(sanitizeMemoryValue("village", "ಮದ್ದೂರು")).toBe("ಮದ್ದೂರು");
  });

  it("saves nothing before permission", () => {
    const s = withValue(EMPTY_MEMORY, "name", "Ramaiah");
    expect(s.values).toEqual({});
  });

  it("saves after permission, deletes one, and clears on decline", () => {
    let s = withConsent(EMPTY_MEMORY, "granted");
    s = withValue(s, "name", "Ramaiah");
    s = withValue(s, "village", "Maddur");
    expect(s.values).toEqual({ name: "Ramaiah", village: "Maddur" });
    s = withoutValue(s, "name");
    expect(s.values).toEqual({ village: "Maddur" });
    s = withConsent(s, "declined");
    expect(s.values).toEqual({});
  });

  it("cleans anything unsafe found in storage", () => {
    const dirty = {
      consent: "granted",
      values: { name: "Ramaiah", aadhaar: "123456789012", village: "123456789012", extra: "x" },
    };
    expect(normalizeMemory(dirty)).toEqual({ consent: "granted", values: { name: "Ramaiah" } });
    expect(normalizeMemory({ consent: "declined", values: { name: "Ramaiah" } }).values).toEqual({});
    expect(normalizeMemory("junk")).toEqual(EMPTY_MEMORY);
  });

  it("is never attached to a private form field", () => {
    for (const form of SAMPLE_FORMS) {
      for (const f of form.fields) {
        if (f.sensitive) expect(f.memoryKey).toBeUndefined();
      }
    }
  });

  it("is reused across forms", () => {
    const keysPerForm = SAMPLE_FORMS.map(
      (f) => new Set(f.fields.map((x) => x.memoryKey).filter(Boolean))
    );
    for (const key of ["name", "village", "family"]) {
      expect(keysPerForm.every((s) => s.has(key as never))).toBe(true);
    }
  });
});
