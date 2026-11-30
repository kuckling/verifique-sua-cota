# VSC — Verifique sua cota

![VSC — Verifique sua cota](logo-vsc-320.png)

[![Testar a demonstração](https://img.shields.io/badge/Testar_a_demonstracao-Abrir_a_pagina-2ea44f?style=for-the-badge)](https://kuckling.github.io/verifique-sua-cota/)

▶️ **Testar a demonstração:** https://kuckling.github.io/verifique-sua-cota/

**Entender o que a tecnologia promete e o que é real.**

Página "verifique sua cota": lê saldo e eventos de um contrato em rede de teste a partir de uma carteira e monta uma linha do tempo em português simples, com link para a transação original e tratamento de dados ausentes ou inconsistentes.

Projeto do HackLab Glina 2026 — desafio 5: "O que é a minha cota, afinal?" — equipe VSC.

## O que faz

- 💰 **Saldo e valor em dinheiro** — o que você tinha e o que você tem, em reais
- 📈 **Gráfica do valor em 30 dias** (7 / 30 / 90 dias)
- 🧾 **Linha do tempo dos movimentos**, com evidência técnica e link para o Etherscan
- ⛽ **Cobros: o gás de cada movimento** e o total
- 🔑 **Saldo em ETH da carteira** — quanto ETH ela tem para pagar o gás, em ETH e em reais; com 0 ETH, a página avisa que não dá para mover as cotas
- ⚖️ **Comparador:** o prometido em cadeia, o que você traz no seu documento e o saldo real

## ✨ Diferenciais

- **Promessa em cadeia + comparação em três vias:** a promessa de venda fica registrada no contrato (`prometer`, só o dono) e a página mostra lado a lado o prometido em cadeia, o que o investidor traz no seu documento e o saldo real — e sinaliza a diferença quando não batem. Quando a promessa não se cumpre, a página mostra em reais o que falta: quantas cotas não chegaram, quanto valem ao preço de hoje e o ganho que elas teriam gerado — a perda oculta que o bloco do ganho não mostra.
- **Preço em cadeia (oráculo):** o preço da cota é publicado no contrato (`definirPreco`, só o dono), com histórico nos eventos `PrecoAtualizado`. A cadeia prova QUANDO o preço foi declarado, não que seja justo nem que haja lastro.
- **Gás como cobro ao investidor:** a página explica o que é o gás em linguagem simples, mostra o gás de cada movimento e o total por carteira em reais — ao câmbio atual do ETH (CoinGecko, em tempo real), e mostra se o câmbio está ao vivo ou é o exemplo — e avisa que sem ETH na carteira não dá para mover as cotas. A página também mostra o saldo em ETH da carteira, com o valor aproximado em reais: com 0 ETH, o aviso é direto — não dá para transferir nem resgatar as cotas. Também avisa das taxas embutidas no preço (como a administração anual) que nunca aparecem na cadeia.
- **Leitura com respaldo (dois RPCs):** a página lê todos os dados da cadeia direto de dois endpoints públicos da Sepolia — [Tenderly](https://sepolia.gateway.tenderly.co) primeiro e [PublicNode](https://ethereum-sepolia-rpc.publicnode.com) como respaldo. Os dois dão os mesmos dados (saldo, bloqueios, promessa, preço, eventos, saldo em ETH, recibos de gas) e a página não precisa de cadastro, chave nem servidor próprio: se o primeiro não responde, ela tenta o segundo sozinha. E se uma parte da leitura falhar, a página mostra o que chegou e marca o que faltou, com botão para tentar de novo — em vez de uma tela de erro vazia.

## Como usar

Abra a demonstração no navegador (não precisa instalar nada nem conectar carteira). A página abre vazia — os saldos e movimentos só aparecem depois que você consulta uma carteira (botão Verificar ou uma das consultas rápidas). Funciona com qualquer endereço de carteira na rede Sepolia. Ou abra `index.html` localmente.

## 📸 Capturas

![Início da página, conectada à Sepolia](captura-inicio.png)

![O ciclo de vida de uma cota, na página ao vivo](captura-ciclo.png)

## 📄 Contrato

`CotaToken.sol` — ERC-20 (OpenZeppelin 5.x), 6 decimais (1.000.000 = 1 cota), com emissão, bloqueio, desbloqueio e resgate. A promessa de venda fica registrada em cadeia (`prometer`, só o dono), e o preço da cota também (`definirPreco`, só o dono).

- Rede: Sepolia (chainId 11155111)
- Contrato (v3, ativo): [`0x2E135B6eFD08aFab7B19837887bCEF1fE09881e6`](https://sepolia.etherscan.io/address/0x2E135B6eFD08aFab7B19837887bCEF1fE09881e6) — bloco de deploy 12.234.950. A v2 (`0x4aA07b162a745c32f675fEa8b8455F1CE3b30338`) foi uma implantação de teste anterior.

## 🧪 Como testar

**A promessa:** quem define a promessa é o emissor, o dono do contrato, com a função `prometer(carteira, quantidade)`. Ela fica registrada em cadeia (`prometido`) e cada mudança gera um evento `Promessa` — o histórico fica visível.

**Quem é o dono e de onde ele muda as coisas:** o dono é a carteira que implantou o contrato — na demonstração, a conta 1 da MetaMask (o endereço do emissor, acima). Só ela pode chamar `emitir`, `prometer`, `definirPreco`, `bloquear` e `desbloquear`. As mudanças são feitas no Remix (ambiente "Browser Extension" → rede Sepolia, com a MetaMask conectada), chamando a função e confirmando a transação: cada mudança custa gás e fica registrada em cadeia. A página nunca muda nada: ela só lê.

**Cenário da demonstração (carteiras de teste):**

- Emissor (dono): `0xADCbE6B3d8c8a8CD1BDbE5686Ec0cc48012518fC` — 1.000 cotas emitidas, 200 transferidas a Bruno (saldo atual: 800). Saldo em ETH: 0,0148.
- Investidor (Bruno): `0x30587c00C05ac997c7a8e0a321d8926aBC7Df369` — segunda conta na mesma MetaMask; recebeu 200 cotas ([transação](https://sepolia.etherscan.io/tx/0xd109c90249d2da3ff15b1b1c1856a16fd74692d9b05c79010bafd11c72f2e9c0)). Saldo em ETH: 0 — mesmo com 200 cotas, não consegue mover nada sem ETH.
- Carteira vazia (Vacía): `0x39642fa4A4308835eE6Aaf83DdB4a35B43367EBD` — terceira conta na mesma MetaMask; saldo zero, para testar o caso sem cotas.
- Promessa: 300 cotas prometidas a Bruno com `prometer` ([transação](https://sepolia.etherscan.io/tx/0x87cdc39fdb3f5bb70fbd3dcaf7f8e9feeec75a77dfd3eaf8f742b292f8149d62)) — é o caso de divergência (300 prometidos vs. 200 reais) e a página sinaliza a diferença. **A diferença é intencional:** existe de propósito para demonstrar que a página detecta a divergência. Para o caso de coincidência, prometa 200.
- Preço: `definirPreco(1200)` e depois `definirPreco(1247)` — histórico R$ 12,00 → R$ 12,47 ([primeiro preço](https://sepolia.etherscan.io/tx/0xdaa09b25b32f6952c64e22a94eee68cfcecacd6ef3d84d1d6dd1241d6236a153) · [segundo preço](https://sepolia.etherscan.io/tx/0xb105624d4ab25c8c9e96d08fc49ef54e1874b329553899ea72238ed0a7101909)).

**Dados fictícios declarados:** a promessa de 300 cotas é um cenário de demonstração, não uma promessa comercial real; as frases da seção "A vida de uma cota" são exemplos; o preço R$ 12,47 é declarado pela emissora (exemplo). Os saldos, eventos e taxas de gás em ETH são reais, lidos da Sepolia; o valor em reais do gás segue o câmbio atual do ETH (CoinGecko, em tempo real).

## 🔍 Evidência

- **Faucet:** 0,05 Sepolia ETH recebidos via Google Cloud Web3 Faucet — a carteira foi financiada antes do deploy.

![Faucet: 0,05 Sepolia ETH na carteira](evidencia-faucet.png)

- **Deploy (v3, ativo):** contrato CotaToken v3 implantado na Sepolia via Remix — transação confirmada. Contrato: [`0x2E135B6eFD08aFab7B19837887bCEF1fE09881e6`](https://sepolia.etherscan.io/address/0x2E135B6eFD08aFab7B19837887bCEF1fE09881e6). Transação: [`0x943a379cfa11bc1a9213d455329db532f879644b1a1006fc346049787d20e3c7`](https://sepolia.etherscan.io/tx/0x943a379cfa11bc1a9213d455329db532f879644b1a1006fc346049787d20e3c7) (bloco 12.234.950, taxa 0,0165 SepoliaETH).

- **Emissão (v3):** 1.000 cotas emitidas para a carteira do emissor. Transação: [`0xbcf35d6b0fa505a0bde471e3b7e309f6e63b1bafd39dbf79184bfdfa5566603b`](https://sepolia.etherscan.io/tx/0xbcf35d6b0fa505a0bde471e3b7e309f6e63b1bafd39dbf79184bfdfa5566603b) (bloco 12.235.014, gás 455.084 × 1,5 gwei ≈ 0,000683 ETH — o valor em reais segue o câmbio atual do ETH).

- **Promessa (v3):** 300 cotas prometidas a Bruno com `prometer`. Transação: [`0x87cdc39fdb3f5bb70fbd3dcaf7f8e9feeec75a77dfd3eaf8f742b292f8149d62`](https://sepolia.etherscan.io/tx/0x87cdc39fdb3f5bb70fbd3dcaf7f8e9feeec75a77dfd3eaf8f742b292f8149d62) (bloco 12.235.035).

- **Preço (v3):** `definirPreco(1200)` = R$ 12,00 — transação [`0xdaa09b25b32f6952c64e22a94eee68cfcecacd6ef3d84d1d6dd1241d6236a153`](https://sepolia.etherscan.io/tx/0xdaa09b25b32f6952c64e22a94eee68cfcecacd6ef3d84d1d6dd1241d6236a153) (bloco 12.235.059); depois `definirPreco(1247)` = R$ 12,47 — transação [`0xb105624d4ab25c8c9e96d08fc49ef54e1874b329553899ea72238ed0a7101909`](https://sepolia.etherscan.io/tx/0xb105624d4ab25c8c9e96d08fc49ef54e1874b329553899ea72238ed0a7101909) (bloco 12.235.064).

- **Transferência (v3):** 200 cotas do Emissor para Bruno. Transação: [`0xd109c90249d2da3ff15b1b1c1856a16fd74692d9b05c79010bafd11c72f2e9c0`](https://sepolia.etherscan.io/tx/0xd109c90249d2da3ff15b1b1c1856a16fd74692d9b05c79010bafd11c72f2e9c0) (bloco 12.235.090, gás 466.015 × 1,5 gwei ≈ 0,000699 ETH — o valor em reais segue o câmbio atual do ETH).

- **Implantação anterior (v2, teste):** contrato [`0x4aA07b162a745c32f675fEa8b8455F1CE3b30338`](https://sepolia.etherscan.io/address/0x4aA07b162a745c32f675fEa8b8455F1CE3b30338), emissão de 1.000 cotas na transação [`0xd1eae974c4f3656f9a1506aa3c57fadf1894c52e1c089a5334f2356002ce122f`](https://sepolia.etherscan.io/tx/0xd1eae974c4f3656f9a1506aa3c57fadf1894c52e1c089a5334f2356002ce122f) (bloco 12.227.632).

![Deploy do contrato no Remix](evidencia-deploy.png)

![Emissão de 1.000 cotas](evidencia-mint.png)

- **Carteiras de teste:** as três contas na mesma MetaMask — Emisor (dono), Bruno (investidor) e Vacía (saldo zero).

![Carteiras de teste no MetaMask](evidencia-carteiras.png)

## ⚠️ Limitações

- **Custódia no banco:** a página só verifica carteiras públicas de autocustódia (como MetaMask). Quem compra cripto pelo app do próprio banco não tem um endereço próprio na cadeia: o banco guarda os ativos nas suas carteiras e o cliente só vê um saldo no app. Não há um endereço `0x...` para consultar — a única prova é o que o banco mostra.
- **Preço em cadeia:** o contrato guarda o preço da cota em centavos de real (`precoPorCota`, atualizado com `definirPreco`, só o dono), com histórico nos eventos `PrecoAtualizado`. O preço é declarado pela emissora: estar em cadeia prova QUANDO foi declarado, não que seja justo nem que haja lastro. O valor em dinheiro usa esse preço (exemplo: R$ 12,47).
- **Cobros embutidos:** taxas como a administração anual vão embutidas no preço e nunca aparecem na cadeia. A página mostra o gás de cada movimento (o que dá para ver) e avisa do que não dá para ver. O valor em reais do gás é convertido ao câmbio do momento da consulta, não ao câmbio do dia do movimento.
- **Disponibilidade dos RPCs públicos:** os endpoints gratuitos da Sepolia podem ficar indisponíveis por alguns minutos. Quando isso acontece, a página avisa honestamente e basta tentar de novo.

## 🔮 Trabalho futuro

- **Consultas multi-contrato e multi-rede:** a página hoje lê um contrato por vez (Sepolia). O próximo passo é um seletor de rede e a leitura de várias cópias do mesmo contrato em redes EVM (Ethereum, Polygon, BNB Smart Chain, Arbitrum, Optimism, Base, Avalanche C-Chain), mostrando o saldo por rede. O contrato não muda: o mesmo `CotaToken.sol` se implanta em cada rede, e cada cópia tem endereço e histórico próprios.
- **Indexador próprio com Supabase:** hoje a página lê os eventos direto do RPC público a cada abertura. O próximo passo é um indexador: um programa que escuta a cadeia, decodifica cada evento e o guarda numa tabela Supabase (Postgres), e a página lê dessa tabela — resposta instantânea, com filtros, mesmo com milhares de eventos. A cadeia segue sendo a fonte da verdade; o índice é uma cópia que precisa ser mantida (e corrigida em caso de reorganização da cadeia).

## 🤖 Uso de IA

Este projeto foi feito com assistência de IA: Muse (TEC-No'j) para compreensão, tradução, estrutura da página, textos em português, verificação de cálculos e frases dos eventos; e Gemini para uma segunda revisão do contrato. Todas as decisões são de Marlon Estuardo Alvarado Kuckling, que tem a responsabilidade final.

## 📁 Arquivos

- `index.html` — a página completa (HTML + CSS + JS em um só arquivo).
- `CotaToken.sol` — o contrato (ERC-20, OpenZeppelin 5.x).
- `CotaToken-abi.json` — a ABI do contrato (gerada do `CotaToken.sol` com solc 0.8.39).
- `CASOS_DE_TESTE.md` — os casos de teste da guia (como reproduzir, o esperado e o verificado).
- `test-saldo-eth.js`, `test-resiliencia.js` — testes automatizados (Node.js, sem rede real): `node test-saldo-eth.js`, `node test-resiliencia.js`.
- `README.md` — este arquivo.
- `LICENSE` — MIT.
- `logo-vsc-final.png` — o logo VSC (alta resolução).
- `logo-vsc-320.png` — o logo VSC (320×320, usado no topo deste README).
- `captura-inicio.png` — captura da página ao vivo (início, conectada à Sepolia).
- `captura-ciclo.png` — captura da página ao vivo (o ciclo de vida de uma cota).
- `evidencia-faucet.png`, `evidencia-deploy.png`, `evidencia-mint.png`, `evidencia-carteiras.png` — capturas de evidência (faucet, deploy, emissão e carteiras de teste).

## 📜 Licença

MIT — ver `LICENSE`.

## Autor

Marlon Estuardo Alvarado Kuckling · Guatemala · MIT
