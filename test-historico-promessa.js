/* Teste do histórico da promessa (v3-10) com RPC simulado.
   Uso: node test-historico-promessa.js
   Verifica que a página nunca afirma "nenhuma promessa" quando a carga
   foi parcial ou quando o contrato diz que há promessa (leitura direta).
   Não toca na rede real. */
const vm = require("vm");
const fs = require("fs");

const html = fs.readFileSync("index.html", "utf8");
const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function makeEl(id) {
  return {
    id, innerHTML: "", textContent: "", className: "", value: "",
    children: [], style: {},
    setAttribute() {}, addEventListener() {}, appendChild(c) { this.children.push(c); },
    querySelectorAll() { return []; },
    getAttribute() { return null; }
  };
}
const els = {};
["cycleSteps", "stepPanel", "chips", "verifyBtn", "addrInput", "resultPanel",
 "techRate", "techSupply", "connDot", "connText", "connDetail", "retryBtn"].forEach(id => els[id] = makeEl(id));

const BRUNO = "0x30587c00c05ac997c7a8e0a321d8926abc7df369";
const EMISOR = "0xadcbe6b3d8c8a8cd1bdbe5686ec0cc48012518fc";
const ZERO = "0x0000000000000000000000000000000000000000";
function hex32(n) { return "0x" + BigInt(n).toString(16).padStart(64, "0"); }
function padTopic(addr) { return "0x" + "0".repeat(24) + addr.slice(2).toLowerCase(); }

const TS = 1764370000; /* 29 nov 2026 */
const tsHex = "0x" + TS.toString(16);
const TX_TRANSFER = "0xd109c90249d2da3ff15b1b1c1856a16fd74692d9b05c79010bafd11c72f2e9c0";
const TX_PROMESSA = "0x87cdc39fdb3f5bb70fbd3dcaf7f8e9feeec75a77dfd3eaf8f742b292f8149d62";
const TX_PRECO = "0xb105624d4ab25c8c9e96d08fc49ef54e1874b329553899ea72238ed0a7101909";

let TOPICS = null;
/* falhas: chave -> vezes que ainda deve falhar (Infinity = sempre) */
const failPlan = {};
function failKey(key, times) { failPlan[key] = times; }
function shouldFail(key) {
  if (!(key in failPlan)) return false;
  if (failPlan[key] === Infinity) return true;
  if (failPlan[key] > 0) { failPlan[key]--; return true; }
  return false;
}
/* valores ruins: chave -> resposta inválida que o RPC devolve (ex.: "0x", null) */
const badValue = {};
/* logs ruins: quando true, o filtro devolve um log com dado malformado junto aos bons */
const badLogs = {};
/* muitos logs: quando true, o filtro de Promessa devolve 6 eventos (testa os lotes) */
let manyLogs = false;
/* rede errada: quando true, eth_chainId devolve 0x1 (mainnet) em vez de Sepolia */
let wrongChain = false;
/* concorrência de recibos: quantos eth_getTransactionReceipt estão em voo ao mesmo tempo */
let inflightReceipt = 0, maxReceipt = 0;

