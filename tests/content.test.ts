import { describe, expect, it } from "vitest";
import { SAMPLE_FORMS } from "@/data/forms";
import { getUiText } from "@/lib/i18n";
import { LANGUAGES, tx } from "@/lib/lang";
import { extractFieldWithSimpleRules } from "@/lib/localExtract";

describe("form content", () => {
  it("has every question, hint and error in all eight languages", () => {
    for (const form of SAMPLE_FORMS) {
      for (const f of form.fields) {
        for (const l of LANGUAGES) {
          expect(f.question[l.code], `${f.id} question ${l.code}`).toBeTruthy();
          expect(f.hint[l.code], `${f.id} hint ${l.code}`).toBeTruthy();
          expect(f.error[l.code], `${f.id} error ${l.code}`).toBeTruthy();
          expect(f.label[l.code], `${f.id} label ${l.code}`).toBeTruthy();
        }
        for (const o of f.options ?? []) {
          for (const l of LANGUAGES) expect(o.label[l.code]).toBeTruthy();
        }
      }
    }
  });

  it("private fields always explain why and are flagged sensitive", () => {
    for (const form of SAMPLE_FORMS) {
      for (const f of form.fields) {
        if (["aadhaar", "bank_account", "otp"].includes(f.type)) {
          expect(f.sensitive).toBe(true);
          expect(f.why).toBeTruthy();
        }
      }
    }
  });
});

describe("interface text", () => {
  const en = getUiText("en");
  const keys = Object.keys(en);

  it("is complete for the six fully translated languages", () => {
    for (const code of ["kn", "hi", "te", "ta", "ml"] as const) {
      const dict = getUiText(code);
      for (const k of keys) {
        expect(dict[k as keyof typeof dict], `${code}.${k}`).toBeTruthy();
        // translated, not left as English (allow brand words and short tokens)
        if (en[k as keyof typeof en].length > 25) {
          expect(dict[k as keyof typeof dict], `${code}.${k} is still English`).not.toBe(en[k as keyof typeof en]);
        }
      }
    }
  });

  it("keeps placeholders in every translation", () => {
    for (const l of LANGUAGES) {
      const dict = getUiText(l.code);
      for (const k of keys) {
        const want = (en[k as keyof typeof en].match(/\{\w+\}/g) ?? []).sort();
        const got = (dict[k as keyof typeof dict].match(/\{\w+\}/g) ?? []).sort();
        expect(got, `${l.code}.${k}`).toEqual(want);
      }
    }
  });

  it("falls back from Tulu to Kannada and Bhojpuri to Hindi, never to nothing", () => {
    expect(getUiText("tcy").practiceBanner).not.toBe(en.practiceBanner);
    expect(getUiText("tcy").micDenied).toBe(getUiText("kn").micDenied);
    expect(getUiText("bho").micDenied).toBe(getUiText("hi").micDenied);
    expect(tx({ en: "a", kn: "b" }, "tcy")).toBe("b");
    expect(tx({ en: "a", hi: "c" }, "bho")).toBe("c");
    expect(tx({ en: "a" }, "ta")).toBe("a");
  });
});

describe("local extraction", () => {
  it("reads numbers, phones and options", () => {
    expect(extractFieldWithSimpleRules("ನನಗೆ ಅರವತ್ತೈದು ವರ್ಷ", { fieldType: "number" }).value).toBe("65");
    expect(extractFieldWithSimpleRules("मेरी उम्र 70 साल है", { fieldType: "number" }).value).toBe("70");
    expect(extractFieldWithSimpleRules("ಇಪ್ಪತ್ತನಾಲ್ಕು ಸಾವಿರ", { fieldType: "number" }).value).toBe("24000");
    expect(extractFieldWithSimpleRules("nine eight four five zero one two three four five", { fieldType: "tel" }).value).toBe("9845012345");
    const opts = SAMPLE_FORMS[1].fields.find((f) => f.id === "occupation")!.options!;
    expect(extractFieldWithSimpleRules("ನಾನು ರೈತ", { options: opts }).value).toBe("farmer");
    expect(extractFieldWithSimpleRules("मैं किसान हूँ", { options: opts }).value).toBe("farmer");
  });
});

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { findPhotos } from "@/lib/photos";

describe("real photo slots", () => {
  it("finds only the photos that exist", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "photos-"));
    expect(findPhotos(dir)).toEqual({});
    fs.writeFileSync(path.join(dir, "hero.jpg"), "x");
    fs.writeFileSync(path.join(dir, "bank.webp"), "x");
    fs.writeFileSync(path.join(dir, "other.jpg"), "x");
    expect(findPhotos(dir)).toEqual({ hero: "/images/hero.jpg", bank: "/images/bank.webp" });
  });
});
