import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FieldError, fieldA11y } from "@/components/field-error";
import { ContactLeadForm } from "@/components/contact-lead-form";

const fe = { email: ["a valid email is required"], "structured.role": ["too long"] };

describe("field errors: render", () => {
  it("English: the field is invalid and linked to its message, which shows the server text", () => {
    const input = renderToStaticMarkup(createElement("input", { name: "email", ...fieldA11y(fe, "en", "email", "contact") }));
    expect(input).toContain('aria-invalid="true"');
    expect(input).toContain('aria-describedby="contact-email-error"');
    const msg = renderToStaticMarkup(createElement(FieldError, { fieldErrors: fe, locale: "en", name: "email", idPrefix: "contact" }));
    expect(msg).toContain('id="contact-email-error"');
    expect(msg).toContain("a valid email is required");
  });

  it("Arabic: the message is Arabic with no English", () => {
    const msg = renderToStaticMarkup(createElement(FieldError, { fieldErrors: fe, locale: "ar", name: "email", idPrefix: "contact" }));
    expect(msg).toMatch(/[\u0600-\u06FF]/);
    expect(msg).not.toMatch(/[A-Za-z]{3,}(?![^<]*>)/);
    expect(msg).not.toContain("valid email");
  });

  it("finds a structured.* key by the field name", () => {
    const input = renderToStaticMarkup(createElement("input", { name: "role", ...fieldA11y(fe, "en", "role", "enterprise") }));
    expect(input).toContain('aria-describedby="enterprise-role-error"');
  });

  it("a field with no error gets no aria attributes and no message", () => {
    const input = renderToStaticMarkup(createElement("input", { name: "name", ...fieldA11y(fe, "en", "name", "contact") }));
    expect(input).not.toContain("aria-");
    expect(renderToStaticMarkup(createElement(FieldError, { fieldErrors: fe, locale: "en", name: "name", idPrefix: "contact" }))).toBe("");
    expect(renderToStaticMarkup(createElement(FieldError, { fieldErrors: undefined, locale: "en", name: "email", idPrefix: "contact" }))).toBe("");
  });

  it("ignores a fieldErrors value that is not a list", () => {
    const bad = { email: "oops" } as unknown as Record<string, string[]>;
    expect(fieldA11y(bad, "en", "email", "contact")).toEqual({});
  });
});

describe("ContactLeadForm render", () => {
  it("English: fields, hint and no inline styles; no error shown before sending", () => {
    const html = renderToStaticMarkup(createElement(ContactLeadForm, { locale: "en" }));
    expect(html).toContain("Send an enquiry");
    expect(html).toContain('name="message"');
    expect(html).not.toContain("style=");
    expect(html).not.toContain("lead-field-error");
    expect(html).not.toContain('role="alert"');
  });
  it("Arabic: Arabic heading and button", () => {
    const html = renderToStaticMarkup(createElement(ContactLeadForm, { locale: "ar" }));
    expect(html).toContain("أرسل استفسارًا");
    expect(html).toContain("إرسال الاستفسار");
    expect(html).not.toContain("style=");
  });
});
