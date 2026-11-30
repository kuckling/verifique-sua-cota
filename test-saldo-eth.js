/* Teste do saldo em ETH (v3-9) com RPC simulado.
   Uso: node test-saldo-eth-2026-11-30.js
   Não toca na rede real: fetch é simulado com os valores reais
   verificados em 2026-11-30 (Emisor 0,014824398189391842 ETH, Bruno 0 ETH). */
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
function hex32(n) { return "0x" + BigInt(n).toString(16).padStart(64, "0"); }

function mockFetch(url, opts) {
  if (String(url).includes("coingecko")) {
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ ethereum: { brl: 9118.64 } }) });
  }
  const body = JSON.parse(opts.body);
  const m = body.method, p = body.params;
  let result;
  if (m === "eth_blockNumber") result = "0xbb0000";            /* 12255232 */
  else if (m === "eth_chainId") result = "0xaa36a7";           /* 11155111 */
  else if (m === "eth_getBalance") {
    const a = p[0].toLowerCase();
    result = a === BRUNO ? "0x0" : hex32(14824398189391842n);   /* Emisor: 0,014824398189391842 ETH */
  }
  else if (m === "eth_getLogs") result = [];
  else if (m === "eth_call") {
    const data = p[0].data;
    const sel = data.slice(0, 10);
    const addr = ("0x" + data.slice(-40)).toLowerCase();
    if (sel === "0x70a08231") result = hex32(addr === BRUNO ? 200000000 : 800000000);
    else if (sel === "0x226cda83") result = hex32(0);
    else if (sel === "0x639be58d") result = hex32(addr === BRUNO ? 300000000 : 0);
    else if (sel === "0x8da5cb5b") result = "0x" + "0".repeat(24) + EMISOR.slice(2);
    else if (sel === "0x396a72a5") result = hex32(1247);
    else if (sel === "0x18160ddd") result = hex32(1000000000);
    else throw new Error("seletor não simulado: " + sel);
  }
  else throw new Error("método não simulado: " + m);
  return Promise.resolve({ ok: true, json: () => Promise.resolve({ jsonrpc: "2.0", id: body.id, result }) });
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

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log("PASS  " + name); }
  else { fail++; console.log("FALHOU  " + name); }
}

