import { example, sql } from "../src/schema.ts";
const cyclic = structuredClone(example);
const t = cyclic.tables[0];
t.name = "select";
for (const [name, ref] of [
  ["order", "orders"],
  ["parent", "customers"],
]) {
  t.fields.push({
    id: name,
    name,
    type: "uuid",
    required: false,
    pk: false,
    unique: false,
    ref,
  });
}
for (const m of [example, cyclic])
  console.log("BEGIN;\n" + sql(m) + "\nROLLBACK;");