function mockFetch(url, opts) {
  if (String(url).includes("coingecko")) {
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ ethereum: { brl: 9118.64 } }) });
  }
  const body = JSON.parse(opts.body);
  const m = body.method, p = body.params;
  if (m === "eth_blockNumber") {
    if (shouldFail("blockNumber")) return Promise.reject(new Error("RPC sem resposta"));
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: "0xbb0000" }) });
  }
  if (m === "eth_chainId") {
    if (wrongChain) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: "0x1" }) });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: "0xaa36a7" }) });
  }
  if (m === "eth_getBalance") {
    const a = p[0].toLowerCase();
    const result = (a === BRUNO || a === "0x000000000000000000000000000000000000dead") ? "0x0" : hex32(14824398189391842n);
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result }) });
  }
  if (m === "eth_getLogs") {
    const topics = p[0].topics || [];
    if (topics[0] === TOPICS.PrecoAtualizado) {
      if (shouldFail("logs-price")) return Promise.reject(new Error("RPC sem resposta"));
      const logs = [
        { address: "0x2e135b6efd08afab7b19837887bcef1fe09881e6", topics: [TOPICS.PrecoAtualizado], data: "0x" + hex32(0).slice(2) + hex32(1200).slice(2), blockNumber: "0xbaff00", logIndex: "0x0", transactionHash: TX_PRECO, blockTimestamp: tsHex },
        { address: "0x2e135b6efd08afab7b19837887bcef1fe09881e6", topics: [TOPICS.PrecoAtualizado], data: "0x" + hex32(1200).slice(2) + hex32(1247).slice(2), blockNumber: "0xbaff01", logIndex: "0x0", transactionHash: TX_PRECO, blockTimestamp: tsHex }
      ];
      if (badLogs.price) logs.push({ address: "0x2e135b6efd08afab7b19837887bcef1fe09881e6", topics: [TOPICS.PrecoAtualizado], data: "0x" + "zz".repeat(64), blockNumber: "0xbaff05", logIndex: "0x0", transactionHash: "0xddd0000000000000000000000000000000000000000000000000000000000000", blockTimestamp: tsHex });
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: logs }) });
    }
    if (topics[0] === TOPICS.Promessa) {
      if (shouldFail("logs-promessa")) return Promise.reject(new Error("RPC sem resposta"));
      if (topics[1] !== padTopic(BRUNO)) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: [] }) });
      }
      if (manyLogs) {
        const logs = [];
        for (let k = 0; k < 6; k++) {
          logs.push({ address: "0x2e135b6efd08afab7b19837887bcef1fe09881e6", topics: [TOPICS.Promessa, padTopic(BRUNO)], data: hex32(300000000), blockNumber: "0xbaff1" + k, logIndex: "0x0", transactionHash: "0xbbb" + String(k).padStart(61, "0"), blockTimestamp: tsHex });
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: logs }) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: [
        { address: "0x2e135b6efd08afab7b19837887bcef1fe09881e6", topics: [TOPICS.Promessa, padTopic(BRUNO)], data: hex32(300000000), blockNumber: "0xbaff02", logIndex: "0x0", transactionHash: TX_PROMESSA, blockTimestamp: tsHex }
      ] }) });
    }
    if (topics[0] === TOPICS.Transfer && topics[1] === padTopic(BRUNO)) {
      if (shouldFail("logs-transfer-in")) return Promise.reject(new Error("RPC sem resposta"));
      const logs = [
        { address: "0x2e135b6efd08afab7b19837887bcef1fe09881e6", topics: [TOPICS.Transfer, padTopic(ZERO), padTopic(BRUNO)], data: hex32(200000000), blockNumber: "0xbaff03", logIndex: "0x0", transactionHash: TX_TRANSFER, blockTimestamp: tsHex }
      ];
      if (badLogs.transfer) logs.push({ address: "0x2e135b6efd08afab7b19837887bcef1fe09881e6", topics: [TOPICS.Transfer, padTopic(ZERO), padTopic(BRUNO)], data: "0xzz", blockNumber: "0xbaff04", logIndex: "0x0", transactionHash: "0xccc0000000000000000000000000000000000000000000000000000000000000", blockTimestamp: tsHex });
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: logs }) });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: [] }) });
  }
  if (m === "eth_getTransactionReceipt") {
    if (shouldFail("receipt:" + p[0])) return Promise.reject(new Error("RPC sem resposta"));
    const gasUsed = badValue["receipt-gasUsed"] !== undefined ? badValue["receipt-gasUsed"] : "0x70f0";
    inflightReceipt++; maxReceipt = Math.max(maxReceipt, inflightReceipt);
    return Promise.resolve({ ok: true, json: () => { inflightReceipt--; return Promise.resolve({ jsonrpc: "2.0", id: body.id, result: {
      gasUsed: gasUsed, effectiveGasPrice: "0x59682f00", from: EMISOR, transactionHash: p[0]
    } }); } });
  }
  if (m === "eth_getBlockByNumber") {
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: { timestamp: tsHex } }) });
  }
  if (m === "eth_call") {
    const data = p[0].data;
    const sel = data.slice(0, 10);
    const addr = ("0x" + data.slice(-40)).toLowerCase();
    if (shouldFail("eth_call:" + sel)) return Promise.reject(new Error("RPC sem resposta"));
    if (badValue["eth_call:" + sel] !== undefined) {
      const bad = badValue["eth_call:" + sel];
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: bad }) });
    }
    let result;
    if (sel === "0x70a08231") result = hex32(addr === BRUNO ? 200000000 : (addr === "0x000000000000000000000000000000000000dead" ? 0 : 800000000));
    else if (sel === "0x226cda83") result = hex32(0);
    else if (sel === "0x639be58d") result = hex32(addr === BRUNO ? 300000000 : 0);
    else if (sel === "0x8da5cb5b") result = "0x" + "0".repeat(24) + EMISOR.slice(2);
    else if (sel === "0x396a72a5") result = hex32(1247);
    else if (sel === "0x18160ddd") result = hex32(1000000000);
    else throw new Error("seletor não simulado: " + sel);
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result }) });
  }
  throw new Error("método não simulado: " + m);
}

