import { describe, expect, it } from "vitest";
import { grade, validateSchemaSubset } from "../../../src/graders/index";
import type { StructuredOutputSpec } from "../../../src/graders/index";

const invoice: StructuredOutputSpec = {
  kind: "structured-output",
  jsonSchema: {
    type: "object",
    required: ["vendor", "total", "currency"],
    additionalProperties: false,
    properties: {
      vendor: { type: "string", minLength: 1 },
      total: { type: "number", minimum: 0 },
      currency: { type: "string", enum: ["USD", "EUR"] },
      lineItems: { type: "array", minItems: 1, items: { type: "string" } },
    },
  },
  semanticChecks: [{ path: "currency", op: "eq", value: "USD" }],
};

const good = { vendor: "Acme", total: 42.5, currency: "USD", lineItems: ["paper"] };

describe("structured-output grader", () => {
  it("passes a parsed object that validates and meets semantic checks", () => {
    const r = grade(invoice, good);
    expect(r.pass).toBe(true);
    expect(r.score01).toBe(1);
    expect(r.checks).toHaveLength(2); // schema + 1 semantic check
  });

  it("passes a JSON string submission (parses it first)", () => {
    expect(grade(invoice, JSON.stringify(good)).pass).toBe(true);
  });

  it("unparseable JSON string fails with the unparseable key", () => {
    const r = grade(invoice, "{vendor: Acme,}");
    expect(r.pass).toBe(false);
    expect(r.feedback[0].key).toBe("structured-output.unparseable");
  });

  it("missing required field fails the schema check and names the field", () => {
    const { total: _dropped, ...rest } = good;
    const r = grade(invoice, rest);
    expect(r.pass).toBe(false);
    expect(r.checks[0].pass).toBe(false);
    expect(r.checks[0].message).toContain("total");
  });

  it("wrong field type fails the schema check", () => {
    const r = grade(invoice, { ...good, total: "42.50" });
    expect(r.pass).toBe(false);
    expect(r.checks[0].message).toContain("total");
  });

  it("enum violation fails", () => {
    const r = grade(invoice, { ...good, currency: "GBP" });
    expect(r.pass).toBe(false);
  });

  it("additionalProperties:false rejects unexpected fields", () => {
    const r = grade(invoice, { ...good, surprise: true });
    expect(r.pass).toBe(false);
    expect(r.checks[0].message).toContain("surprise");
  });

  it("schema-valid output can still fail a semantic check", () => {
    const r = grade(invoice, { ...good, currency: "EUR" }); // EUR is schema-valid…
    expect(r.checks[0].pass).toBe(true); // …schema passes
    expect(r.checks[1].pass).toBe(false); // …but the semantic check wants USD
    expect(r.pass).toBe(false);
    expect(r.feedback.some((f) => f.key === "structured-output.mismatch")).toBe(true);
  });

  it("empty string submission is unparseable; empty object fails required fields", () => {
    expect(grade(invoice, "").feedback[0].key).toBe("structured-output.unparseable");
    expect(grade(invoice, {}).pass).toBe(false);
  });

  it("integer vs number: integer schema rejects 1.5, accepts 2", () => {
    const schema = { type: "object", properties: { count: { type: "integer" } } } as const;
    expect(validateSchemaSubset({ count: 1.5 }, schema)).not.toHaveLength(0);
    expect(validateSchemaSubset({ count: 2 }, schema)).toHaveLength(0);
  });

  it("array item schemas are checked per element with indexed paths", () => {
    const r = grade(invoice, { ...good, lineItems: ["ok", 7] });
    expect(r.pass).toBe(false);
    expect(r.checks[0].message).toContain("lineItems.1");
  });

  it("pattern and length keywords are honoured", () => {
    const schema = { type: "string", pattern: "^[A-Z]{3}$", minLength: 3, maxLength: 3 } as const;
    expect(validateSchemaSubset("USD", schema)).toHaveLength(0);
    expect(validateSchemaSubset("usd", schema)).not.toHaveLength(0);
    expect(validateSchemaSubset("USDD", schema)).not.toHaveLength(0);
  });
});
