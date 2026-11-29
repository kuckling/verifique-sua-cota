# VSC — Verifique sua cota

![VSC — Verifique sua cota](logo-vsc-final.png)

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
- ⚖️ **Comparador:** o prometido em cadeia, o que você traz no seu documento e o saldo real

## Como usar

Abra a demonstração no navegador (não precisa instalar nada nem conectar carteira). Funciona com qualquer endereço de carteira na rede Sepolia. Ou abra `index.html` localmente.

## 📄 Contrato

`CotaToken.sol` — ERC-20 (OpenZeppelin 5.x), 6 decimais (1.000.000 = 1 cota), com emissão, bloqueio, desbloqueio e resgate. A promessa de venda fica registrada em cadeia (`prometer`, só o dono), e o preço da cota também (`definirPreco`, só o dono).

- Rede: Sepolia (chainId 11155111)
- Contrato: ver a ficha técnica na página (endereço e bloco inicial no `CONFIG` do `index.html`)

## ⚠️ Limitações

- **Custódia no banco:** a página só verifica carteiras públicas de autocustódia (como MetaMask). Quem compra cripto pelo app do próprio banco não tem um endereço próprio na cadeia: o banco guarda os ativos nas suas carteiras e o cliente só vê um saldo no app. Não há um endereço `0x...` para consultar — a única prova é o que o banco mostra.
- **Preço em cadeia:** o contrato guarda o preço da cota em centavos de real (`precoPorCota`, atualizado com `definirPreco`, só o dono), com histórico nos eventos `PrecoAtualizado`. O preço é declarado pela emissora: estar em cadeia prova QUANDO foi declarado, não que seja justo nem que haja lastro. O valor em dinheiro usa esse preço (exemplo: R$ 12,47).
- **Cobros embutidos:** taxas como a administração anual vão embutidas no preço e nunca aparecem na cadeia. A página mostra o gás de cada movimento (o que dá para ver) e avisa do que não dá para ver.

## 🔮 Trabalho futuro

- **Consultas multi-contrato e multi-rede:** a página hoje lê um contrato por vez (Sepolia). O próximo passo é um seletor de rede e a leitura de várias cópias do mesmo contrato em redes EVM (Ethereum, Polygon, BNB Smart Chain, Arbitrum, Optimism, Base, Avalanche C-Chain), mostrando o saldo por rede. O contrato não muda: o mesmo `CotaToken.sol` se implanta em cada rede, e cada cópia tem endereço e histórico próprios.
- **Indexador próprio com Supabase:** hoje a página lê os eventos direto do RPC público a cada abertura. O próximo passo é um indexador: um programa que escuta a cadeia, decodifica cada evento e o guarda numa tabela Supabase (Postgres), e a página lê dessa tabela — resposta instantânea, com filtros, mesmo com milhares de eventos. A cadeia segue sendo a fonte da verdade; o índice é uma cópia que precisa ser mantida (e corrigida em caso de reorganização da cadeia).

## 🤖 Uso de IA

Este projeto foi feito com assistência de IA: Muse (TEC-No'j) para compreensão, tradução, estrutura da página, textos em português, verificação de cálculos e frases dos eventos; e Gemini para uma segunda revisão do contrato. Todas as decisões são de Marlon Estuardo Alvarado Kuckling, que tem a responsabilidade final.

## 📁 Arquivos

- `index.html` — a página completa (HTML + CSS + JS em um só arquivo).
- `CotaToken.sol` — o contrato (ERC-20, OpenZeppelin 5.x).
- `README.md` — este arquivo.
- `LICENSE` — MIT.
- `logo-vsc-final.png` — o logo VSC.

## 📜 Licença

MIT — ver `LICENSE`.

## Autor

Marlon Estuardo Alvarado Kuckling · Guatemala · MIT
