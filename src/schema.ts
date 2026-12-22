import { z } from "zod";
export const types = [
  "uuid",
  "bigint",
  "integer",
  "smallint",
  "text",
  "varchar(255)",
  "numeric(12,2)",
  "boolean",
  "date",
  "timestamp",
  "timestamptz",
  "jsonb",
  "real",
  "double precision",
] as const;
export const palette = [
  "#6656e8",
  "#147eec",
  "#0b9d81",
  "#e18320",
  "#d44883",
  "#769629",
] as const;
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const name = z.string().regex(/^[a-zA-Z_][a-zA-Z_0-9]{0,62}$/);
const column = z
  .object({
    id,
    name,
    type: z.enum(types),
    pk: z.boolean(),
    required: z.boolean(),
    unique: z.boolean(),
    ref: id.optional(),
  })
  .strict();
const table = z
  .object({
    id,
    name,
    color: z
      .number()
      .int()
      .min(0)
      .max(palette.length - 1),
    x: z.number().min(-100000).max(100000),
    y: z.number().min(-100000).max(100000),
    fields: z.array(column).min(1).max(80),
  })
  .strict();
const schema = z
  .object({
    version: z.literal(1),
    title: z.string().trim().min(1).max(64),
    tables: z.array(table).max(80),
  })
  .strict();
export type Model = z.infer<typeof schema>;
export type Table = z.infer<typeof table>;
export type Field = z.infer<typeof column>;
export const key = (t: Table) => t.fields.find((f) => f.pk)!;
export function check(value: unknown): Model {
  const parsed = schema.safeParse(value);
  if (!parsed.success)
    throw Error(
      "Modelo inválido. Use nomes de até 63 caracteres com letras sem acento, números e _ . Comece com letra ou _. Verifique os campos e os tipos.",
    );
  const model = parsed.data;
  const ids = new Set<string>(),
    names = new Set<string>();
  for (const t of model.tables) {
    if (ids.has(t.id) || names.has(t.name))
      throw Error("Tabelas repetidas. Escolha outro nome.");
    ids.add(t.id);
    names.add(t.name);
    if (t.fields.filter((f) => f.pk).length !== 1 || !key(t).required)
      throw Error("Escolha uma chave primária obrigatória por tabela.");
    if (
      new Set(t.fields.map((f) => f.name)).size !== t.fields.length ||
      new Set(t.fields.map((f) => f.id)).size !== t.fields.length
    )
      throw Error("Há colunas repetidas em " + t.name + ".");
  }
  for (const t of model.tables)
    for (const f of t.fields) {
      if (["ctid", "tableoid", "xmin", "xmax", "cmin", "cmax"].includes(f.name))
        throw Error(
          "O PostgreSQL reserva a coluna " + f.name + ". Escolha outro nome.",
        );
      if (!f.ref) continue;
      const target = model.tables.find((x) => x.id === f.ref);
      if (!target || key(target).type !== f.type || f.pk)
        throw Error(
          "Revise o vínculo de " +
            t.name +
            "." +
            f.name +
            ". A chave estrangeira deve ter o mesmo tipo da chave primária de destino.",
        );
    }
  return model;
}
export function sql(value: Model) {
  const m = check(value);
  const statements = m.tables.map(
    (t) =>
      'CREATE TABLE "' +
      t.name +
      '" (\n' +
      t.fields
        .map(
          (f) =>
            '  "' +
            f.name +
            '" ' +
            f.type.toUpperCase() +
            (f.pk
              ? " PRIMARY KEY"
              : (f.required ? " NOT NULL" : "") + (f.unique ? " UNIQUE" : "")),
        )
        .join(",\n") +
      "\n);",
  );
  for (const t of m.tables)
    for (const f of t.fields)
      if (f.ref) {
        const target = m.tables.find((x) => x.id === f.ref)!;
        statements.push(
          'ALTER TABLE "' +
            t.name +
            '" ADD FOREIGN KEY ("' +
            f.name +
            '") REFERENCES "' +
            target.name +
            '" ("' +
            key(target).name +
            '");',
        );
      }
  return statements.join("\n\n");
}
export function removeTable(m: Model, id: string): Model {
  return {
    ...m,
    tables: m.tables
      .filter((t) => t.id !== id)
      .map((t) => ({
        ...t,
        fields: t.fields.map((f) =>
          f.ref === id ? { ...f, ref: undefined } : f,
        ),
      })),
  };
}
export function relation(
  m: Model,
  tableId: string,
  fieldId: string,
  ref?: string,
): Model {
  const t = m.tables.find((t) => t.id === tableId),
    f = t?.fields.find((f) => f.id === fieldId);
  if (!t || !f || f.pk) throw Error("Selecione uma coluna sem chave primária.");
  return check({
    ...m,
    tables: m.tables.map((x) =>
      x === t
        ? { ...x, fields: x.fields.map((y) => (y === f ? { ...y, ref } : y)) }
        : x,
    ),
  });
}
export function blankField(pk = false): Field {
  return {
    id: crypto.randomUUID(),
    name: pk ? "id" : "",
    type: pk ? "uuid" : "text",
    pk,
    required: pk,
    unique: false,
  };
}
function sample(
  name: string,
  color: number,
  x: number,
  y: number,
  fields: [string, Field["type"], string?][],
): Table {
  return {
    id: name,
    name,
    color,
    x,
    y,
    fields: fields.map(([n, type, ref], i) => ({
      id: n,
      name: n,
      type,
      ref,
      pk: i === 0,
      required: n !== "description",
      unique: n === "email" || n === "sku",
    })),
  };
}
export const example: Model = {
  version: 1,
  title: "E-commerce",
  tables: [
    sample("customers", 1, 0, 312, [
      ["id", "uuid"],
      ["name", "varchar(255)"],
      ["email", "varchar(255)"],
      ["phone", "text"],
      ["created_at", "timestamp"],
    ]),
    sample("orders", 0, 365, 126, [
      ["id", "uuid"],
      ["customer_id", "uuid", "customers"],
      ["status", "varchar(255)"],
      ["total", "numeric(12,2)"],
      ["created_at", "timestamp"],
      ["updated_at", "timestamp"],
    ]),
    sample("order_items", 3, 730, 0, [
      ["id", "uuid"],
      ["order_id", "uuid", "orders"],
      ["product_id", "uuid", "products"],
      ["quantity", "integer"],
      ["unit_price", "numeric(12,2)"],
    ]),
    sample("products", 2, 730, 312, [
      ["id", "uuid"],
      ["name", "varchar(255)"],
      ["sku", "varchar(255)"],
      ["price", "numeric(12,2)"],
      ["stock", "integer"],
      ["description", "text"],
    ]),
    sample("payments", 4, 0, 0, [
      ["id", "uuid"],
      ["order_id", "uuid", "orders"],
      ["amount", "numeric(12,2)"],
      ["method", "varchar(255)"],
      ["paid_at", "timestamp"],
    ]),
  ],
};
