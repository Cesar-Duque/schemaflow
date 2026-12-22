import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Plus,
  X,
  Trash2,
  KeyRound,
  Link2,
  ArrowDown,
  Check,
  Database,
  Copy,
  Download,
} from "lucide-react";
import {
  blankField,
  key,
  palette,
  types,
  check,
  relation,
  sql,
  removeTable,
  type Table,
  type Model,
  type Field,
} from "./schema";
export type Action =
  | { type: "table"; table: Table }
  | { type: "link"; source?: string; field?: string; target?: string }
  | { type: "sql" | "title" | "reset" | "clear" | "import"; data?: Model };
type Props = {
  model: Model;
  action: Action;
  close: () => void;
  save: (m: Model) => void;
};
export function download(file: string, content: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([content], { type: "text/plain;charset=utf-8" }),
  );
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      className={wide ? "wide" : ""}
      aria-label={title}
      ref={ref}
      onCancel={close}
    >
      <header>
        <h2>{title}</h2>
        <button onClick={close} aria-label="Fechar">
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Editor({ model, action: a, close, save }: Props) {
  const [error, fail] = useState("");
  const [title, rename] = useState(model.title);
  const [table, set] = useState<Table | undefined>(
    a.type === "table" ? a.table : undefined,
  );
  const [deleting, remove] = useState(false);
  const [source, pick] = useState(
    (a.type === "link" && a.source) ||
      model.tables.find((t) => t.fields.length > 1)?.id ||
      "",
  );
  const [column, choose] = useState((a.type === "link" && a.field) || "");
  const [target, to] = useState((a.type === "link" && a.target) || "");
  const [copied, done] = useState(false);
  const [codeSelection, manual] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const t = model.tables.find((t) => t.id === source),
    f = t?.fields.find((f) => f.id === column);
  function attempt(get: () => Model) {
    try {
      save(check(get()));
    } catch (e) {
      fail((e as Error).message);
    }
  }
  const warning = error && <p role="alert">{error}</p>;
  const cancel = (
    <button type="button" className="outline" onClick={close}>
      Cancelar
    </button>
  );
  if (a.type === "sql") {
    const code = sql(model);
    return (
      <Modal close={close} title="Exportar SQL" wide>
        <div className="body">
          <div className="between">
            <b>PostgreSQL</b>
            <small>{model.tables.length} tabelas</small>
          </div>
          <textarea
            aria-label="SQL gerado"
            ref={textarea}
            readOnly
            value={code}
            spellCheck={false}
          />
          {codeSelection && <p>Texto selecionado. Use Ctrl+C para copiar.</p>}
        </div>
        <footer>
          <button
            className="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(code);
                done(true);
              } catch {
                textarea.current?.select();
                manual(true);
              }
            }}
          >
            {copied ? <Check /> : <Copy />}
            {copied ? "Copiado" : "Copiar SQL"}
          </button>
          <button
            className="primary"
            onClick={() => download("schema.sql", code)}
          >
            <Download />
            Baixar .sql
          </button>
        </footer>
      </Modal>
    );
  }
  if (a.type === "table" && table) {
    const exists = model.tables.some((t) => t.id === table.id);
    const patch = (id: string, d: Partial<Field>) =>
      set({
        ...table,
        fields: table.fields.map((f) => (f.id === id ? { ...f, ...d } : f)),
      });
    const incoming = model.tables.flatMap((x) =>
      x.fields.filter((c) => c.ref === table.id),
    ).length;
    return (
      <Modal
        close={close}
        title={
          deleting
            ? "Excluir tabela?"
            : exists
              ? "Editar tabela"
              : "Nova tabela"
        }
        wide={!deleting}
      >
        {deleting ? (
          <>
            <div className="body">
              <p>
                A tabela <b>{a.table.name}</b> e seus relacionamentos serão
                removidos. As colunas das outras tabelas serão preservadas.
              </p>
            </div>
            <footer>
              <button onClick={() => remove(false)}>Voltar</button>
              <button
                className="danger"
                onClick={() => save(removeTable(model, table.id))}
              >
                Confirmar exclusão
              </button>
            </footer>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              attempt(() => ({
                ...model,
                tables: exists
                  ? model.tables.map((x) => (x.id === table.id ? table : x))
                  : [...model.tables, table],
              }));
            }}
          >
            <div className="body">
              <div className="nameLine">
                <label>
                  Nome da tabela
                  <input
                    required
                    autoFocus
                    maxLength={63}
                    placeholder="ex. invoices"
                    value={table.name}
                    onChange={(e) => set({ ...table, name: e.target.value })}
                  />
                </label>
                <div className="colors">
                  {palette.map((color, i) => (
                    <button
                      type="button"
                      key={i}
                      aria-label={"Cor " + (i + 1)}
                      aria-pressed={table.color === i}
                      style={{ background: color }}
                      onClick={() => set({ ...table, color: i })}
                    >
                      {table.color === i && <Check />}
                    </button>
                  ))}
                </div>
              </div>
              <div className="between">
                <b>Colunas ({table.fields.length})</b>
                <small>PK · Chave primária</small>
              </div>
              <div className="fields">
                {table.fields.map((c, i) => (
                  <div className="field" key={c.id}>
                    <input
                      aria-label={"Coluna " + (i + 1)}
                      value={c.name}
                      maxLength={63}
                      placeholder="nome"
                      required
                      onChange={(e) => patch(c.id, { name: e.target.value })}
                    />
                    <select
                      aria-label={"Tipo " + (i + 1)}
                      value={c.type}
                      onChange={(e) =>
                        patch(c.id, { type: e.target.value as Field["type"] })
                      }
                    >
                      {types.map((type) => (
                        <option key={type}>{type}</option>
                      ))}
                    </select>
                    <button
                      className="pk"
                      type="button"
                      title="Definir como chave primária"
                      aria-label={"Chave primária " + (i + 1)}
                      aria-pressed={c.pk}
                      disabled={!!c.ref}
                      onClick={() =>
                        set({
                          ...table,
                          fields: table.fields.map((y) =>
                            y.id === c.id
                              ? {
                                  ...y,
                                  pk: true,
                                  required: true,
                                  unique: false,
                                }
                              : { ...y, pk: false },
                          ),
                        })
                      }
                    >
                      <KeyRound />
                      PK
                    </button>
                    <label>
                      <input
                        type="checkbox"
                        checked={c.required}
                        disabled={c.pk}
                        onChange={(e) =>
                          patch(c.id, { required: e.target.checked })
                        }
                      />
                      Obrig.
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={c.unique || c.pk}
                        disabled={c.pk}
                        onChange={(e) =>
                          patch(c.id, { unique: e.target.checked })
                        }
                      />
                      Única
                    </label>
                    <button
                      type="button"
                      disabled={c.pk}
                      aria-label={"Remover coluna " + (i + 1)}
                      onClick={() =>
                        set({
                          ...table,
                          fields: table.fields.filter((y) => y.id !== c.id),
                        })
                      }
                    >
                      <Trash2 />
                    </button>
                    {c.ref && (
                      <small className="linknote">
                        <Link2 /> Referência a{" "}
                        {model.tables.find((x) => x.id === c.ref)?.name}{" "}
                        <button
                          type="button"
                          onClick={() => patch(c.id, { ref: undefined })}
                        >
                          Desvincular
                        </button>
                      </small>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="secondary"
                disabled={table.fields.length >= 80}
                onClick={() =>
                  set({ ...table, fields: [...table.fields, blankField()] })
                }
              >
                <Plus />
                Adicionar coluna
              </button>
              {!!incoming && (
                <small>
                  {incoming} referência(s) apontam para a chave primária desta
                  tabela.
                </small>
              )}
              {warning}
            </div>
            <footer>
              {exists && (
                <button
                  type="button"
                  aria-label="Excluir tabela"
                  className="red"
                  onClick={() => remove(true)}
                >
                  <Trash2 />
                  Excluir
                </button>
              )}
              {cancel}
              <button className="primary">
                {exists ? "Salvar alterações" : "Criar tabela"}
              </button>
            </footer>
          </form>
        )}
      </Modal>
    );
  }
  if (a.type === "link") {
    const destinations = model.tables.filter((x) => key(x).type === f?.type);
    const edit = a.field && f?.ref;
    return (
      <Modal title={edit ? "Editar relação" : "Nova relação"} close={close}>
        <div className="body">
          <p>Escolha a coluna que guarda a referência e a tabela de destino.</p>
          <label>
            Tabela de origem
            <select
              value={source}
              disabled={!!a.field}
              onChange={(e) => {
                pick(e.target.value);
                choose("");
                to("");
              }}
            >
              <option value="">Selecione</option>
              {model.tables.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Chave estrangeira
            <select
              disabled={!!a.field}
              value={column}
              onChange={(e) => {
                choose(e.target.value);
                to("");
              }}
            >
              <option value="">Selecione uma coluna</option>
              {t?.fields
                .filter((c) => !c.pk)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.type}
                    {c.ref ? " (FK)" : ""}
                  </option>
                ))}
            </select>
          </label>
          {t && t.fields.length === 1 && (
            <small>
              Adicione uma coluna além da chave primária para criar o vínculo.
            </small>
          )}
          <div className="divider">
            <ArrowDown />
            {f?.unique ? "Um para um" : "Muitos para um"}
          </div>
          <label>
            Destino · chave primária
            <select
              value={target}
              disabled={!f}
              onChange={(e) => to(e.target.value)}
            >
              <option value="">Selecione uma tabela</option>
              {destinations.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}.{key(x).name} · {f?.type}
                </option>
              ))}
            </select>
          </label>
          {f && !destinations.length && (
            <small>Nenhuma chave primária com tipo {f.type}.</small>
          )}
          {f?.ref && f.ref !== target && (
            <p>Salvar vai substituir o vínculo atual desta coluna.</p>
          )}
          {warning}
        </div>
        <footer>
          {f?.ref && (
            <button
              className="red"
              onClick={() => attempt(() => relation(model, source, column))}
            >
              Desvincular
            </button>
          )}
          {cancel}
          <button
            className="primary"
            disabled={!destinations.some((x) => x.id === target)}
            onClick={() =>
              attempt(() => relation(model, source, column, target))
            }
          >
            Salvar relação
          </button>
        </footer>
      </Modal>
    );
  }
  if (a.type === "title")
    return (
      <Modal title="Renomear diagrama" close={close}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save({ ...model, title: title.trim() });
          }}
        >
          <div className="body">
            <label>
              Nome do diagrama
              <input
                required
                autoFocus
                maxLength={64}
                value={title}
                onChange={(e) => rename(e.target.value)}
              />
            </label>
          </div>
          <footer>
            {cancel}
            <button className="primary" disabled={!title.trim()}>
              Salvar
            </button>
          </footer>
        </form>
      </Modal>
    );
  if (a.type === "table") return null;
  return (
    <Modal
      title={
        a.type === "import"
          ? "Importar diagrama"
          : a.type === "clear"
            ? "Novo diagrama"
            : "Restaurar exemplo"
      }
      close={close}
    >
      <div className="body">
        <b>
          <Database /> {a.data?.title ?? "Sem título"} ·{" "}
          {a.data?.tables.length ?? 0} tabelas
        </b>
        <p>
          O diagrama atual será substituído. Você poderá desfazer a mudança até
          recarregar a página.
        </p>
      </div>
      <footer>
        {cancel}
        <button className="primary" onClick={() => save(a.data!)}>
          Confirmar
        </button>
      </footer>
    </Modal>
  );
}
