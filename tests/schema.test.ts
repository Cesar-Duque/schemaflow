import { expect, test } from "vitest";
import { check, example, relation, removeTable, sql } from "../src/schema";
test("JSON preserves the full model", () => {
  expect(check(JSON.parse(JSON.stringify(example)))).toEqual(example);
  expect(sql(example).match(/CREATE TABLE/g)).toHaveLength(5);
  expect(sql(example).match(/FOREIGN KEY/g)).toHaveLength(4);
});
test("renaming keeps links via stable IDs", () => {
  const m = structuredClone(example);
  m.tables[0].name = "select";
  expect(sql(m)).toContain('REFERENCES "select" ("id")');
});
test("removing a table clears inbound references only", () => {
  const m = removeTable(example, "orders");
  expect(sql(m).match(/FOREIGN KEY/g)).toHaveLength(1);
  expect(sql(m)).toContain('REFERENCES "products"');
});
test("unlink and relink", () => {
  const m = relation(example, "orders", "customer_id");
  expect(sql(m).match(/FOREIGN KEY/g)).toHaveLength(3);
  expect(relation(m, "orders", "customer_id", "customers")).toEqual(example);
});
test("reject invalid links", () => {
  for (const [field, target] of [
    ["status", "customers"],
    ["id", "customers"],
    ["customer_id", "missing"],
  ])
    expect(() => relation(example, "orders", field, target)).toThrow();
});
test.each(["id", "ctid", "a;", "a".repeat(64)])(
  "reject invalid or duplicate field %s",
  (name) => {
    const m = structuredClone(example);
    m.tables[0].fields[1].name = name;
    expect(() => sql(m)).toThrow();
  },
);
test("reject missing primary key and untrusted SQL types", () => {
  const m = structuredClone(example);
  const f = m.tables[0].fields[0];
  f.pk = false;
  expect(() => check(m)).toThrow();
  f.pk = true;
  Object.assign(f, { type: "text); DROP TABLE x; --" });
  expect(() => check(m)).toThrow();
});
