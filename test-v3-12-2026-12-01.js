/* Teste da v3-12 (2026-12-01) com RPC simulado.
   Uso: node test-v3-12-2026-12-01.js   (na pasta com index.html = v3-12)
   Não toca na rede real: fetch é simulado com os valores reais
   verificados em 2026-11-30 APÓS o resgate (Bruno 100 cotas, 100
   bloqueadas, prometido 300, preço R$ 12,47).
   Cobre só o que a v3-12 mudou: gramática "pago pela emissora" e
   rótulos de valor no primeiro e no último ponto da gráfica. As
   seções A–F são a regressão da v3-11 (lotes, reintento, hueco). */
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

/* Timestamps reais (UTC): promessa 29 nov 00:14, recepção 29 nov 00:26,
   bloqueio 30 nov 20:37, resgate 30 nov 23:27. */
const TS_PROMESSA = Math.floor(Date.UTC(2026, 10, 29, 0, 14, 0) / 1000);
const TS_RECEBIDO = Math.floor(Date.UTC(2026, 10, 29, 0, 26, 0) / 1000);
const TS_BLOQUEIO = Math.floor(Date.UTC(2026, 10, 30, 20, 37, 0) / 1000);
const TS_RESGATE = Math.floor(Date.UTC(2026, 10, 30, 23, 27, 0) / 1000);
const TS_PRECO1 = Math.floor(Date.UTC(2026, 10, 29, 0, 19, 0) / 1000);
const TS_PRECO2 = Math.floor(Date.UTC(2026, 10, 29, 0, 20, 0) / 1000);
function tsHex(ts) { return "0x" + ts.toString(16); }

const TX_TRANSFER = "0xd109c90249d2da3ff15b1b1c1856a16fd74692d9b05c79010bafd11c72f2e9c0";
const TX_PROMESSA = "0x87cdc39fdb3f5bb70fbd3dcaf7f8e9feeec75a77dfd3eaf8f742b292f8149d62";
const TX_PRECO1 = "0xdaa09b25b32f6952c64e22a94eee68cfcecacd6ef3d84d1d6dd1241d6236a153";
const TX_PRECO = "0xb105624d4ab25c8c9e96d08fc49ef54e1874b329553899ea72238ed0a7101909";
const TX_BLOQUEIO = "0xa98ef87dad5fb61511e05a012ee44fccc6d51ffff17e3e9e8300d88b7d8d21d1";
const TX_RESGATE = "0xc87f00aae8c15986fa967ffbff9b070b35865ca7155fc2549657f5c6d7415ccf";

let TOPICS = null;
const failPlan = {};
function failKey(key, times) { failPlan[key] = times; }
function shouldFail(key) {
  if (!(key in failPlan)) return false;
  if (failPlan[key] === Infinity) return true;
  if (failPlan[key] > 0) { failPlan[key]--; return true; }
  return false;
}
/* Quando true, o log da recepção usa a mesma transação dos preços:
   testa o enrich compartilhado (o recibo dessa tx só pode ser lido 1 vez). */
let sharedTx = false;
/* Concorrência de eth_getLogs e contagem de recibos por tx. */
let inflightLogs = 0, maxLogs = 0;
const receiptCalls = {};

