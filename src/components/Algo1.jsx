import { useState, useEffect, useRef, useCallback } from "react";

// ─── A* CORE ───────────────────────────────────────────────────────────────

class PriorityQueue {
  constructor() { this.items = []; }
  enqueue(el, priority) {
    this.items.push({ el, priority });
    this.items.sort((a, b) => a.priority - b.priority);
  }
  dequeue() { return this.items.shift()?.el; }
  has(el) { return this.items.some(i => i.el === el); }
  get size() { return this.items.length; }
}

function heuristic(type, a, b) {
  const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
  switch (type) {
    case "manhattan":  return dx + dy;
    case "euclidean":  return Math.sqrt(dx*dx + dy*dy);
    case "chebyshev":  return Math.max(dx, dy);
    case "dijkstra":   return 0;
    default:           return 0;
  }
}

function astarGraph(nodes, edges, startId, endId, hType) {
  const nodeMap = Object.fromEntries(nodes.map(n => [n.id, n]));
  const adj = {};
  nodes.forEach(n => { adj[n.id] = []; });
  edges.forEach(e => {
    if (adj[e.from] && adj[e.to]) {
      adj[e.from].push({ id: e.to, cost: Number(e.cost) });
      adj[e.to].push({ id: e.from, cost: Number(e.cost) });
    }
  });

  const steps = [];
  const openSet = new PriorityQueue();
  const closedSet = new Set();
  const gScore = {}, fScore = {}, cameFrom = {};

  nodes.forEach(n => { gScore[n.id] = Infinity; fScore[n.id] = Infinity; });
  gScore[startId] = 0;
  fScore[startId] = heuristic(hType, nodeMap[startId], nodeMap[endId]);
  openSet.enqueue(startId, fScore[startId]);

  while (openSet.size > 0) {
    const current = openSet.dequeue();
    const openIds = openSet.items.map(i => i.el);
    steps.push({ current, openSet: [...openIds], closedSet: [...closedSet], cameFrom: { ...cameFrom }, gScore: { ...gScore } });

    if (current === endId) {
      const path = [];
      let c = current;
      while (c) { path.unshift(c); c = cameFrom[c]; }
      steps.push({ current, openSet: [...openIds], closedSet: [...closedSet], cameFrom: { ...cameFrom }, gScore: { ...gScore }, path });
      return steps;
    }

    closedSet.add(current);
    (adj[current] || []).forEach(({ id: neighbor, cost }) => {
      if (closedSet.has(neighbor)) return;
      const tentative = gScore[current] + cost;
      if (tentative < gScore[neighbor]) {
        cameFrom[neighbor] = current;
        gScore[neighbor] = tentative;
        fScore[neighbor] = tentative + heuristic(hType, nodeMap[neighbor], nodeMap[endId]);
        openSet.enqueue(neighbor, fScore[neighbor]);
      }
    });
  }
  steps.push({ current: null, openSet: [], closedSet: [...closedSet], cameFrom: {}, gScore: {}, noPath: true });
  return steps;
}

function astarMaze(grid, rows, cols, hType, diagonal) {
  const key = (r, c) => `${r},${c}`;
  const dirs = [[0,1],[1,0],[0,-1],[-1,0]];
  if (diagonal) dirs.push(...[[1,1],[1,-1],[-1,1],[-1,-1]]);

  let start, end;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (grid[r][c].type === "start") start = [r, c];
      if (grid[r][c].type === "end")   end   = [r, c];
    }
  if (!start || !end) return [];

  const steps = [];
  const openSet = new PriorityQueue();
  const closedSet = new Set();
  const gScore = {}, fScore = {}, cameFrom = {};

  const kStart = key(...start), kEnd = key(...end);
  gScore[kStart] = 0;
  fScore[kStart] = heuristic(hType, { x: start[1], y: start[0] }, { x: end[1], y: end[0] });
  openSet.enqueue(kStart, fScore[kStart]);

  while (openSet.size > 0) {
    const ck = openSet.dequeue();
    const [cr, cc] = ck.split(",").map(Number);
    const openKeys = openSet.items.map(i => i.el);

    steps.push({ current: ck, openSet: new Set(openKeys), closedSet: new Set([...closedSet]), cameFrom: { ...cameFrom } });

    if (ck === kEnd) {
      const path = new Set();
      let c = ck;
      while (c) { path.add(c); c = cameFrom[c]; }
      steps.push({ current: ck, openSet: new Set(openKeys), closedSet: new Set([...closedSet]), cameFrom: { ...cameFrom }, path });
      return steps;
    }

    closedSet.add(ck);
    dirs.forEach(([dr, dc]) => {
      const nr = cr + dr, nc = cc + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) return;
      if (grid[nr][nc].type === "wall") return;
      const nk = key(nr, nc);
      if (closedSet.has(nk)) return;
      const cost = (Math.abs(dr) + Math.abs(dc) === 2) ? 1.414 : 1;
      const tentative = (gScore[ck] ?? Infinity) + cost;
      if (tentative < (gScore[nk] ?? Infinity)) {
        cameFrom[nk] = ck;
        gScore[nk] = tentative;
        fScore[nk] = tentative + heuristic(hType, { x: nc, y: nr }, { x: end[1], y: end[0] });
        openSet.enqueue(nk, fScore[nk]);
      }
    });
  }
  steps.push({ current: null, openSet: new Set(), closedSet: new Set([...closedSet]), cameFrom: {}, noPath: true });
  return steps;
}

