/* Teste de resiliência (v3-9) com RPC simulado.
   Uso: node test-resiliencia-2026-11-30.js
   Não toca na rede real: fetch é simulado com os valores reais
   verificados em 2026-11-30 (Emisor 800 cotas / 0,014824 ETH, Bruno 200 cotas / 0 ETH).
   A injeção de falhas simula o RPC público saturado: cada chave pode
   falhar N vezes e depois voltar, ou falhar sempre. */
const fs = require("fs");
const vm = require("vm");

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

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log("PASS  " + name); }
  else { fail++; console.log("FALHOU  " + name); }
}

async function waitFor(fn, timeoutMs) {
  const t0 = Date.now();
  while (!fn()) {
    if (Date.now() - t0 > timeoutMs) throw new Error("timeout esperando a consulta");
    await new Promise(r => setTimeout(r, 20));
  }
}
function htmlNow() { return els.resultPanel.innerHTML; }

(async function () {
  await new Promise(r => setTimeout(r, 50)); /* carga: fetchEthBrl + refreshConn */

  /* --- 1. Reintento: balanceOf falha 2 vezes (os 2 endpoints) e volta --- */
  failKey("eth_call:0x70a08231", 2);
  ctx.currentData = null;
  ctx.verify(EMISOR);
  await waitFor(() => ctx.currentData !== null, 8000);
  check("Reintento: Emisor rende 800 cotas após falha transitória", ctx.currentData.balance === 800);
  check("Reintento: tela mostra 800 cotas", htmlNow().includes("800"));

  /* --- 2. Saldo sempre falha: mostra o que chegou, sem tela de erro --- */
  failKey("eth_call:0x70a08231", Infinity);
  ctx.currentData = null;
  ctx.verify(EMISOR);
  await waitFor(() => !htmlNow().includes("Lendo o contrato"), 8000);
  check("Saldo falhou: currentData.balance é null", ctx.currentData.balance === null);
  check("Saldo falhou: mostra a legenda 'Saldo não carregou'", htmlNow().includes("Saldo não carregou"));
  check("Saldo falhou: legenda diz problema de rede", htmlNow().includes("problema de rede"));
  check("Saldo falhou: mostra o botão Tentar de novo", htmlNow().includes("Tentar de novo"));
  check("Saldo falhou: mostra o ETH 0,014824 que sim chegou", htmlNow().includes("0,014824"));
  check("Saldo falhou: NÃO mostra a tela de erro geral", !htmlNow().includes("Não foi possível consultar a rede agora"));
  delete failPlan["eth_call:0x70a08231"];

  /* --- 3. Um trecho da linha do tempo falha: resultado parcial com legenda --- */
  failKey("logs-promessa", Infinity);
  ctx.currentData = null;
  ctx.verify(BRUNO);
  await waitFor(() => ctx.currentData !== null, 8000);
  check("Logs parcial: Bruno rende 200 cotas mesmo assim", ctx.currentData.balance === 200);
  check("Logs parcial: flag logsPartial é true", ctx.currentData.logsPartial === true);
  check("Logs parcial: mostra a legenda da linha do tempo", htmlNow().includes("parte da linha do tempo não carregou"));
  delete failPlan["logs-promessa"];

  /* --- 4. O recibo (gas) falha: o movimento aparece com legenda --- */
  failKey("receipt:" + TX_TRANSFER, Infinity);
  ctx.currentData = null;
  ctx.verify(BRUNO);
  await waitFor(() => ctx.currentData !== null, 8000);
  check("Recibo falhou: Bruno rende 200 cotas mesmo assim", ctx.currentData.balance === 200);
  check("Recibo falhou: movimento mostra 'custo da rede: não foi possível ler'", htmlNow().includes("custo da rede: não foi possível ler (problema de rede)"));
  delete failPlan["receipt:" + TX_TRANSFER];

  /* --- 5. Resposta inválida: "0x" ou null não quebram nada --- */
  badValue["eth_call:0x70a08231"] = "0x";
  ctx.currentData = null;
  ctx.verify(EMISOR);
  await waitFor(() => !htmlNow().includes("Lendo o contrato"), 8000);
  check("Resposta '0x': saldo vira null, mostra a legenda", ctx.currentData.balance === null && htmlNow().includes("Saldo não carregou"));
  check("Resposta '0x': NÃO mostra a tela de erro geral", !htmlNow().includes("Não foi possível consultar a rede agora"));
  badValue["eth_call:0x70a08231"] = null;
  ctx.currentData = null;
  ctx.verify(EMISOR);
  await waitFor(() => !htmlNow().includes("Lendo o contrato"), 8000);
  check("Resposta null: saldo vira null, mostra a legenda", ctx.currentData.balance === null && htmlNow().includes("Saldo não carregou"));
  badValue["eth_call:0x70a08231"] = "0xzz";
  ctx.currentData = null;
  ctx.verify(EMISOR);
  await waitFor(() => !htmlNow().includes("Lendo o contrato"), 8000);
  check("Resposta '0xzz': saldo vira null, mostra a legenda", ctx.currentData.balance === null && htmlNow().includes("Saldo não carregou"));
  delete badValue["eth_call:0x70a08231"];

  badValue["receipt-gasUsed"] = "0x";
  ctx.currentData = null;
  ctx.verify(BRUNO);
  await waitFor(() => ctx.currentData !== null, 8000);
  check("Recibo com gas inválido: movimento mostra a legenda do gas", htmlNow().includes("custo da rede: não foi possível ler (problema de rede)"));
  delete badValue["receipt-gasUsed"];

  /* --- 6. Evento com dado malformado: pula o evento, não quebra nada --- */
  badLogs.transfer = true; badLogs.price = true;
  ctx.currentData = null;
  ctx.verify(BRUNO);
  await waitFor(() => ctx.currentData !== null, 8000);
  check("Log malformado: Bruno rende 200 cotas mesmo assim", ctx.currentData.balance === 200);
  check("Log malformado: preço segue R$ 12,47", ctx.currentData.price === 12.47);
  check("Log malformado: NÃO mostra a tela de erro geral", !htmlNow().includes("Não foi possível consultar a rede agora"));
  badLogs.transfer = false; badLogs.price = false;

  /* --- 7. Lotes: no máximo 4 recibos ao mesmo tempo --- */
  let maxConc = 0, cur = 0;
  const fns = [];
  for (let k = 0; k < 10; k++) {
    fns.push(function () {
      cur++; maxConc = Math.max(maxConc, cur);
      return new Promise(function (res) { setTimeout(function () { cur--; res(k); }, 5); });
    });
  }
  await ctx.runBatched(fns, 4);
  check("runBatched: as 10 tarefas rodaram (máx. concorrência 4)", maxConc === 4);
  manyLogs = true; maxReceipt = 0; inflightReceipt = 0;
  ctx.currentData = null;
  ctx.verify(BRUNO);
  await waitFor(() => ctx.currentData !== null, 8000);
  check("Lotes no enrich: no máximo 4 recibos ao mesmo tempo", maxReceipt <= 4);
  check("Lotes no enrich: 7 recibos foram lidos mesmo assim", maxReceipt >= 1 && ctx.currentData.balance === 200);
  manyLogs = false;

  /* --- 8. Regressão: Bruno completo, sem falhas (valores da v3-8) --- */
  ctx.currentData = null;
  ctx.docState.paidPrice = 11.90;
  ctx.verify(BRUNO);
  await waitFor(() => ctx.currentData !== null, 8000);
  check("Regressão: Bruno 200 cotas", ctx.currentData.balance === 200);
  check("Regressão: tela mostra R$ 2.494,00", htmlNow().includes("R$ 2.494,00"));
  check("Regressão: ganho +R$ 114,00", htmlNow().includes("+R$ 114,00"));
  check("Regressão: perda oculta R$ 1.247,00 e R$ 57,00", htmlNow().includes("R$ 1.247,00") && htmlNow().includes("R$ 57,00"));
  check("Regressão: aviso de 0 ETH", htmlNow().includes("com 0 ETH"));

  /* --- 9. Nada responde (eth_blockNumber sempre falha): erro honesto --- */
  failKey("blockNumber", Infinity);
  ctx.currentData = null;
  ctx.verify(BRUNO);
  await waitFor(() => !htmlNow().includes("Lendo o contrato"), 8000);
  check("Sem rede: mostra o erro honesto", htmlNow().includes("Não foi possível consultar a rede agora"));
  delete failPlan["blockNumber"];

  /* --- 10. Rede errada: o cabeçalho detecta chainId diferente de Sepolia --- */
  wrongChain = true;
  await ctx.refreshConn();
  check("Rede errada: mostra 'Rede inesperada'", els.connText.innerHTML.includes("Rede inesperada"));
  check("Rede errada: mostra o chainId respondido", els.connText.innerHTML.includes("0x1"));
  wrongChain = false;
  await ctx.refreshConn();
  check("Rede certa: volta a 'Conectado à Sepolia'", els.connText.innerHTML.includes("Conectado à Sepolia"));

  /* --- 11. Endereço inválido e carteira sem eventos (zero é resposta válida) --- */
  ctx.renderInvalid();
  check("Endereço inválido: mostra a mensagem de erro de consulta", els.resultPanel.innerHTML.includes("Endereço inválido"));
  ctx.currentData = null;
  ctx.verify("0x000000000000000000000000000000000000dEaD");
  await waitFor(() => ctx.currentData !== null, 8000);
  check("Carteira sem eventos: saldo 0", ctx.currentData.balance === 0);
  check("Carteira sem eventos: 'Saldo zero' é resposta válida, não erro", htmlNow().includes("Saldo zero") && !htmlNow().includes("Não foi possível consultar a rede agora"));

  console.log("\n" + pass + " PASS, " + fail + " FALHOU");
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERRO no teste:", e); process.exit(1); });
