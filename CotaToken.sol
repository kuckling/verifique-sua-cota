// SPDX-License-Identifier: MIT
// CotaToken v3 — DECISIÓN DE MARLON (sáb 2026-11-28): desplegar hoy ANTES de
// los movimientos de prueba. La v2 (0x4aA07b162a745c32f675fEa8b8455F1CE3b30338)
// y su emisión de 1.000 cotas quedan como despliegue de prueba previo.
// Cambios frente a la v2 (todo lo demás idéntico):
//  - mapping prometido + evento Promessa + función prometer (solo el dueño).
//  - La promesa guarda CANTIDAD de cuotas, nunca precio.
//  - La promesa se puede actualizar (p. ej. si el inversionista compra más),
//    pero cada cambio es una transacción nueva con su evento y su fecha: el
//    historial queda visible, no se reescribe en silencio.
//  - NO sustituye al comparador que el inversionista escribe a mano: la página
//    debe mostrar las TRES cosas frente a frente — lo prometido en cadena
//    (escrito por la emisora), lo que el inversionista trae en su documento
//    (lo que él escribe) y el saldo real — y marcar si no coinciden.
//  - Quien escribe la promesa (la emisora, onlyOwner) paga el gas de esa
//    transacción, no el inversionista.
//  - Precio en cadena (oráculo simple, DECISIÓN DE MARLON sáb 2026-11-28
//    17:06): variable precoPorCota + evento PrecoAtualizado + función
//    definirPreco (solo el dueño). El precio se guarda en CENTAVOS de real
//    (R$ 12,47 = 1247). Cada cambio es una transacción nueva con su evento
//    y su fecha: el historial del precio queda en la cadena. La página lee
//    el precio actual con precoPorCota() y el historial con los eventos.
//    ADVERTENCIA HONESTA: el precio lo declara la emisora (el mismo que
//    vende). Que esté en la cadena prueba CUÁNDO se declaró y que no se
//    puede editar en silencio, pero NO prueba que el precio sea justo ni
//    que haya respaldo. La página debe decirlo.
// VERIFICADO: compila sin errores con solc + OpenZeppelin Contracts 5.x
// (2026-11-28). Igual conviene recompilar en Remix (0.8.20 o mayor)
// antes de desplegar, como se hizo con la v2.
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title CotaToken — token de prueba para el reto 5 (VerifiqueSuaCota)
/// @notice ERC-20 con 6 decimales (1 000 000 = 1 cota). Emision, bloqueo, rescate, promesa y precio en cadena.
contract CotaToken is ERC20, Ownable {
    uint8 private constant DECIMALES = 6;

    mapping(address => uint256) public bloqueado;

    /// @notice Cuotas prometidas por cuenta, escritas por la emisora (dueño).
    mapping(address => uint256) public prometido;

    /// @notice Precio actual de la cota en CENTAVOS de real (R$ 12,47 = 1247).
    /// @dev Lo declara la emisora (dueño). No es prueba de respaldo.
    uint256 public precoPorCota;

    event Bloqueio(address indexed conta, uint256 cantidad);
    event Desbloqueio(address indexed conta, uint256 cantidad);
    event Resgate(address indexed conta, uint256 cantidad);
    event Promessa(address indexed conta, uint256 cantidad);
    event PrecoAtualizado(uint256 precoAntigo, uint256 precoNovo);

    constructor() ERC20("VerifiqueSuaCota", "COTA") Ownable(msg.sender) {}

    function decimals() public pure override returns (uint8) {
        return DECIMALES;
    }

    /// @notice Emite cotas a una cuenta (solo el dueno).
    function emitir(address para, uint256 cantidad) external onlyOwner {
        _mint(para, cantidad);
    }

    /// @notice Registra lo prometido a una cuenta (solo el dueno, paga el gas).
    /// @dev No exige saldo: la promesa puede ser mayor que lo real, y eso es
    /// justo lo que la pagina debe marcar. Actualizarla emite un evento nuevo.
    function prometer(address conta, uint256 cantidad) external onlyOwner {
        prometido[conta] = cantidad;
        emit Promessa(conta, cantidad);
    }

    /// @notice Fija el precio de la cota en centavos de real (solo el dueno, paga el gas).
    /// @dev Cada cambio emite un evento nuevo: el historial del precio queda
    /// en la cadena. El precio lo declara la emisora; no es prueba de respaldo.
    function definirPreco(uint256 novoPreco) external onlyOwner {
        emit PrecoAtualizado(precoPorCota, novoPreco);
        precoPorCota = novoPreco;
    }

    /// @notice Bloquea cotas de una cuenta (solo el dueno).
    function bloquear(address conta, uint256 cantidad) external onlyOwner {
        require(balanceOf(conta) - bloqueado[conta] >= cantidad, "Saldo livre insuficiente");
        bloqueado[conta] += cantidad;
        emit Bloqueio(conta, cantidad);
    }

    /// @notice Desbloquea cotas de una cuenta (solo el dueno).
    function desbloquear(address conta, uint256 cantidad) external onlyOwner {
        require(bloqueado[conta] >= cantidad, "Bloqueado insuficiente");
        bloqueado[conta] -= cantidad;
        emit Desbloqueio(conta, cantidad);
    }

    /// @notice Rescata (quema) las cotas propias del que llama (solo saldo no bloqueado).
    function resgatar(uint256 cantidad) external {
        require(balanceOf(msg.sender) - bloqueado[msg.sender] >= cantidad, "Saldo livre insuficiente");
        _burn(msg.sender, cantidad);
        emit Resgate(msg.sender, cantidad);
    }

    /// @notice Impide transferir cotas bloqueadas (no aplica a emitir ni rescatar).
    function _update(address de, address para, uint256 cantidad) internal override {
        if (de != address(0) && para != address(0)) {
            require(balanceOf(de) - bloqueado[de] >= cantidad, "Cotas bloqueadas");
        }
        super._update(de, para, cantidad);
    }
}