// ─── STYLES ────────────────────────────────────────────────────────────────

const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=DM+Sans:wght@300;400;600&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg: #0a0c10;
    --surface: #111520;
    --surface2: #1a1f2e;
    --border: #2a3040;
    --accent: #00e5ff;
    --accent2: #ff6b35;
    --green: #39ff14;
    --red: #ff3366;
    --yellow: #ffd700;
    --blue: #4488ff;
    --gray: #556070;
    --text: #e8eaf0;
    --text2: #8892a4;
    --mono: 'Space Mono', monospace;
    --sans: 'DM Sans', sans-serif;
  }

  body { background: var(--bg); color: var(--text); font-family: var(--sans); }

  .app {
    min-height: 100vh;
    display: grid;
    grid-template-rows: auto 1fr;
  }

  .header {
    padding: 14px 28px;
    display: flex;
    align-items: center;
    gap: 16px;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
  }

  .header-logo {
    font-family: var(--mono);
    font-size: 22px;
    font-weight: 700;
    color: var(--accent);
    letter-spacing: -1px;
  }

  .header-logo span { color: var(--accent2); }

  .header-sub {
    font-size: 11px;
    color: var(--text2);
    font-family: var(--mono);
    letter-spacing: 2px;
    text-transform: uppercase;
  }

  .tabs {
    display: flex;
    gap: 4px;
    margin-left: auto;
  }

  .tab {
    padding: 7px 20px;
    font-family: var(--mono);
    font-size: 12px;
    letter-spacing: 1px;
    background: transparent;
    border: 1px solid var(--border);
    color: var(--text2);
    cursor: pointer;
    transition: all .2s;
    text-transform: uppercase;
  }

  .tab.active {
    background: var(--accent);
    border-color: var(--accent);
    color: #000;
    font-weight: 700;
  }

  .tab:hover:not(.active) {
    border-color: var(--accent);
    color: var(--accent);
  }

  .main {
    display: grid;
    grid-template-columns: 340px 1fr;
    height: calc(100vh - 57px);
    overflow: hidden;
  }

  .sidebar {
    background: var(--surface);
    border-right: 1px solid var(--border);
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 0;
  }

  .sidebar::-webkit-scrollbar { width: 4px; }
  .sidebar::-webkit-scrollbar-track { background: var(--surface); }
  .sidebar::-webkit-scrollbar-thumb { background: var(--border); border-radius: 2px; }

  .section {
    border-bottom: 1px solid var(--border);
    padding: 16px;
  }

  .section-title {
    font-family: var(--mono);
    font-size: 10px;
    letter-spacing: 2px;
    text-transform: uppercase;
    color: var(--text2);
    margin-bottom: 12px;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .section-title::after {
    content: '';
    flex: 1;
    height: 1px;
    background: var(--border);
  }

  .table-wrap { overflow-x: auto; }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
    font-family: var(--mono);
  }

  th {
    padding: 6px 8px;
    text-align: left;
    background: var(--surface2);
    color: var(--text2);
    font-size: 10px;
    letter-spacing: 1px;
    border-bottom: 1px solid var(--border);
  }

  td { padding: 2px 4px; border-bottom: 1px solid var(--border); }

  td input {
    background: transparent;
    border: 1px solid transparent;
    color: var(--text);
    font-family: var(--mono);
    font-size: 12px;
    padding: 4px 6px;
    width: 100%;
    transition: border-color .15s;
    outline: none;
  }

  td input:focus { border-color: var(--accent); background: rgba(0,229,255,.05); }

  .btn {
    padding: 7px 14px;
    font-family: var(--mono);
    font-size: 11px;
    letter-spacing: 1px;
    text-transform: uppercase;
    border: 1px solid;
    cursor: pointer;
    transition: all .18s;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .btn-sm { padding: 4px 10px; font-size: 10px; }

  .btn-accent { border-color: var(--accent); color: var(--accent); background: transparent; }
  .btn-accent:hover { background: var(--accent); color: #000; }

  .btn-green { border-color: var(--green); color: var(--green); background: transparent; }
  .btn-green:hover { background: var(--green); color: #000; }

  .btn-red { border-color: var(--red); color: var(--red); background: transparent; }
  .btn-red:hover { background: var(--red); color: #fff; }

  .btn-orange { border-color: var(--accent2); color: var(--accent2); background: transparent; }
  .btn-orange:hover { background: var(--accent2); color: #000; }

  .btn-ghost { border-color: var(--border); color: var(--text2); background: transparent; }
  .btn-ghost:hover { border-color: var(--text2); color: var(--text); }

  .btn-row { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 10px; }

  .heuristic-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }

  .heur-btn {
    padding: 8px;
    background: var(--surface2);
    border: 1px solid var(--border);
    color: var(--text2);
    cursor: pointer;
    font-family: var(--mono);
    font-size: 10px;
    text-align: left;
    transition: all .15s;
    letter-spacing: .5px;
  }

  .heur-btn.active { border-color: var(--accent); color: var(--accent); background: rgba(0,229,255,.08); }
  .heur-btn:hover:not(.active) { border-color: var(--border); color: var(--text); }

  .heur-formula {
    font-size: 9px;
    color: var(--text2);
    margin-top: 2px;
    font-style: italic;
  }

  .select-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .field-label {
    font-family: var(--mono);
    font-size: 10px;
    color: var(--text2);
    letter-spacing: 1px;
    text-transform: uppercase;
    margin-bottom: 4px;
  }

  select {
    width: 100%;
    padding: 7px 10px;
    background: var(--surface2);
    border: 1px solid var(--border);
    color: var(--text);
    font-family: var(--mono);
    font-size: 12px;
    cursor: pointer;
    outline: none;
    appearance: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M0 0l6 8 6-8z' fill='%238892a4'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right 10px center;
  }

  select:focus { border-color: var(--accent); }

  .speed-row {
    display: flex;
    align-items: center;
    gap: 10px;
    font-family: var(--mono);
    font-size: 11px;
    color: var(--text2);
  }

  input[type=range] {
    flex: 1;
    accent-color: var(--accent);
    height: 4px;
  }

  .canvas-area {
    background: var(--bg);
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  svg { display: block; }

  .status-bar {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    padding: 8px 16px;
    background: rgba(10,12,16,.9);
    border-top: 1px solid var(--border);
    display: flex;
    gap: 20px;
    font-family: var(--mono);
    font-size: 10px;
    color: var(--text2);
    backdrop-filter: blur(8px);
  }

  .status-item { display: flex; align-items: center; gap: 6px; }
  .dot { width: 8px; height: 8px; border-radius: 50%; }

  .maze-grid-wrap {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    overflow: auto;
    padding: 20px;
  }

  .maze-grid {
    display: grid;
    gap: 1px;
    background: var(--border);
    border: 1px solid var(--border);
    user-select: none;
  }

  .maze-cell {
    width: 28px;
    height: 28px;
    cursor: pointer;
    transition: background .1s;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
  }

  .maze-cell.empty   { background: var(--bg); }
  .maze-cell.wall    { background: #1e2530; }
  .maze-cell.start   { background: var(--green); }
  .maze-cell.end     { background: var(--red); }
  .maze-cell.open    { background: rgba(255,215,0,.35); }
  .maze-cell.closed  { background: rgba(85,96,112,.4); }
  .maze-cell.path    { background: var(--blue); }

  .maze-cell.empty:hover { background: var(--surface2); }

  .maze-mode-btns { display: flex; gap: 6px; flex-wrap: wrap; }
  .maze-mode-btn {
    padding: 6px 12px;
    font-family: var(--mono);
    font-size: 10px;
    letter-spacing: .5px;
    border: 1px solid var(--border);
    background: transparent;
    color: var(--text2);
    cursor: pointer;
    transition: all .15s;
    display: flex;
    align-items: center;
    gap: 5px;
  }

  .maze-mode-btn.active { border-color: var(--accent); color: var(--accent); background: rgba(0,229,255,.08); }

  .step-info {
    padding: 10px;
    background: var(--surface2);
    border: 1px solid var(--border);
    font-family: var(--mono);
    font-size: 11px;
    color: var(--text2);
    line-height: 1.6;
  }

  .step-info b { color: var(--accent); }

  .error-msg {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--red);
    padding: 6px 8px;
    background: rgba(255,51,102,.08);
    border: 1px solid var(--red);
    margin-top: 6px;
  }

  .toggle-row {
    display: flex;
    align-items: center;
    gap: 10px;
    font-family: var(--mono);
    font-size: 11px;
    color: var(--text2);
  }

  .toggle {
    position: relative;
    width: 36px;
    height: 18px;
    cursor: pointer;
  }

  .toggle input { display: none; }

  .toggle-track {
    width: 36px;
    height: 18px;
    background: var(--border);
    border-radius: 9px;
    transition: background .2s;
    position: relative;
  }

  .toggle input:checked + .toggle-track { background: var(--accent); }

  .toggle-thumb {
    position: absolute;
    top: 2px; left: 2px;
    width: 14px; height: 14px;
    background: #fff;
    border-radius: 50%;
    transition: left .2s;
  }

  .toggle input:checked ~ .toggle-thumb { left: 20px; }

  .maze-size-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    align-items: end;
  }

  .number-input {
    width: 100%;
    padding: 7px 10px;
    background: var(--surface2);
    border: 1px solid var(--border);
    color: var(--text);
    font-family: var(--mono);
    font-size: 12px;
    outline: none;
  }

  .number-input:focus { border-color: var(--accent); }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    padding: 10px;
    background: var(--surface2);
    border: 1px solid var(--border);
  }

  .legend-item {
    display: flex;
    align-items: center;
    gap: 5px;
    font-family: var(--mono);
    font-size: 10px;
    color: var(--text2);
  }

  .legend-dot {
    width: 10px;
    height: 10px;
    border-radius: 2px;
  }

  .graph-node {
    cursor: pointer;
    transition: all .15s;
  }

  .node-circle { transition: r .15s; }

  .canvas-hint {
    position: absolute;
    top: 12px;
    right: 12px;
    font-family: var(--mono);
    font-size: 10px;
    color: var(--text2);
    background: rgba(10,12,16,.7);
    padding: 6px 10px;
    border: 1px solid var(--border);
    pointer-events: none;
  }

  .import-export-row { display: flex; gap: 6px; }
`;

// ─── HEURISTICS ────────────────────────────────────────────────────────────

const HEURISTICS = [
  { id: "manhattan", label: "Manhattan", formula: "|Δx| + |Δy|" },
  { id: "euclidean", label: "Euclidean", formula: "√(Δx² + Δy²)" },
  { id: "chebyshev", label: "Chebyshev", formula: "max(|Δx|, |Δy|)" },
  { id: "dijkstra",  label: "Dijkstra",  formula: "h = 0" },
];

const MAZE_MODES = [
  { id: "wall",  label: "🧱 Wall",  color: "#1e2530" },
  { id: "start", label: "🟢 Start", color: "var(--green)" },
  { id: "end",   label: "🔴 End",   color: "var(--red)" },
  { id: "erase", label: "🗑 Erase", color: "transparent" },
];

function makeGrid(rows, cols) {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ type: "empty" }))
  );
}

// ─── DEFAULT DATA ──────────────────────────────────────────────────────────

const DEFAULT_NODES = [
  { id: "A", x: 100, y: 200 },
  { id: "B", x: 250, y: 100 },
  { id: "C", x: 250, y: 300 },
  { id: "D", x: 400, y: 200 },
  { id: "E", x: 550, y: 100 },
  { id: "F", x: 550, y: 300 },
];

const DEFAULT_EDGES = [
  { from: "A", to: "B", cost: 4 },
  { from: "A", to: "C", cost: 3 },
  { from: "B", to: "D", cost: 5 },
  { from: "C", to: "D", cost: 6 },
  { from: "D", to: "E", cost: 2 },
  { from: "D", to: "F", cost: 4 },
  { from: "E", to: "F", cost: 3 },
];

// ─── GRAPH VIEW ────────────────────────────────────────────────────────────

function GraphView({ nodes, edges, step, startId, endId }) {
  const W = 660, H = 420;

  const openSet  = new Set(step?.openSet  || []);
  const closedSet = new Set(step?.closedSet || []);
  const path     = new Set(step?.path     || []);
  const cameFrom  = step?.cameFrom || {};

  function nodeColor(id) {
    if (id === startId) return "var(--green)";
    if (id === endId)   return "var(--red)";
    if (path.has(id))   return "var(--blue)";
    if (id === step?.current) return "var(--accent)";
    if (openSet.has(id))  return "var(--yellow)";
    if (closedSet.has(id)) return "var(--gray)";
    return "var(--surface2)";
  }

  const pathEdges = new Set();
  if (path.size) {
    const pathArr = [...path];
    for (let i = 0; i < pathArr.length - 1; i++)
      pathEdges.add(`${pathArr[i]}-${pathArr[i+1]}`);
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{ maxWidth: "100%", maxHeight: "100%" }}>
      <defs>
        <filter id="glow">
          <feGaussianBlur stdDeviation="3" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      {edges.map((e, i) => {
        const a = nodes.find(n => n.id === e.from);
        const b = nodes.find(n => n.id === e.to);
        if (!a || !b) return null;
        const isPath = pathEdges.has(`${e.from}-${e.to}`) || pathEdges.has(`${e.to}-${e.from}`);
        const mx = (Number(a.x)+Number(b.x))/2;
        const my = (Number(a.y)+Number(b.y))/2;
        return (
          <g key={i}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y}
              stroke={isPath ? "var(--blue)" : "var(--border)"}
              strokeWidth={isPath ? 3 : 1.5}
              filter={isPath ? "url(#glow)" : undefined}
            />
            <text x={mx} y={my-5} textAnchor="middle" fill="var(--text2)"
              fontSize="10" fontFamily="var(--mono)">{e.cost}</text>
          </g>
        );
      })}
      {nodes.map(n => (
        <g key={n.id} className="graph-node">
          <circle cx={n.x} cy={n.y} r={20} fill={nodeColor(n.id)}
            stroke={n.id === step?.current ? "var(--accent)" : "var(--border)"}
            strokeWidth={n.id === step?.current ? 2 : 1}
            filter={path.has(n.id) || n.id === step?.current ? "url(#glow)" : undefined}
          />
          <text x={n.x} y={n.y+1} textAnchor="middle" dominantBaseline="middle"
            fill={nodeColor(n.id) === "var(--surface2)" ? "var(--text)" : "#000"}
            fontSize="12" fontWeight="700" fontFamily="var(--mono)">{n.id}</text>
          {step?.gScore && step.gScore[n.id] !== Infinity && (
            <text x={n.x} y={Number(n.y)+28} textAnchor="middle"
              fill="var(--text2)" fontSize="9" fontFamily="var(--mono)">
              g={step.gScore[n.id]}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

// ─── GRAPH TAB ─────────────────────────────────────────────────────────────

function GraphTab() {
  const [nodes, setNodes] = useState(DEFAULT_NODES);
  const [edges, setEdges] = useState(DEFAULT_EDGES);
  const [startId, setStartId] = useState("A");
  const [endId, setEndId]     = useState("F");
  const [heuristic, setHeur]  = useState("euclidean");
  const [steps, setSteps]     = useState([]);
  const [stepIdx, setStepIdx] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed]     = useState(400);
  const [error, setError]     = useState("");
  const intervalRef = useRef(null);

  const nodeIds = nodes.map(n => n.id);

  function addNode() {
    setNodes(n => [...n, { id: `N${n.length}`, x: 300, y: 200 }]);
  }
  function updateNode(i, k, v) {
    setNodes(n => n.map((nd, j) => j === i ? { ...nd, [k]: v } : nd));
  }
  function removeNode(i) {
    const id = nodes[i].id;
    setNodes(n => n.filter((_, j) => j !== i));
    setEdges(e => e.filter(ed => ed.from !== id && ed.to !== id));
  }

  function addEdge() {
    setEdges(e => [...e, { from: "", to: "", cost: 1 }]);
  }
  function updateEdge(i, k, v) {
    setEdges(e => e.map((ed, j) => j === i ? { ...ed, [k]: v } : ed));
  }
  function removeEdge(i) {
    setEdges(e => e.filter((_, j) => j !== i));
  }

  function validate() {
    if (!nodeIds.includes(startId)) return `Start node "${startId}" not found`;
    if (!nodeIds.includes(endId))   return `End node "${endId}" not found`;
    for (const e of edges) {
      if (e.from && !nodeIds.includes(e.from)) return `Edge "from" node "${e.from}" not found`;
      if (e.to   && !nodeIds.includes(e.to))   return `Edge "to" node "${e.to}" not found`;
    }
    return "";
  }

  function runAstar() {
    const err = validate();
    if (err) { setError(err); return; }
    setError("");
    const s = astarGraph(nodes, edges, startId, endId, heuristic);
    setSteps(s);
    setStepIdx(0);
    setPlaying(false);
    clearInterval(intervalRef.current);
  }

  function reset() {
    setSteps([]);
    setStepIdx(-1);
    setPlaying(false);
    clearInterval(intervalRef.current);
  }

  useEffect(() => {
    if (!playing) { clearInterval(intervalRef.current); return; }
    intervalRef.current = setInterval(() => {
      setStepIdx(i => {
        if (i >= steps.length - 1) { setPlaying(false); return i; }
        return i + 1;
      });
    }, speed);
    return () => clearInterval(intervalRef.current);
  }, [playing, speed, steps]);

  const curStep = steps[stepIdx];

  function exportJSON() {
    const data = JSON.stringify({ nodes, edges }, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = "graph.json"; a.click();
  }

  function importJSON(e) {
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = ev => {
      try {
        const { nodes: n, edges: ed } = JSON.parse(ev.target.result);
        setNodes(n); setEdges(ed); reset();
      } catch { setError("Invalid JSON file"); }
    };
    r.readAsText(file);
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", height: "100%" }}>
      {/* Sidebar */}
      <div className="sidebar">
        {/* Nodes table */}
        <div className="section">
          <div className="section-title">Nodes</div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>X</th><th>Y</th><th></th></tr></thead>
              <tbody>
                {nodes.map((n, i) => (
                  <tr key={i}>
                    <td><input value={n.id} onChange={e => updateNode(i, "id", e.target.value)} style={{ width: 50 }} /></td>
                    <td><input value={n.x}  onChange={e => updateNode(i, "x", e.target.value)}  style={{ width: 50 }} /></td>
                    <td><input value={n.y}  onChange={e => updateNode(i, "y", e.target.value)}  style={{ width: 50 }} /></td>
                    <td><button className="btn btn-sm btn-red" onClick={() => removeNode(i)}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="btn-row">
            <button className="btn btn-sm btn-accent" onClick={addNode}>+ Node</button>
          </div>
        </div>

        {/* Edges table */}
        <div className="section">
          <div className="section-title">Edges</div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>From</th><th>To</th><th>Cost</th><th></th></tr></thead>
              <tbody>
                {edges.map((e, i) => (
                  <tr key={i}>
                    <td><input value={e.from} onChange={ev => updateEdge(i, "from", ev.target.value)} style={{ width: 50 }} /></td>
                    <td><input value={e.to}   onChange={ev => updateEdge(i, "to",   ev.target.value)} style={{ width: 50 }} /></td>
                    <td><input value={e.cost} onChange={ev => updateEdge(i, "cost", ev.target.value)} style={{ width: 45 }} /></td>
                    <td><button className="btn btn-sm btn-red" onClick={() => removeEdge(i)}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {error && <div className="error-msg">{error}</div>}
          <div className="btn-row">
            <button className="btn btn-sm btn-accent" onClick={addEdge}>+ Edge</button>
          </div>
        </div>

        {/* Start / End */}
        <div className="section">
          <div className="section-title">Start / End</div>
          <div className="select-row">
            <div>
              <div className="field-label">Start</div>
              <select value={startId} onChange={e => setStartId(e.target.value)}>
                {nodeIds.map(id => <option key={id}>{id}</option>)}
              </select>
            </div>
            <div>
              <div className="field-label">End</div>
              <select value={endId} onChange={e => setEndId(e.target.value)}>
                {nodeIds.map(id => <option key={id}>{id}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* Heuristic */}
        <div className="section">
          <div className="section-title">Heuristic</div>
          <div className="heuristic-grid">
            {HEURISTICS.map(h => (
              <button key={h.id} className={`heur-btn ${heuristic === h.id ? "active" : ""}`}
                onClick={() => setHeur(h.id)}>
                {h.label}
                <div className="heur-formula">{h.formula}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Controls */}
        <div className="section">
          <div className="section-title">Controls</div>
          <div className="btn-row">
            <button className="btn btn-green" onClick={runAstar}>▶ Run A*</button>
            <button className="btn btn-ghost" onClick={reset}>↺ Reset</button>
          </div>
          {steps.length > 0 && (
            <>
              <div className="btn-row" style={{ marginTop: 10 }}>
                <button className="btn btn-sm btn-ghost" onClick={() => setStepIdx(i => Math.max(0, i-1))}>◀ Prev</button>
                <button className="btn btn-sm btn-accent" onClick={() => setPlaying(p => !p)}>
                  {playing ? "⏸ Pause" : "▶ Play"}
                </button>
                <button className="btn btn-sm btn-ghost" onClick={() => setStepIdx(i => Math.min(steps.length-1, i+1))}>Next ▶</button>
              </div>
              <div className="speed-row" style={{ marginTop: 10 }}>
                <span>Fast</span>
                <input type="range" min={50} max={1000} step={50}
                  value={speed} onChange={e => setSpeed(Number(e.target.value))} />
                <span>Slow</span>
              </div>
              <div style={{ fontSize: 11, fontFamily: "var(--mono)", color: "var(--text2)", marginTop: 6 }}>
                Step {stepIdx + 1} / {steps.length}
              </div>
              {curStep && (
                <div className="step-info" style={{ marginTop: 8 }}>
                  {curStep.noPath && <span style={{ color: "var(--red)" }}>No path found.</span>}
                  {curStep.path   && <span style={{ color: "var(--blue)" }}>✓ Path found! Length: {curStep.path.length - 1} hops</span>}
                  {!curStep.noPath && !curStep.path && <>
                    Current: <b>{curStep.current}</b><br/>
                    Open: <b>{[...curStep.openSet].join(", ") || "—"}</b><br/>
                    Closed: <b>{curStep.closedSet.join(", ") || "—"}</b>
                  </>}
                </div>
              )}
            </>
          )}
        </div>

        {/* Import/Export */}
        <div className="section">
          <div className="section-title">Import / Export</div>
          <div className="import-export-row">
            <button className="btn btn-sm btn-ghost" onClick={exportJSON}>⬇ Export JSON</button>
            <label className="btn btn-sm btn-ghost" style={{ cursor: "pointer" }}>
              ⬆ Import JSON
              <input type="file" accept=".json" style={{ display: "none" }} onChange={importJSON} />
            </label>
          </div>
        </div>
      </div>

      {/* Canvas */}
      <div className="canvas-area">
        <div className="canvas-hint">Graph visualization (bidirectional edges)</div>
        <GraphView nodes={nodes} edges={edges} step={curStep} startId={startId} endId={endId} />
        <div className="status-bar">
          <div className="legend-item"><div className="dot" style={{ background: "var(--green)" }} />Start</div>
          <div className="legend-item"><div className="dot" style={{ background: "var(--red)" }} />End</div>
          <div className="legend-item"><div className="dot" style={{ background: "var(--accent)" }} />Current</div>
          <div className="legend-item"><div className="dot" style={{ background: "var(--yellow)" }} />Open</div>
          <div className="legend-item"><div className="dot" style={{ background: "var(--gray)" }} />Closed</div>
          <div className="legend-item"><div className="dot" style={{ background: "var(--blue)" }} />Path</div>
        </div>
      </div>
    </div>
  );
}

// ─── MAZE TAB ──────────────────────────────────────────────────────────────

function MazeTab() {
  const [rows, setRows]         = useState(15);
  const [cols, setCols]         = useState(20);
  const [grid, setGrid]         = useState(() => makeGrid(15, 20));
  const [mode, setMode]         = useState("wall");
  const [heuristic, setHeur]    = useState("manhattan");
  const [diagonal, setDiagonal] = useState(false);
  const [steps, setSteps]       = useState([]);
  const [stepIdx, setStepIdx]   = useState(-1);
  const [playing, setPlaying]   = useState(false);
  const [speed, setSpeed]       = useState(30);
  const [error, setError]       = useState("");
  const [isDrawing, setIsDrawing] = useState(false);
  const intervalRef = useRef(null);

  function applyGrid() {
    setGrid(makeGrid(rows, cols));
    setSteps([]); setStepIdx(-1); setPlaying(false);
  }

  function cellClick(r, c) {
    setGrid(g => {
      const ng = g.map(row => row.map(cell => ({ ...cell })));
      if (mode === "start") {
        // clear old start
        for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++)
          if (ng[i][j].type === "start") ng[i][j].type = "empty";
        ng[r][c].type = "start";
      } else if (mode === "end") {
        for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++)
          if (ng[i][j].type === "end") ng[i][j].type = "empty";
        ng[r][c].type = "end";
      } else if (mode === "wall") {
        if (ng[r][c].type !== "start" && ng[r][c].type !== "end")
          ng[r][c].type = "wall";
      } else {
        if (ng[r][c].type !== "start" && ng[r][c].type !== "end")
          ng[r][c].type = "empty";
      }
      return ng;
    });
  }

  function runAstar() {
    const s = astarMaze(grid, rows, cols, heuristic, diagonal);
    if (s.length === 0) { setError("Place both start and end cells first."); return; }
    setError("");
    setSteps(s); setStepIdx(0); setPlaying(false);
    clearInterval(intervalRef.current);
  }

  function reset() {
    setSteps([]); setStepIdx(-1); setPlaying(false);
    clearInterval(intervalRef.current);
  }

  function clearGrid() {
    setGrid(makeGrid(rows, cols));
    reset();
  }

  useEffect(() => {
    if (!playing) { clearInterval(intervalRef.current); return; }
    intervalRef.current = setInterval(() => {
      setStepIdx(i => {
        if (i >= steps.length - 1) { setPlaying(false); return i; }
        return i + 1;
      });
    }, speed);
    return () => clearInterval(intervalRef.current);
  }, [playing, speed, steps]);

  const curStep = steps[stepIdx];

  function getCellClass(r, c) {
    const base = grid[r][c].type;
    if (base === "start" || base === "end" || base === "wall") return base;
    if (!curStep) return "empty";
    const k = `${r},${c}`;
    if (curStep.path?.has(k))     return "path";
    if (curStep.current === k)    return "open";
    if (curStep.openSet?.has(k))  return "open";
    if (curStep.closedSet?.has(k)) return "closed";
    return "empty";
  }

  function exportMaze() {
    const data = JSON.stringify({ rows, cols, grid }, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = "maze.json"; a.click();
  }

  function importMaze(e) {
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = ev => {
      try {
        const { rows: nr, cols: nc, grid: ng } = JSON.parse(ev.target.result);
        setRows(nr); setCols(nc); setGrid(ng); reset();
      } catch { setError("Invalid maze JSON"); }
    };
    r.readAsText(file);
  }

  const hasPath = curStep?.path;
  const noPath  = curStep?.noPath;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", height: "100%" }}>
      {/* Sidebar */}
      <div className="sidebar">
        {/* Grid size */}
        <div className="section">
          <div className="section-title">Grid Size</div>
          <div className="maze-size-row">
            <div>
              <div className="field-label">Rows</div>
              <input type="number" className="number-input" value={rows} min={3} max={40}
                onChange={e => setRows(Number(e.target.value))} />
            </div>
            <div>
              <div className="field-label">Cols</div>
              <input type="number" className="number-input" value={cols} min={3} max={60}
                onChange={e => setCols(Number(e.target.value))} />
            </div>
          </div>
          <div className="btn-row">
            <button className="btn btn-sm btn-accent" onClick={applyGrid}>Apply Size</button>
            <button className="btn btn-sm btn-ghost" onClick={clearGrid}>Clear Grid</button>
          </div>
        </div>

        {/* Draw mode */}
        <div className="section">
          <div className="section-title">Draw Mode</div>
          <div className="maze-mode-btns">
            {MAZE_MODES.map(m => (
              <button key={m.id} className={`maze-mode-btn ${mode === m.id ? "active" : ""}`}
                onClick={() => setMode(m.id)}>{m.label}</button>
            ))}
          </div>
        </div>

        {/* Heuristic */}
        <div className="section">
          <div className="section-title">Heuristic</div>
          <div className="heuristic-grid">
            {HEURISTICS.map(h => (
              <button key={h.id} className={`heur-btn ${heuristic === h.id ? "active" : ""}`}
                onClick={() => setHeur(h.id)}>
                {h.label}
                <div className="heur-formula">{h.formula}</div>
              </button>
            ))}
          </div>
          <div className="toggle-row" style={{ marginTop: 10 }}>
            <label className="toggle">
              <input type="checkbox" checked={diagonal} onChange={e => setDiagonal(e.target.checked)} />
              <div className="toggle-track"><div className="toggle-thumb" /></div>
            </label>
            Diagonal movement
          </div>
        </div>

        {/* Controls */}
        <div className="section">
          <div className="section-title">Controls</div>
          <div className="btn-row">
            <button className="btn btn-green" onClick={runAstar}>▶ Run A*</button>
            <button className="btn btn-ghost" onClick={reset}>↺ Reset</button>
          </div>
          {error && <div className="error-msg">{error}</div>}
          {steps.length > 0 && (
            <>
              <div className="btn-row" style={{ marginTop: 10 }}>
                <button className="btn btn-sm btn-ghost" onClick={() => setStepIdx(i => Math.max(0, i-1))}>◀</button>
                <button className="btn btn-sm btn-accent" onClick={() => setPlaying(p => !p)}>
                  {playing ? "⏸" : "▶"}
                </button>
                <button className="btn btn-sm btn-ghost" onClick={() => setStepIdx(i => Math.min(steps.length-1, i+1))}>▶</button>
                <button className="btn btn-sm btn-ghost" onClick={() => setStepIdx(steps.length-1)}>⏭</button>
              </div>
              <div className="speed-row" style={{ marginTop: 10 }}>
                <span>Fast</span>
                <input type="range" min={10} max={500} step={10}
                  value={speed} onChange={e => setSpeed(Number(e.target.value))} />
                <span>Slow</span>
              </div>
              <div style={{ fontSize: 11, fontFamily: "var(--mono)", color: "var(--text2)", marginTop: 6 }}>
                Step {stepIdx + 1} / {steps.length}
              </div>
              <div className="step-info" style={{ marginTop: 8 }}>
                {noPath  && <span style={{ color: "var(--red)" }}>No path found.</span>}
                {hasPath && <span style={{ color: "var(--blue)" }}>✓ Path found! {curStep.path.size - 2} steps</span>}
                {!noPath && !hasPath && curStep && <>
                  Exploring: <b>{curStep.current}</b><br/>
                  Open: <b>{curStep.openSet?.size}</b> cells<br/>
                  Closed: <b>{curStep.closedSet?.size}</b> cells
                </>}
              </div>
            </>
          )}
        </div>

        {/* Import/Export */}
        <div className="section">
          <div className="section-title">Import / Export</div>
          <div className="import-export-row">
            <button className="btn btn-sm btn-ghost" onClick={exportMaze}>⬇ Export</button>
            <label className="btn btn-sm btn-ghost" style={{ cursor: "pointer" }}>
              ⬆ Import
              <input type="file" accept=".json" style={{ display: "none" }} onChange={importMaze} />
            </label>
          </div>
        </div>
      </div>

      {/* Maze Grid */}
      <div className="canvas-area" style={{ flexDirection: "column" }}>
        <div className="maze-grid-wrap">
          <div className="maze-grid"
            style={{ gridTemplateColumns: `repeat(${cols}, 28px)` }}
            onMouseDown={() => setIsDrawing(true)}
            onMouseUp={() => setIsDrawing(false)}
            onMouseLeave={() => setIsDrawing(false)}
          >
            {Array.from({ length: rows }, (_, r) =>
              Array.from({ length: cols }, (_, c) => (
                <div key={`${r},${c}`}
                  className={`maze-cell ${getCellClass(r, c)}`}
                  onMouseDown={() => cellClick(r, c)}
                  onMouseEnter={() => isDrawing && cellClick(r, c)}
                />
              ))
            )}
          </div>
        </div>
        <div className="status-bar">
          <div className="legend-item"><div className="dot" style={{ background: "var(--green)" }} />Start</div>
          <div className="legend-item"><div className="dot" style={{ background: "var(--red)" }} />End</div>
          <div className="legend-item"><div className="dot" style={{ background: "#1e2530" }} />Wall</div>
          <div className="legend-item"><div className="dot" style={{ background: "rgba(255,215,0,.7)" }} />Open</div>
          <div className="legend-item"><div className="dot" style={{ background: "rgba(85,96,112,.7)" }} />Closed</div>
          <div className="legend-item"><div className="dot" style={{ background: "var(--blue)" }} />Path</div>
          <div style={{ marginLeft: "auto" }}>Click/drag to draw · {rows}×{cols} grid</div>
        </div>
      </div>
    </div>
  );
}

// ─── APP ───────────────────────────────────────────────────────────────────

export default function App() {
  const [tab, setTab] = useState("graph");

  return (
    <>
      <style>{CSS}</style>
      <div className="app">
        <header className="header">
          <div>
            <div className="header-logo">A<span>*</span> Visualizer</div>
            <div className="header-sub">Interactive Pathfinding</div>
          </div>
          <div className="tabs">
            <button className={`tab ${tab === "graph" ? "active" : ""}`} onClick={() => setTab("graph")}>
              Graph Mode
            </button>
            <button className={`tab ${tab === "maze" ? "active" : ""}`} onClick={() => setTab("maze")}>
              Maze Mode
            </button>
          </div>
        </header>
        <main className="main" style={{ display: "block" }}>
          {tab === "graph" ? <GraphTab /> : <MazeTab />}
        </main>
      </div>
    </>
  );
}