const ctx = vm.createContext({
  document: {
    getElementById(id) { return els[id] || null; },
    createElement(tag) { return makeEl("created-" + tag); }
  },
  fetch: mockFetch,
  setTimeout, clearTimeout, console
});
vm.runInContext(js, ctx);
TOPICS = ctx.TOPIC;

/* --- Fix v3-10: histórico da promessa quando a carga foi parcial --- */
let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log("PASS  " + name); }
  else { fail++; console.log("FALHOU  " + name); }
}
(async function () {
  await new Promise(r => setTimeout(r, 50)); /* carga inicial */
  /* A. Bruno, carga parcial: prometido=300 (leitura direta) sem eventos */
  ctx.logsPartial = true;
  let h = ctx.promiseHistoryHTML({ promiseMoves: [], promised: 300, price: 12.47 });
  check("Bruno parcial: NO dice 'Nenhuma promessa registrada'", !h.includes("Nenhuma promessa registrada"));
  check("Bruno parcial: dice que el historial no cargó", h.includes("não carregou"));
  check("Bruno parcial: menciona las 300 cotas leídas del contrato", h.includes("300"));
  /* B. Emisor, carga completa: prometido=0, sin eventos -> genuinamente no hay */
  ctx.logsPartial = false;
  h = ctx.promiseHistoryHTML({ promiseMoves: [], promised: 0, price: 12.47 });
  check("Emisor genuino: SÍ dice 'Nenhuma promessa registrada'", h.includes("Nenhuma promessa registrada"));
  /* C. Parcial y sin lectura directa: no afirmar ausencia */
  ctx.logsPartial = true;
  h = ctx.promiseHistoryHTML({ promiseMoves: [], promised: null, price: 12.47 });
  check("Parcial sin lectura: dice que no cargó", h.includes("não carregou"));
  check("Parcial sin lectura: NO dice 'Nenhuma promessa registrada'", !h.includes("Nenhuma promessa registrada"));
  /* D. Con historial: muestra la primera promesa (regresión) */
  ctx.logsPartial = false;
  h = ctx.promiseHistoryHTML({ promiseMoves: [{ amount: 300, ts: 1764370000, block: 12235035 }], promised: 300, price: 12.47 });
  check("Con historial: muestra 'Primeira promessa'", h.includes("Primeira promessa"));
  check("Con historial: muestra 300 cotas", h.includes("300"));
  console.log(pass + " pass, " + fail + " fail");
  process.exit(fail ? 1 : 0);
})();