function logObj(topics, data, block, logIndex, tx, ts) {
  return { address: "0x2e135b6efd08afab7b19837887bcef1fe09881e6", topics, data, blockNumber: "0x" + block.toString(16), logIndex: "0x" + logIndex.toString(16), transactionHash: tx, blockTimestamp: tsHex(ts) };
}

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
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: "0xaa36a7" }) });
  }
  if (m === "eth_getBalance") {
    const a = p[0].toLowerCase();
    const result = (a === BRUNO) ? "0x118e9e7c0e9000" : hex32(9517498187755042n); /* Bruno 0,004351 ETH; Emisor 0,009517... */
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result }) });
  }
  if (m === "eth_getLogs") {
    inflightLogs++; maxLogs = Math.max(maxLogs, inflightLogs);
    const finish = (res) => { inflightLogs--; return res; };
    const topics = p[0].topics || [];
    if (topics[0] === TOPICS.PrecoAtualizado) {
      if (shouldFail("logs-price")) { inflightLogs--; return Promise.reject(new Error("RPC sem resposta")); }
      const logs = [
        logObj([TOPICS.PrecoAtualizado], "0x" + hex32(0).slice(2) + hex32(1200).slice(2), 12235059, 0, TX_PRECO1, TS_PRECO1),
        logObj([TOPICS.PrecoAtualizado], "0x" + hex32(1200).slice(2) + hex32(1247).slice(2), 12235064, 0, TX_PRECO, TS_PRECO2)
      ];
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: finish(logs) }) });
    }
    if (topics[0] === TOPICS.Promessa) {
      if (shouldFail("logs-promessa")) { inflightLogs--; return Promise.reject(new Error("RPC sem resposta")); }
      if (topics[1] !== padTopic(BRUNO)) return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: finish([]) }) });
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: finish([
        logObj([TOPICS.Promessa, padTopic(BRUNO)], hex32(300000000), 12235035, 0, TX_PROMESSA, TS_PROMESSA)
      ]) }) });
    }
    if (topics[0] === TOPICS.Transfer) {
      if (topics[1] === padTopic(BRUNO)) {
        if (shouldFail("logs-transfer-out")) { inflightLogs--; return Promise.reject(new Error("RPC sem resposta")); }
        /* De Bruno (resgate: queima para o endereço zero). */
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: finish([
          logObj([TOPICS.Transfer, padTopic(BRUNO), padTopic(ZERO)], hex32(100000000), 12248237, 0, TX_RESGATE, TS_RESGATE)
        ]) }) });
      }
      if (topics[2] === padTopic(BRUNO)) {
        if (shouldFail("logs-transfer-in")) { inflightLogs--; return Promise.reject(new Error("RPC sem resposta")); }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: finish([
          logObj([TOPICS.Transfer, padTopic(ZERO), padTopic(BRUNO)], hex32(200000000), 12235090, 0, sharedTx ? TX_PRECO : TX_TRANSFER, TS_RECEBIDO)
        ]) }) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: finish([]) }) });
    }
    if (topics[0] === TOPICS.Bloqueio) {
      if (shouldFail("logs-bloqueio")) { inflightLogs--; return Promise.reject(new Error("RPC sem resposta")); }
      if (topics[1] !== padTopic(BRUNO)) return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: finish([]) }) });
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: finish([
        logObj([TOPICS.Bloqueio, padTopic(BRUNO)], hex32(100000000), 12247455, 0, TX_BLOQUEIO, TS_BLOQUEIO)
      ]) }) });
    }
    if (topics[0] === TOPICS.Resgate) {
      if (topics[1] !== padTopic(BRUNO)) return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: finish([]) }) });
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: finish([
        logObj([TOPICS.Resgate, padTopic(BRUNO)], hex32(100000000), 12248237, 1, TX_RESGATE, TS_RESGATE)
      ]) }) });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: finish([]) }) });
  }
  if (m === "eth_getTransactionReceipt") {
    if (shouldFail("receipt:" + p[0])) return Promise.reject(new Error("RPC sem resposta"));
    receiptCalls[p[0]] = (receiptCalls[p[0]] || 0) + 1;
    const from = (p[0] === TX_RESGATE) ? BRUNO : EMISOR;
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: {
      gasUsed: "0x70f0", effectiveGasPrice: "0x59682f00", from, transactionHash: p[0]
    } }) });
  }
  if (m === "eth_getBlockByNumber") {
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result: { timestamp: tsHex(TS_RECEBIDO) } }) });
  }
  if (m === "eth_call") {
    const data = p[0].data;
    const sel = data.slice(0, 10);
    const addr = ("0x" + data.slice(-40)).toLowerCase();
    if (shouldFail("eth_call:" + sel)) return Promise.reject(new Error("RPC sem resposta"));
    let result;
    if (sel === "0x70a08231") result = hex32(addr === BRUNO ? 100000000 : 800000000);
    else if (sel === "0x226cda83") result = hex32(addr === BRUNO ? 100000000 : 0);
    else if (sel === "0x639be58d") result = hex32(addr === BRUNO ? 300000000 : 0);
    else if (sel === "0x8da5cb5b") result = "0x" + "0".repeat(24) + EMISOR.slice(2);
    else if (sel === "0x396a72a5") result = hex32(1247);
    else if (sel === "0x18160ddd") result = hex32(900000000);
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

  /* --- A. Carga completa pós-resgate: 4 movimentos, gráfica com hoje --- */
  maxLogs = 0;
  ctx.currentData = null;
  ctx.verify(BRUNO);
  await waitFor(() => ctx.currentData !== null, 10000);
  check("Pós-resgate: saldo 100 cotas", ctx.currentData.balance === 100);
  check("Pós-resgate: 100 bloqueadas", ctx.currentData.locked === 100);
  check("Pós-resgate: prometido 300", ctx.currentData.promised === 300);
  check("Pós-resgate: 4 movimentos na linha do tempo", ctx.currentData.moves.length === 4);
  check("Pós-resgate: resgate aparece na linha do tempo", htmlNow().includes("resgatou 100 cotas"));
  check("Lotes: no máximo 4 eth_getLogs ao mesmo tempo (antes eram 7)", maxLogs <= 4);
  check("Lotes: os logs rodaram em lotes (mais de 1 em voo chegou a haver)", maxLogs >= 2);
  check("Gráfica: '(hoje)' aparece uma só vez", (htmlNow().match(/\(hoje\)/g) || []).length === 1);
  check("Gráfica: delta mostra a queda para R$ 1.247 (−R$ 1.153,00)", htmlNow().includes("−R$ 1.153,00"));
  check("Gráfica: nota explica que a queda é o resgate, não o preço", htmlNow().includes("resgate de 100 cotas") && htmlNow().includes("não caiu o preço"));

  /* --- B. Um log falha 2 vezes (os 2 endpoints) e volta no reintento --- */
  failKey("logs-promessa", 2);
  ctx.currentData = null;
  ctx.verify(BRUNO);
  await waitFor(() => ctx.currentData !== null, 10000);
  check("Reintento de logs: promessa aparece após falha nos 2 endpoints", ctx.currentData.moves.some(m => m.kind === "promise"));
  check("Reintento de logs: logsPartial fica false", ctx.currentData.logsPartial === false);
  delete failPlan["logs-promessa"];

  /* --- C. Um filtro falha sempre: hueco no lugar, com faixa e botão --- */
  failKey("logs-promessa", Infinity);
  ctx.currentData = null;
  ctx.verify(BRUNO);
  await waitFor(() => ctx.currentData !== null, 10000);
  check("Hueco: logsPartial é true", ctx.currentData.logsPartial === true);
  check("Hueco: faixa que falhou fica registrada", ctx.currentData.logsPartialRanges.length === 1 && ctx.currentData.logsPartialRanges[0].from === 12234950);
  check("Hueco: linha 'tl-gap' aparece na linha do tempo", htmlNow().includes("tl-item tl-gap"));
  check("Hueco: mostra 'entre os blocos'", htmlNow().includes("entre os blocos"));
  check("Hueco: mostra o botão 'Tentar de novo'", htmlNow().includes("Tentar de novo"));
  check("Hueco: aviso genérico antigo não aparece", !htmlNow().includes("alguns movimentos podem estar faltando"));
  check("Hueco: os outros 3 movimentos continuam visíveis", ctx.currentData.moves.length === 3);
  delete failPlan["logs-promessa"];

  /* --- D. Preços falham sempre: nota do preço mostra a faixa --- */
  failKey("logs-price", Infinity);
  ctx.currentData = null;
  ctx.verify(BRUNO);
  await waitFor(() => ctx.currentData !== null, 10000);
  check("Preços: priceLogsPartial é true", ctx.currentData.priceLogsPartial === true);
  check("Preços: nota mostra a faixa que não carregou", htmlNow().includes("Não carregou a faixa dos blocos"));
  check("Preços: preço atual continua certo (lido direto)", htmlNow().includes("R$ 12,47"));
  delete failPlan["logs-price"];

  /* --- E. Um recibo falha 2 vezes (os 2 endpoints) e volta no reintento --- */
  failKey("receipt:" + TX_RESGATE, 2);
  ctx.currentData = null;
  ctx.verify(BRUNO);
  await waitFor(() => ctx.currentData !== null, 10000);
  check("Reintento de recibo: nenhum movimento fica sem gas", !htmlNow().includes("não foi possível ler (problema de rede)"));
  delete failPlan["receipt:" + TX_RESGATE];

  /* --- F. Enrich compartilhado: tx nas duas listas, recibo lido 1 vez --- */
  sharedTx = true;
  for (const k of Object.keys(receiptCalls)) delete receiptCalls[k];
  ctx.currentData = null;
  ctx.verify(BRUNO);
  await waitFor(() => ctx.currentData !== null, 10000);
  check("Enrich compartilhado: recibo da tx compartilhada lido 1 vez", receiptCalls[TX_PRECO] === 1);
  check("Enrich compartilhado: movimentos continuam 4", ctx.currentData.moves.length === 4);
  sharedTx = false;

  /* --- G. Gramática: "pago pela emissora", nunca "pago por a emissora" --- */
  ctx.currentData = null;
  ctx.verify(BRUNO);
  await waitFor(() => ctx.currentData !== null, 10000);
  check("Gramática: 'pago pela emissora' aparece (3 movimentos da emissora)", htmlNow().includes("pago pela emissora"));
  check("Gramática: 'pago por a emissora' não aparece em lugar nenhum", !htmlNow().includes("pago por a emissora"));
  check("Gramática: o resgate (pago por Bruno) diz 'pago por você'", htmlNow().includes("pago por você"));

  /* --- H. Rótulos de valor na gráfica: primeiro e último ponto --- */
  function ptLabels(html) {
    const out = [];
    const re = /<text class="pt-lbl" x="([\d.]+)" y="([\d.]+)"([^>]*)>([^<]+)<\/text>/g;
    let m;
    while ((m = re.exec(html))) out.push({ x: +m[1], y: +m[2], anchorEnd: /text-anchor="end"/.test(m[3]), value: m[4] });
    return out;
  }
  const chartSvg = (htmlNow().match(/<svg viewBox="0 0 640 216"[\s\S]*?<\/svg>/) || [""])[0];
  const labels = ptLabels(chartSvg);
  check("Gráfica: exatamente 2 rótulos de valor (primeiro e último)", labels.length === 2);
  check("Gráfica: primeiro rótulo é R$ 2.400,00", labels[0] && labels[0].value === "R$ 2.400,00");
  check("Gráfica: último rótulo é R$ 1.247,00", labels[1] && labels[1].value === "R$ 1.247,00");
  check("Gráfica: último rótulo ancorado à direita", labels[1] && labels[1].anchorEnd === true);
  const lineM = chartSvg.match(/d="M([\d.]+) ([\d.]+)/);
  const circleM = chartSvg.match(/<circle cx="[\d.]+" cy="([\d.]+)"/);
  check("Gráfica: primeiro rótulo acima do ponto (não bate no eixo)", lineM && labels[0] && labels[0].y < +lineM[2]);
  check("Gráfica: último rótulo acima do ponto", circleM && labels[1] && labels[1].y < +circleM[1]);
  check("Gráfica: '(hoje)' continua uma só vez", (htmlNow().match(/\(hoje\)/g) || []).length === 1);
  check("Gráfica: delta continua −R$ 1.153,00", htmlNow().includes("−R$ 1.153,00"));

  /* --- I. Rótulo abaixo do ponto quando o ponto está perto do topo ---
     Preços invertidos (o primeiro é o máximo): o primeiro rótulo tem
     de ir abaixo do ponto, para não bater no rótulo do eixo. */
  const d2 = Object.assign({}, ctx.currentData, { pricePoints: [{ ts: TS_PRECO1, cents: 1247 }, { ts: TS_PRECO2, cents: 1200 }] });
  const chart2 = ctx.chartHTML(d2);
  const labels2 = ptLabels(chart2);
  const lineM2 = chart2.match(/d="M([\d.]+) ([\d.]+)/);
  check("Gráfica: ponto no topo tem rótulo R$ 2.494,00", labels2[0] && labels2[0].value === "R$ 2.494,00");
  check("Gráfica: rótulo do ponto no topo vai ABAIXO do ponto", lineM2 && labels2[0] && labels2[0].y > +lineM2[2]);
  check("Gráfica: último rótulo continua R$ 1.247,00", labels2[1] && labels2[1].value === "R$ 1.247,00");

  console.log("\n" + pass + " pass, " + fail + " fail");
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERRO:", e); process.exit(1); });
