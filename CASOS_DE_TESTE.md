# Casos de teste — VSC (Verifique sua cota)

Como testar a página contra o guia do desafio 5 (`05-guia.md`, seção "Como testar"):
endereço inválido, rede errada, carteira sem eventos, RPC indisponível e
metadado ausente — e a diferença entre zero e erro de consulta. Cada caso
diz como reproduzir, o que se espera e o que foi verificado.

Página ao vivo: https://kuckling.github.io/verifique-sua-cota/
Contrato: [`0x2E135B6eFD08aFab7B19837887bCEF1fE09881e6`](https://sepolia.etherscan.io/address/0x2E135B6eFD08aFab7B19837887bCEF1fE09881e6)
(`CotaToken.sol`, ABI em `CotaToken-abi.json`).

## Ambiente

| Item | Valor |
|---|---|
| Rede | Sepolia, chainId 11155111 |
| Contrato | `0x2E135B6eFD08aFab7B19837887bCEF1fE09881e6` (deploy bloco 12234950, tx `0x943a379cfa11bc1a9213d455329db532f879644b1a1006fc346049787d20e3c7`) |
| Decimais | 6 (1 cota = 1.000.000 unidades mínimas) |
| Preço no contrato | R$ 12,47 (`precoPorCota` = 1247 centavos) — valor de exemplo, declarado pela emissora |
| Leitura | RPCs públicos da Sepolia: Tenderly (`https://sepolia.gateway.tenderly.co`) primeiro, PublicNode (`https://ethereum-sepolia-rpc.publicnode.com`) como respaldo; câmbio ETH/BRL da CoinGecko, em tempo real |
| Explorador | https://sepolia.etherscan.io |

## Carteiras de teste (só endereços públicos — nunca publique chaves privadas)

| Carteira | Endereço | Estado verificado em 2026-11-30 |
|---|---|---|
| Emisor (dono) | `0xADCbE6B3d8c8a8CD1BDbE5686Ec0cc48012518fC` | 800 cotas, 0,014824398189391842 ETH |
| Bruno (investidor) | `0x30587c00C05ac997c7a8e0a321d8926aBC7Df369` | 200 cotas, prometido 300, 0 ETH |
| Vacía (saldo zero) | `0x39642fa4A4308835eE6Aaf83DdB4a35B43367EBD` | 0 cotas, 0 ETH |

## Movimentos reais na testnet (reprodução)

| Movimento | Bloco | Tx hash |
|---|---|---|
| Emissão: 1.000 cotas ao Emisor | 12235014 | `0xbcf35d6b0fa505a0bde471e3b7e309f6e63b1bafd39dbf79184bfdfa5566603b` |
| Promessa: 300 cotas ao Bruno | 12235035 | `0x87cdc39fdb3f5bb70fbd3dcaf7f8e9feeec75a77dfd3eaf8f742b292f8149d62` |
| Preço: `definirPreco(1200)` = R$ 12,00 | 12235059 | `0xdaa09b25b32f6952c64e22a94eee68cfcecacd6ef3d84d1d6dd1241d6236a153` |
| Preço: `definirPreco(1247)` = R$ 12,47 | 12235064 | `0xb105624d4ab25c8c9e96d08fc49ef54e1874b329553899ea72238ed0a7101909` |
| Transferência: 200 cotas Emisor → Bruno | 12235090 | `0xd109c90249d2da3ff15b1b1c1856a16fd74692d9b05c79010bafd11c72f2e9c0` |
| Bloqueio de 100 cotas do Bruno | pendente | — |
| Intento de transferir cotas bloqueadas (deve falhar) | pendente | — |
| Resgate de 100 cotas do Bruno | pendente | — |

## Casos

### CT-01 — Endereço inválido
- **Reproduzir:** na página, toque no chip "Endereço inválido (erro)" ou cole `0x123-carteira-errada` e toque em "Verificar no contrato".
- **Esperado:** mensagem "Endereço inválido" explicando o formato (0x + 40 hexadecimais) e que isto é um erro de consulta, diferente de saldo zero.
- **Verificado:** teste automatizado (`test-resiliencia.js`, 2026-11-30).

### CT-02 — Rede errada
- **Reproduzir:** a página lê só da Sepolia (chainId 11155111) por RPC público, sem carteira conectada — não há como trocar de rede no navegador. O cabeçalho verifica o `chainId` respondido: se for diferente, mostra "Rede inesperada · chainId …".
- **Esperado:** com chainId diferente de 11155111, o cabeçalho avisa; com Sepolia, mostra "Conectado à Sepolia".
- **Verificado:** teste automatizado (`test-resiliencia.js`, 2026-11-30) simulando chainId `0x1` (mainnet) e voltando a Sepolia.

### CT-03 — Carteira sem eventos (zero é resposta válida)
- **Reproduzir:** toque no chip "Endereço válido, sem cotas" (`0x000000000000000000000000000000000000dEaD`) ou cole o endereço da Vacía.
- **Esperado:** "Saldo zero — e isto é uma resposta válida": a consulta funcionou, a resposta é que não há nada aqui.
- **Verificado:** teste automatizado (`test-resiliencia.js`, 2026-11-30).

### CT-04 — RPC indisponível
- **Reproduzir:** consulte uma carteira com o RPC público fora do ar (ou simule a falha).
- **Esperado:** a página reintenta cada leitura sozinha (dois RPCs, duas tentativas por leitura). Se uma parte falhar, mostra o que chegou e marca o que faltou com a legenda "problema de rede" e o botão "Tentar de novo" — nunca uma tela de erro vazia. Só quando nada responde (nem o bloco atual) aparece o erro geral.
- **Verificado:** teste ao vivo no navegador em 2026-11-30 (consultas falharam por indisponibilidade intermitente dos RPCs e voltaram ao reintentar) e testes automatizados (`test-resiliencia.js`: reintento, parcial por saldo/logs/recibo, sem rede).

### CT-05 — Zero e erro de consulta não são a mesma resposta
- **Reproduzir:** compare CT-03 (zero válido) com CT-04 (erro).
- **Esperado:** zero mostra "Saldo zero — resposta válida"; falha de consulta mostra a legenda de problema de rede ou o erro honesto, e nunca um zero inventado.
- **Verificado:** testes automatizados (`test-resiliencia.js`, 2026-11-30).

### CT-06 — Saldo lido do contrato × saldo reconstruído pelos eventos
- **Reproduzir:** consulte o Emisor e o Bruno na página e leia a linha "Conferência aprovada".
- **Esperado:** o saldo lido (`balanceOf`) coincide com o saldo reconstruído somando os eventos da linha do tempo; se divergir, a página sinaliza "Divergência encontrada".
- **Verificado:** ao vivo em 2026-11-30 — Emisor 800 = 800, Bruno 200 = 200 ("Conferência aprovada").

### CT-07 — Ordenação e consulta repetida sem duplicar
- **Reproduzir:** consulte a mesma carteira duas vezes seguidas; observe a linha do tempo.
- **Esperado:** os movimentos aparecem ordenados por bloco e índice do log (do mais recente ao mais antigo), e a segunda consulta não duplica nenhum movimento (deduplicação por `transactionHash:logIndex`).
- **Verificado:** no código (ordenação e deduplicação implementadas) e ao vivo em 2026-11-30, 18:34 — Emisor 2 → 2 movimentos, mesma ordem, sem duplicados; Bruno 2 → 1: a segunda consulta perdeu o evento Promessa (bloco 12235035) por carga parcial do RPC, com a legenda de problema de rede exibida. A página não duplica, mas a repetição depende do RPC: o mesmo evento pode faltar numa consulta e aparecer na outra.

### CT-08 — Encontrar um movimento no explorador sem ajuda
- **Reproduzir:** peça a uma pessoa que nunca viu o projeto para encontrar a transferência de 200 cotas no explorador (link na evidência de cada movimento) e explicar o que conseguiu confirmar.
- **Esperado:** a pessoa encontra a transação, o bloco, a quantidade e as carteiras, sem ajuda.
- **Verificado:** pendente — testes com 5 pessoas em 2026-12-02.

### CT-09 — Metadado ausente (preço não publicado)
- **Reproduzir:** (caso de código) se o contrato não tivesse preço (`precoPorCota` = 0), a página mostraria "O contrato ainda não tem preço definido" e os valores em reais ficariam indisponíveis — nunca usaria um preço de exemplo no lugar.
- **Esperado:** sem preço no contrato, sem valores em reais; com falha só na leitura do preço, a legenda diz que o saldo e os movimentos foram lidos normalmente.
- **Verificado:** no código (`oracleHTML`); não testável ao vivo no contrato atual, que já tem preço publicado.

### CT-10 — Operação bloqueada (o intento deve falhar)
- **Reproduzir:** com 100 cotas do Bruno bloqueadas, o Bruno tenta transferir 150 cotas para a Vacía. A transação deve falhar com "Cotas bloqueadas".
- **Esperado:** a tentativa falha na cadeia; a página mostra o intento bloqueado na linha do tempo e o hash da transação que falhou como evidência.
- **Verificado:** ✓ 2026-11-30 ~23:20 — Bruno tentou `transfer(Vacía, 150000000)` no Remix e o contrato reverteu na simulação com "Cotas bloqueadas" (execution reverted, CALL_EXCEPTION; from Bruno 0x30587c00C05ac997c7a8e0a321d8926aBC7Df369, to v3). Captura de tela guardada como evidência. MetaMask também avisou antes de confirmar: "Es probable que esta transacción falle" (150 COTA, de Bruno para Vacía). **Na cadeia, transação enviada e revertida: hash 0x99168ac409bbe7fdf6381cbe9a8498465c0903960dbb06e7a3562b63756474c9, bloco 12248218, status 0 (falhou), gas 21.468 × 1,5 gwei ≈ 0,000032 ETH — Bruno segue com 200 cotas e Vacía com 0.**

### CT-11 — Resgate
- **Reproduzir:** o Bruno resgata 100 cotas (`resgatar(100000000)`). O saldo livre cai a 0, o bloqueado segue 100 e o `totalSupply` cai de 1.000 para 900.
- **Esperado:** a linha do tempo mostra o resgate com data, bloco e gas; a página avisa que resgatar só queima as cotas — o pagamento em dinheiro é fora da cadeia.
- **Verificado:** ✓ 2026-11-30 ~23:27 — Bruno executou `resgatar(100000000)` no Remix; MetaMask mostrou "Usted envía -100" para o contrato v3. Transação confirmada na cadeia: hash 0xc87f00aae8c15986fa967ffbff9b070b35865ca7155fc2549657f5c6d7415ccf, bloco 12248237, status 1 (êxito), gas 411.439 × 1,5 gwei ≈ 0,000617 ETH. Estado verificado depois: balanceOf(Bruno) = 100 cotas, bloqueado(Bruno) = 100 cotas (0 livres), totalSupply = 900 cotas. O resgate só queimou as cotas — nenhum pagamento em dinheiro aconteceu na cadeia.

### CT-12 — Testes automatizados
- **Reproduzir:** na pasta do repositório, com Node.js instalado, rode:
  - `node test-saldo-eth.js` — saldo em ETH, ganho sobre as cotas recebidas, perda oculta da promessa.
  - `node test-resiliencia.js` — reintento, leitura parcial com legenda, validação de respostas, lotes, rede errada, endereço inválido, carteira sem eventos.
- **Esperado:** todos os testes passam sem tocar na rede real (o RPC é simulado com os valores reais verificados em 2026-11-30).
- **Verificado:** 32 + 36 = 68 verificações, todas passando em 2026-11-30.

## Limites honestos

- O preço R$ 12,47 é um exemplo declarado pela emissora para a demonstração, não uma cotação de mercado nem prova de lastro.
- Os RPCs públicos gratuitos podem ficar indisponíveis por alguns minutos; a página reintenta e mostra o que chegou (ver CT-04).
- O bloqueio (100 cotas do Bruno) está feito e verificado; o intento bloqueado reverteu na simulação com "Cotas bloqueadas" (CT-10); o resgate de 100 cotas está feito e verificado (CT-11).
