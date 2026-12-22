import {
  useState,
  useEffect,
  useMemo,
  useRef,
  createContext,
  useContext,
  type CSSProperties,
} from "react";
import { createRoot } from "react-dom/client";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Handle,
  Position,
  ConnectionMode,
  useReactFlow,
  useNodesState,
  useNodeConnections,
  MiniMap,
  type Connection,
  type Node,
  type NodeProps,
  type Edge,
} from "@xyflow/react";
import {
  Undo2,
  Redo2,
  Table2,
  Plus,
  KeyRound,
  Link2,
  Ellipsis,
  CheckCheck,
  Search,
  ChevronDown,
  Download,
  Upload,
  FilePlus2,
  RotateCcw,
  Maximize,
  Minus,
  PanelLeft,
  GitFork,
  Database,
  CodeXml,
  MousePointer2,
  Hand,
  ArrowRight,
  Network,
  CircleHelp,
  Check,
  Pencil,
  FileJson,
  X,
} from "lucide-react";
import {
  type Table,
  type Model,
  blankField,
  example,
  palette,
  check,
  relation,
  key,
} from "./schema";
import { Editor, download, type Action } from "./Editor";
import "@xyflow/react/dist/style.css";
import "./style.css";
const store = "schemaflow-model-v1";
const blank: Model = { version: 1, title: "Sem título", tables: [] };
function init() {
  try {
    const raw = localStorage.getItem(store);
    return { model: raw ? check(JSON.parse(raw)) : example, problem: false };
  } catch {
    return { model: example, problem: true };
  }
}
type Card = Node<{ table: Table }, "entity">;
const Open = createContext<(a: Action) => void>(() => {});
function Entity({ data: { table: t }, selected }: NodeProps<Card>) {
  const open = useContext(Open);
  const linked = new Set(
    useNodeConnections().flatMap((edge) => [
      edge.source === t.id ? edge.sourceHandle : null,
      edge.target === t.id ? edge.targetHandle : null,
    ]),
  );
  const edit = () => open({ type: "table", table: t });
  return (
    <div
      className={"entity" + (selected ? " chosen" : "")}
      style={{ "--tone": palette[t.color] } as CSSProperties}
    >
      <div className="cap" onDoubleClick={edit}>
        <Table2 />
        <strong>{t.name}</strong>
        <button
          className="nodrag"
          aria-label={"Editar " + t.name}
          onClick={edit}
        >
          <Ellipsis />
        </button>
      </div>
      {t.fields.map((c) => (
        <div className="col" key={c.id} onDoubleClick={edit}>
          {[Position.Left, Position.Right].map((p) => (
            <Handle
              className={linked.has(c.id + ":" + p) ? "linked" : ""}
              key={p}
              position={p}
              id={c.id + ":" + p}
              type={c.pk ? "target" : "source"}
              title={c.name + " · arraste até uma chave compatível"}
            />
          ))}
          {c.pk ? (
            <KeyRound className="yellow" />
          ) : c.ref ? (
            <Link2 className="purple" />
          ) : (
            <span className="dot" />
          )}
          <span title={c.name}>{c.name}</span>
          <small>{c.type}</small>
        </div>
      ))}
    </div>
  );
}
const nodeTypes = { entity: Entity };
function makeNodes(m: Model): Card[] {
  return m.tables.map((t) => ({
    id: t.id,
    type: "entity",
    data: { table: t },
    position: { x: t.x, y: t.y },
    dragHandle: ".cap",
    ariaLabel: t.name,
  }));
}
function App() {
  const [first] = useState(init);
  const [model, set] = useState(first.model);
  const [status, state] = useState(
    first.problem ? "Sem salvamento" : "Salvo localmente",
  );
  const [err, fail] = useState(
    first.problem
      ? "O navegador não conseguiu abrir os dados locais. Exporte uma cópia antes de sair."
      : "",
  );
  const [past, back] = useState<Model[]>([]),
    [future, next] = useState<Model[]>([]);
  const [action, open] = useState<Action | null>(null),
    [menu, show] = useState(false),
    [help, helpShow] = useState(false);
  const [q, filter] = useState(""),
    [side, toggle] = useState(() => window.innerWidth > 760),
    [hand, pan] = useState(false);
  const [zoom, scale] = useState(1);
  const file = useRef<HTMLInputElement>(null);
  const flow = useReactFlow<Card>();
  const [nodes, setNodes, onNodesChange] = useNodesState<Card>(
    makeNodes(model),
  );
  function fit() {
    void flow.fitView({ padding: 0.15, maxZoom: 1.12, duration: 300 });
  }
  useEffect(() => {
    setNodes(makeNodes(model));
  }, [model, setNodes]);
  function commit(m: Model, step: "edit" | "undo" | "redo" = "edit") {
    const value = check(m);
    back(step === "undo" ? past.slice(0, -1) : [...past.slice(-29), model]);
    next(
      step === "undo"
        ? [...future, model]
        : step === "redo"
          ? future.slice(0, -1)
          : [],
    );
    set(value);
    open(null);
    show(false);
    fail("");
    filter("");
    try {
      if (first.problem) throw Error();
      localStorage.setItem(store, JSON.stringify(value));
      state("Salvo localmente");
    } catch {
      state("Sem salvamento");
      fail("Não foi possível salvar no navegador. Baixe seu diagrama em JSON.");
    }
  }
  const undo = () => {
    if (past.length) commit(past.at(-1)!, "undo");
  };
  const redo = () => {
    if (future.length) commit(future.at(-1)!, "redo");
  };
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (
        action ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      if (e.key === "Escape") {
        show(false);
        helpShow(false);
      }
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === "z") {
          e.preventDefault();
          e.shiftKey ? redo() : undo();
        }
        if (e.key.toLowerCase() === "y") {
          e.preventDefault();
          redo();
        }
      }
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  });
  const tables = model.tables;
  const links = useMemo(
    () =>
      tables.flatMap((t) =>
        t.fields.flatMap((c) =>
          c.ref ? [{ t, c, target: tables.find((r) => r.id === c.ref)! }] : [],
        ),
      ),
    [tables],
  );
  function editLink(link: (typeof links)[number]) {
    open({
      type: "link",
      source: link.t.id,
      field: link.c.id,
      target: link.target.id,
    });
  }
  const edges: Edge[] = links.map(({ t, c, target: r }) => {
    const a = nodes.find((n) => n.id === t.id)?.position ?? t,
      b = nodes.find((n) => n.id === r.id)?.position ?? r;
    const vertical = Math.abs(a.x - b.x) < 275;
    const left = vertical ? a.x < 300 : a.x > b.x;
    const side = left ? "left" : "right",
      other = vertical ? side : left ? "right" : "left";
    return {
      id: t.id + ":" + c.id,
      source: t.id,
      target: r.id,
      sourceHandle: c.id + ":" + side,
      targetHandle: key(r).id + ":" + other,
      type: "smoothstep",
      pathOptions: { borderRadius: 14, offset: vertical ? 30 : 24 },
      style: { stroke: palette[t.color], strokeWidth: 2 },
      interactionWidth: 20,
      ariaLabel: t.name + "." + c.name + " → " + r.name,
    };
  });
  function connect(con: Connection) {
    const endpoints = [
      { id: con.source, h: con.sourceHandle },
      { id: con.target, h: con.targetHandle },
    ].map((p) => {
      const t = tables.find((t) => t.id === p.id)!;
      return { t, c: t.fields.find((f) => f.id === p.h?.split(":")[0])! };
    });
    const src = endpoints.find((e) => !e.c.pk),
      dest = endpoints.find((e) => e.c.pk);
    if (!src || !dest || src.c.type !== dest.c.type) {
      fail("Ligue uma coluna à chave primária de mesmo tipo.");
      return;
    }
    if (src.c.ref) {
      open({
        type: "link",
        source: src.t.id,
        field: src.c.id,
        target: dest.t.id,
      });
      return;
    }
    commit(relation(model, src.t.id, src.c.id, dest.t.id));
  }
  function focus(t: Table) {
    if (window.innerWidth <= 760) toggle(false);
    flow.setCenter(t.x + 135, t.y + 25 + t.fields.length * 18, {
      zoom: 1.08,
      duration: 350,
    });
    setNodes((ns) => ns.map((n) => ({ ...n, selected: n.id === t.id })));
  }
  function add() {
    const rect = document.querySelector(".canvas")!.getBoundingClientRect();
    const p = flow.screenToFlowPosition({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
    let x = p.x - 130,
      y = p.y - 80;
    while (
      tables.some(
        (t) =>
          Math.abs(x - t.x) < 290 &&
          y < t.y + 70 + 36 * t.fields.length &&
          y + 120 > t.y,
      )
    )
      y += 140;
    open({
      type: "table",
      table: {
        id: crypto.randomUUID(),
        name: "",
        x,
        y,
        color: tables.length % palette.length,
        fields: [blankField(true)],
      },
    });
  }
  async function read(f: File) {
    try {
      if (f.size > 3000000) throw Error();
      const data = check(JSON.parse(await f.text()));
      open({ type: "import", data });
    } catch {
      fail(
        "JSON inválido. Use um diagrama exportado pelo SchemaFlow de até 3 MB.",
      );
    }
  }
  function save(m: Model) {
    const reframe =
      action?.type === "reset" ||
      action?.type === "import" ||
      action?.type === "clear" ||
      m.tables.length !== tables.length;
    commit(m);
    if (window.innerWidth <= 760) toggle(false);
    if (reframe) requestAnimationFrame(() => requestAnimationFrame(fit));
  }
  const filtered = tables.filter((t) =>
    t.name.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <Open.Provider value={open}>
      <div
        className="app"
        onClick={() => {
          show(false);
          helpShow(false);
        }}
      >
        <header className="top">
          <div className="brand">
            <img src={import.meta.env.BASE_URL + "mark.svg"} alt="" />
            <b>
              Schema<span>Flow</span>
            </b>
          </div>
          <button
            className="icon"
            title="Mostrar ou ocultar painel"
            aria-label="Alternar painel"
            onClick={() => toggle(!side)}
          >
            <PanelLeft />
          </button>
          <div className="project">
            <button
              aria-expanded={menu}
              onClick={(e) => {
                e.stopPropagation();
                show(!menu);
              }}
            >
              <strong>{model.title}</strong>
              <ChevronDown />
            </button>
            {menu && (
              <div className="dropdown">
                <button onClick={() => open({ type: "title" })}>
                  <Pencil />
                  Renomear
                </button>
                <button onClick={() => open({ type: "clear", data: blank })}>
                  <FilePlus2 />
                  Novo diagrama
                </button>
                <button onClick={() => file.current?.click()}>
                  <Upload />
                  Importar JSON
                </button>
                <button
                  onClick={() =>
                    download("schemaflow.json", JSON.stringify(model, null, 2))
                  }
                >
                  <FileJson />
                  Baixar JSON
                </button>
                <button onClick={() => open({ type: "reset", data: example })}>
                  <RotateCcw />
                  Restaurar exemplo
                </button>
              </div>
            )}
            <input
              hidden
              type="file"
              ref={file}
              accept=".json"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void read(f);
                e.target.value = "";
              }}
            />
          </div>
          <span className="saved">
            <CheckCheck />
            {status}
          </span>
          <div className="actions">
            <button
              aria-label="Desfazer"
              title="Desfazer (Ctrl+Z)"
              disabled={!past.length}
              onClick={undo}
            >
              <Undo2 />
            </button>
            <button
              aria-label="Refazer"
              title="Refazer (Ctrl+Shift+Z)"
              disabled={!future.length}
              onClick={redo}
            >
              <Redo2 />
            </button>
          </div>
          <button
            className="primary sql"
            disabled={!tables.length}
            onClick={() => open({ type: "sql" })}
          >
            <CodeXml />
            <span>Exportar </span>SQL
          </button>
        </header>
        <div className="workspace">
          {side && (
            <>
              <div className="shade" onClick={() => toggle(false)} />
              <aside>
                <div className="sidebarTop">
                  <button
                    className="primary"
                    disabled={tables.length >= 80}
                    onClick={add}
                  >
                    <Plus />
                    Nova tabela
                  </button>
                  <div className="search">
                    <Search />
                    <input
                      placeholder="Buscar tabelas..."
                      aria-label="Buscar tabelas"
                      value={q}
                      onChange={(e) => filter(e.target.value)}
                    />
                    {q && (
                      <button onClick={() => filter("")} aria-label="Limpar">
                        <X />
                      </button>
                    )}
                  </div>
                </div>
                <div className="list">
                  <div className="sectionTitle">
                    Tabelas <span>{tables.length}</span>
                  </div>
                  {filtered.map((t) => (
                    <div className="item" key={t.id}>
                      <button
                        onClick={() => focus(t)}
                        title={"Localizar " + t.name}
                      >
                        <Table2 color={palette[t.color]} />
                        <span>{t.name}</span>
                      </button>
                      <button
                        aria-label={"Propriedades de " + t.name}
                        onClick={() => open({ type: "table", table: t })}
                      >
                        <Ellipsis />
                      </button>
                    </div>
                  ))}
                  {!filtered.length && (
                    <small>
                      {q
                        ? "Nenhuma tabela encontrada."
                        : "Adicione a primeira tabela."}
                    </small>
                  )}
                  <div className="sectionTitle rel">
                    Relações <span>{links.length}</span>
                    <button
                      aria-label="Nova relação"
                      disabled={!tables.length}
                      onClick={() => open({ type: "link" })}
                    >
                      <Plus />
                    </button>
                  </div>
                  {links.map((l) => (
                    <button
                      key={l.t.id + ":" + l.c.id}
                      className="relation"
                      title={
                        l.t.name +
                        "." +
                        l.c.name +
                        " → " +
                        l.target.name +
                        "." +
                        key(l.target).name
                      }
                      onClick={() => editLink(l)}
                    >
                      <GitFork />
                      <span>{l.t.name}</span>
                      <ArrowRight />
                      <span>{l.target.name}</span>
                    </button>
                  ))}
                  {!links.length && (
                    <small>
                      Ligue uma coluna à chave primária de outra tabela.
                    </small>
                  )}
                </div>
                <div className="asideFoot">
                  <Database />
                  PostgreSQL
                  <a
                    title="Ver no GitHub"
                    href="https://github.com/Cesar-Duque/schemaflow"
                    target="_blank"
                    rel="noreferrer"
                  >
                    GitHub ↗
                  </a>
                </div>
              </aside>
            </>
          )}
          <div className="canvas">
            <ReactFlow<Card>
              nodes={nodes}
              nodeTypes={nodeTypes}
              edges={edges}
              onNodesChange={onNodesChange}
              onNodeDragStop={(_, n, dragged) => {
                const changes = dragged.length ? dragged : [n];
                const updated = tables.map((t) => {
                  const moved = changes.find((x) => x.id === t.id);
                  return moved ? { ...t, ...moved.position } : t;
                });
                if (
                  updated.some(
                    (t, i) => t.x !== tables[i].x || t.y !== tables[i].y,
                  )
                )
                  commit({ ...model, tables: updated });
              }}
              connectionMode={ConnectionMode.Loose}
              onConnect={connect}
              onEdgeClick={(_, e) => {
                const link = links.find((l) => e.id === l.t.id + ":" + l.c.id);
                if (link) editLink(link);
              }}
              onMove={(_, v) => scale(v.zoom)}
              fitView
              fitViewOptions={{ padding: 0.15, maxZoom: 1.12 }}
              panOnDrag
              selectionOnDrag={false}
              nodesDraggable={!hand}
              elementsSelectable={!hand}
              nodesConnectable={!hand}
              minZoom={0.1}
              maxZoom={2}
              deleteKeyCode={null}
              nodeExtent={[
                [-99000, -99000],
                [99000, 99000],
              ]}
            >
              <Background gap={20} size={1.2} color="#c9cfde" />
              {tables.length > 5 && (
                <MiniMap
                  pannable
                  zoomable
                  nodeColor={(n) =>
                    palette[(n.data as Card["data"]).table.color]
                  }
                  nodeBorderRadius={8}
                  maskColor="rgba(235,238,247,.72)"
                />
              )}
            </ReactFlow>
            {!tables.length && (
              <div className="empty">
                <Network />
                <h2>Seu diagrama começa aqui</h2>
                <button className="primary" onClick={add}>
                  <Plus />
                  Criar tabela
                </button>
              </div>
            )}
            <div className="toolbar">
              <button
                title="Selecionar"
                aria-label="Selecionar"
                aria-pressed={!hand}
                onClick={() => pan(false)}
              >
                <MousePointer2 />
              </button>
              <button
                title="Mover tela"
                aria-label="Mover tela"
                aria-pressed={hand}
                onClick={() => pan(true)}
              >
                <Hand />
              </button>
              <i />
              <button
                disabled={!tables.length}
                onClick={() => open({ type: "link" })}
                aria-label="Criar relação"
                title="Criar relação"
              >
                <GitFork />
              </button>
              <i />
              <button onClick={() => flow.zoomOut()} aria-label="Reduzir">
                <Minus />
              </button>
              <button title="Zoom original" onClick={() => flow.zoomTo(1)}>
                {Math.round(zoom * 100)}%
              </button>
              <button onClick={() => flow.zoomIn()} aria-label="Ampliar">
                <Plus />
              </button>
              <button
                aria-label="Ajustar à tela"
                title="Ajustar à tela"
                onClick={fit}
              >
                <Maximize />
              </button>
            </div>
            <div className="hint">
              <button
                aria-label="Ajuda"
                onClick={(e) => {
                  e.stopPropagation();
                  helpShow(!help);
                }}
              >
                <CircleHelp />
              </button>
              {help && (
                <div>
                  <b>Como usar</b>
                  <p>
                    Arraste os títulos para posicionar as tabelas. Clique nos
                    três pontos para editar.
                  </p>
                  <p>
                    Arraste o ponto de uma coluna até uma chave primária do
                    mesmo tipo ou use o botão de relação.
                  </p>
                  <p>
                    Clique numa linha para editar o vínculo. No menu do
                    diagrama, salve uma cópia JSON.
                  </p>
                </div>
              )}
            </div>
            {err && (
              <button role="alert" onClick={() => fail("")}>
                {err}
                <X />
              </button>
            )}
          </div>
        </div>
        {action && (
          <Editor
            model={model}
            action={action}
            close={() => open(null)}
            save={save}
          />
        )}
      </div>
    </Open.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  <ReactFlowProvider>
    <App />
  </ReactFlowProvider>,
);
