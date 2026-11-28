import { describe, expect, it } from "vitest";
import {
  buildDemoScanForm,
  classifyScannedField,
  normalizeScanResult,
  validateScanImage,
  MAX_SCAN_FIELDS,
} from "@/lib/scan";

describe("scan result handling", () => {
  it("makes Aadhaar, account and OTP boxes private by their label", () => {
    expect(classifyScannedField("Aadhaar No.", "text")).toBe("aadhaar");
    expect(classifyScannedField("आधार संख्या", "text")).toBe("aadhaar");
    expect(classifyScannedField("Bank Account Number", "number")).toBe("bank_account");
    expect(classifyScannedField("OTP", "text")).toBe("otp");
    expect(classifyScannedField("Village", "text")).toBe("text");
  });

  it("never makes a claimed private field less private", () => {
    expect(classifyScannedField("Some box", "aadhaar")).toBe("aadhaar");
  });

  it("builds a safe form and caps the size", () => {
    const raw = {
      fields: Array.from({ length: 40 }, (_, i) => ({
        label: `Box ${i}`,
        labelEn: `Box ${i}`,
        question: "q",
        type: "text",
        required: true,
      })),
    };
    const form = normalizeScanResult(raw, "hi");
    expect(form?.fields.length).toBe(MAX_SCAN_FIELDS);
    expect(form?.scanned).toBe(true);
    expect(form?.scanDemo).toBe(false);
  });

  it("marks private boxes sensitive and gives them a private note", () => {
    const form = normalizeScanResult(
      { fields: [{ label: "Aadhaar Number", labelEn: "Aadhaar Number", question: "q", type: "text" }] },
      "en"
    );
    expect(form?.fields[0].sensitive).toBe(true);
    expect(form?.fields[0].type).toBe("aadhaar");
    expect(form?.fields[0].why?.en).toMatch(/never sent to AI/i);
  });

  it("turns a select with fewer than two options into text, and rejects junk", () => {
    const form = normalizeScanResult(
      { fields: [{ label: "Sex", labelEn: "Sex", question: "q", type: "select", options: [{ label: "M" }] }] },
      "en"
    );
    expect(form?.fields[0].type).toBe("text");
    expect(normalizeScanResult({ fields: [] }, "en")).toBeNull();
    expect(normalizeScanResult("nope", "en")).toBeNull();
    expect(normalizeScanResult({ fields: [{ foo: 1 }] }, "en")).toBeNull();
  });

  it("the demo form is labelled as a demo and includes a private field", () => {
    const demo = buildDemoScanForm();
    expect(demo.scanDemo).toBe(true);
    expect(demo.fields.some((f) => f.sensitive)).toBe(true);
  });

  it("validates uploaded images", () => {
    const ok = "A".repeat(200);
    expect(validateScanImage(ok, "image/jpeg")).toBeNull();
    expect(validateScanImage(ok, "image/gif")).not.toBeNull();
    expect(validateScanImage("", "image/jpeg")).not.toBeNull();
    expect(validateScanImage("<script>".repeat(30), "image/png")).not.toBeNull();
    expect(validateScanImage("A".repeat(5_000_000), "image/jpeg")).not.toBeNull();
  });
});