(async function () {
  await new Promise(r => setTimeout(r, 50)); /* carga: fetchEthBrl + refreshConn */

  /* --- fmtEth --- */
  check("fmtEth(0) = 0", ctx.fmtEth(0) === "0");
  check("fmtEth(0,0148...) = 0,014824", ctx.fmtEth(0.014824398189391842) === "0,014824");
  check("fmtEth(1.5) = 1,5", ctx.fmtEth(1.5) === "1,5");

  /* --- ethBalanceHTML: casos --- */
  const h0 = ctx.ethBalanceHTML({ ethBalance: 0 });
  check("0 ETH mostra Atenção + não consegue transferir", h0.includes("Atenção") && h0.includes("não consegue transferir nem resgatar"));
  check("0 ETH mostra o valor 0", h0.includes("0 <small"));
  const hE = ctx.ethBalanceHTML({ ethBalance: 0.014824398189391842 });
  check("Emisor mostra 0,014824 ETH", hE.includes("0,014824"));
  check("Emisor mostra valor em reais ao vivo (R$ 135,xx)", hE.includes("R$ 135,"));
  check("Emisor mostra 'consegue pagar o gas'", hE.includes("consegue pagar o gas"));
  check("Emisor indica câmbio em tempo real", hE.includes("em tempo real"));
  const hN = ctx.ethBalanceHTML({ ethBalance: null });
  check("leitura falhada mostra erro honesto", hN.includes("Não foi possível ler o saldo em ETH"));
  ctx.ETH_BRL_LIVE = false; ctx.ETH_BRL = 18500;
  const hF = ctx.ethBalanceHTML({ ethBalance: 0.5 });
  check("sem câmbio ao vivo, marca exemplo", hF.includes("exemplo"));
  ctx.ETH_BRL_LIVE = true; ctx.ETH_BRL = 9118.64;

  /* --- gainHTML: o ganho é sobre as cotas recebidas, não sobre a promessa --- */
  ctx.docState.paidPrice = 11.90; ctx.docState.simPrice = 12.47;
  const gB = ctx.gainHTML({ balance: 200, price: 12.47, promised: 300 });
  check("Bruno: frase diz 'pelas 200 cotas que você recebeu'", gB.includes("pelas 200 cotas que você recebeu"));
  check("Bruno: ganho +R$ 114,00", gB.includes("+R$ 114,00"));
  check("Bruno: nota cita promessa de 300 e diferença de 100", gB.includes("prometeu 300 cotas") && gB.includes("diferença de 100 cotas"));
  const gE = ctx.gainHTML({ balance: 800, price: 12.47, promised: 0 });
  check("Emisor: frase diz 'pelas 800 cotas que você recebeu'", gE.includes("pelas 800 cotas que você recebeu"));
  check("Emisor: ganho +R$ 456,00", gE.includes("+R$ 456,00"));
  check("Emisor: sem promessa, não cita diferença", !gE.includes("prometeu"));

  /* --- compareHTML: a perda oculta da promessa não cumprida --- */
  ctx.docState.docCotas = null; ctx.docState.paidPrice = 11.90;
  const cB = ctx.compareHTML({ promised: 300, balance: 200, price: 12.47 });
  check("Bruno: comparador mostra 100 cotas que faltam", cB.includes("100 cotas"));
  check("Bruno: comparador mostra R$ 1.247,00 que faltam", cB.includes("R$ 1.247,00"));
  check("Bruno: comparador mostra R$ 57,00 de ganho que falta", cB.includes("R$ 57,00"));
  check("Bruno: comparador chama de perda", cB.includes("perda"));
  const cE = ctx.compareHTML({ promised: 0, balance: 800, price: 12.47 });
  check("Emisor: comparador NÃO mostra perda oculta", !cE.includes("O que falta"));
  const cN = ctx.compareHTML({ promised: 300, balance: 200, price: null });
  check("Sem preço: mostra as 100 cotas, sem valor em reais", cN.includes("100 cotas") && !cN.includes("R$ 1.247"));
  const cM = ctx.compareHTML({ promised: 200, balance: 200, price: 12.47 });
  check("Promessa cumprida: sem nota de perda", !cM.includes("O que falta") && cM.includes("Confere"));

  /* verify() não devolve a promessa — espera-se até currentData mudar. */
  async function waitFor(fn, timeoutMs) {
    const t0 = Date.now();
    while (!fn()) {
      if (Date.now() - t0 > timeoutMs) throw new Error("timeout esperando a consulta");
      await new Promise(r => setTimeout(r, 20));
    }
  }

  /* --- verify() completo: Bruno (0 ETH, 200 cotas) --- */
  ctx.verify("0x30587c00C05ac997c7a8e0a321d8926aBC7Df369");
  await waitFor(() => ctx.currentData !== null, 5000);
  check("Bruno: currentData.ethBalance === 0", ctx.currentData.ethBalance === 0);
  check("Bruno: saldo 200 cotas", ctx.currentData.balance === 200);
  check("Bruno: tela mostra 'Seu saldo em ETH'", els.resultPanel.innerHTML.includes("Seu saldo em ETH"));
  check("Bruno: tela mostra o aviso de 0 ETH", els.resultPanel.innerHTML.includes("com 0 ETH"));

  /* --- verify() completo: Emisor (0,0148 ETH, 800 cotas) --- */
  ctx.currentData = null;
  ctx.verify("0xADCbE6B3d8c8a8CD1BDbE5686Ec0cc48012518fC");
  await waitFor(() => ctx.currentData !== null, 5000);
  check("Emisor: currentData.ethBalance = 0,014824398189391842",
    Math.abs(ctx.currentData.ethBalance - 0.014824398189391842) < 1e-12);
  check("Emisor: saldo 800 cotas", ctx.currentData.balance === 800);
  check("Emisor: tela mostra 0,014824 ETH", els.resultPanel.innerHTML.includes("0,014824"));
  check("Emisor: tela NÃO mostra o aviso de 0 ETH", !els.resultPanel.innerHTML.includes("com 0 ETH"));

  console.log("\n" + pass + " PASS, " + fail + " FALHOU");
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERRO no teste:", e); process.exit(1); });
