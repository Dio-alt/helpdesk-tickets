import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { chamadosDeExemplo } from "../js/dados.js";
import { CHAVE_ARMAZENAMENTO, criarEstado, validarNovoChamado } from "../js/estado.js";
import { cartaoChamado, renderizarDashboard, renderizarFila } from "../js/render.js";
import { HORA_MS, escaparHtml, formatarDuracao, prazoDoChamado, situacaoSla } from "../js/utils.js";

const AGORA = new Date("2026-12-21T12:00:00-03:00").getTime();
const relogio = () => AGORA;

function armazenamentoFalso(inicial = {}) {
  const dados = new Map(Object.entries(inicial));
  return {
    getItem: (chave) => (dados.has(chave) ? dados.get(chave) : null),
    setItem: (chave, valor) => dados.set(chave, String(valor)),
    _dados: dados
  };
}

const valido = {
  titulo: "Teclado falhando",
  solicitante: "Maria — Financeiro",
  categoria: "Hardware",
  prioridade: "media",
  descricao: "Teclas 3 e 7 não respondem."
};

/* ---------- dados de exemplo ---------- */

test("exemplos são fictícios rotulados e cobrem status e SLA variados", () => {
  const exemplos = chamadosDeExemplo(AGORA);
  assert.equal(exemplos.length, 8);
  assert.ok(exemplos.every((c) => c.exemplo === true));
  assert.deepEqual(
    [...new Set(exemplos.map((c) => c.status))].sort(),
    ["aberto", "em-atendimento", "resolvido"]
  );
  const situacoes = new Set(exemplos.map((c) => situacaoSla(c, AGORA)));
  assert.ok(situacoes.has("vencido"));
  assert.ok(situacoes.has("vencendo"));
  assert.ok(situacoes.has("resolvido-no-prazo"));
  assert.ok(situacoes.has("resolvido-fora-do-prazo"));
});

/* ---------- SLA e utilidades ---------- */

test("prazo de SLA por prioridade: crítica 4h, alta 8h, média 24h, baixa 72h", () => {
  const base = { criadoEm: new Date(AGORA).toISOString(), status: "aberto" };
  assert.equal(prazoDoChamado({ ...base, prioridade: "critica" }) - AGORA, 4 * HORA_MS);
  assert.equal(prazoDoChamado({ ...base, prioridade: "alta" }) - AGORA, 8 * HORA_MS);
  assert.equal(prazoDoChamado({ ...base, prioridade: "media" }) - AGORA, 24 * HORA_MS);
  assert.equal(prazoDoChamado({ ...base, prioridade: "baixa" }) - AGORA, 72 * HORA_MS);
});

test("situação do SLA: dentro do prazo, vencendo, vencido e resolvido", () => {
  const criado = (horasAtras, extra = {}) => ({
    prioridade: "alta", status: "aberto",
    criadoEm: new Date(AGORA - horasAtras * HORA_MS).toISOString(),
    resolvidoEm: null, ...extra
  });
  assert.equal(situacaoSla(criado(1), AGORA), "dentro-do-prazo");
  assert.equal(situacaoSla(criado(7), AGORA), "vencendo"); // resta 1h de 8h
  assert.equal(situacaoSla(criado(9), AGORA), "vencido");
  assert.equal(situacaoSla(criado(10, { status: "resolvido", resolvidoEm: new Date(AGORA - 5 * HORA_MS).toISOString() }), AGORA), "resolvido-no-prazo");
  assert.equal(situacaoSla(criado(10, { status: "resolvido", resolvidoEm: new Date(AGORA - 1 * HORA_MS).toISOString() }), AGORA), "resolvido-fora-do-prazo");
});

test("escaparHtml neutraliza marcação e formatarDuracao usa pt-BR", () => {
  assert.equal(escaparHtml('<script>alert("x")</script>'), "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
  assert.equal(formatarDuracao(30 * 60000), "30 min");
  assert.equal(formatarDuracao(2.5 * HORA_MS), "2,5h");
  assert.equal(formatarDuracao(50 * HORA_MS), "2 dias e 2h");
});

/* ---------- validação ---------- */

test("validação rejeita campos vazios, longos demais e valores fora da lista", () => {
  assert.deepEqual(validarNovoChamado(valido), []);
  assert.ok(validarNovoChamado({ ...valido, titulo: "   " }).length > 0);
  assert.ok(validarNovoChamado({ ...valido, solicitante: "" }).length > 0);
  assert.ok(validarNovoChamado({ ...valido, descricao: "x".repeat(601) }).length > 0);
  assert.ok(validarNovoChamado({ ...valido, categoria: "Inexistente" }).length > 0);
  assert.ok(validarNovoChamado({ ...valido, prioridade: "urgentissima" }).length > 0);
  assert.ok(validarNovoChamado(null).length > 0);
});

/* ---------- estado e persistência ---------- */

test("primeira carga semeia exemplos e persiste; recarga lê do armazenamento", () => {
  const armazenamento = armazenamentoFalso();
  const estado = criarEstado(armazenamento, relogio);
  assert.equal(estado.listar().length, 8);
  assert.ok(armazenamento._dados.has(CHAVE_ARMAZENAMENTO));

  estado.abrir(valido);
  const recarregado = criarEstado(armazenamento, relogio);
  assert.equal(recarregado.listar().length, 9);
});

test("lista vazia salva é respeitada e conteúdo corrompido volta aos exemplos", () => {
  const vazio = criarEstado(armazenamentoFalso({ [CHAVE_ARMAZENAMENTO]: "[]" }), relogio);
  assert.equal(vazio.listar().length, 0);

  const corrompido = criarEstado(armazenamentoFalso({ [CHAVE_ARMAZENAMENTO]: "{quebrado" }), relogio);
  assert.equal(corrompido.listar().length, 8);
});

test("abrir chamado: status aberto, código sequencial, espaços aparados", () => {
  const estado = criarEstado(armazenamentoFalso(), relogio);
  const chamado = estado.abrir({ ...valido, titulo: "  Teclado falhando  " });
  assert.equal(chamado.id, "CH-1009");
  assert.equal(chamado.status, "aberto");
  assert.equal(chamado.titulo, "Teclado falhando");
  assert.equal(chamado.exemplo, false);
  assert.equal(chamado.resolvidoEm, null);
  assert.throws(() => estado.abrir({ ...valido, titulo: "" }), /título/);
});

test("alterar status resolve com data, reabrir limpa e status inválido é rejeitado", () => {
  const estado = criarEstado(armazenamentoFalso(), relogio);
  const resolvido = estado.alterarStatus("CH-1001", "resolvido");
  assert.equal(resolvido.resolvidoEm, new Date(AGORA).toISOString());

  const reaberto = estado.alterarStatus("CH-1001", "em-atendimento");
  assert.equal(reaberto.status, "em-atendimento");
  assert.equal(reaberto.resolvidoEm, null);

  assert.equal(estado.alterarStatus("CH-9999", "aberto"), null);
  assert.throws(() => estado.alterarStatus("CH-1001", "fechado"), /Status inválido/);
});

test("excluir remove e restaurar exemplos substitui a fila", () => {
  const estado = criarEstado(armazenamentoFalso(), relogio);
  assert.equal(estado.excluir("CH-1001"), true);
  assert.equal(estado.excluir("CH-1001"), false);
  assert.equal(estado.listar().length, 7);

  estado.abrir(valido);
  const restaurados = estado.restaurarExemplos();
  assert.equal(restaurados.length, 8);
  assert.ok(restaurados.every((c) => c.exemplo));
});

/* ---------- busca, filtros e ordenação ---------- */

test("busca textual e filtros por status, prioridade e categoria combinam", () => {
  const estado = criarEstado(armazenamentoFalso(), relogio);
  assert.deepEqual(estado.filtrar({ busca: "impressora" }).map((c) => c.id), ["CH-1005"]);
  assert.deepEqual(estado.filtrar({ busca: "CH-1003" }).map((c) => c.id), ["CH-1003"]);
  assert.ok(estado.filtrar({ status: "resolvido" }).every((c) => c.status === "resolvido"));
  assert.ok(estado.filtrar({ prioridade: "critica" }).every((c) => c.prioridade === "critica"));
  assert.ok(estado.filtrar({ categoria: "Rede" }).every((c) => c.categoria === "Rede"));
  assert.deepEqual(
    estado.filtrar({ status: "aberto", categoria: "Rede" }).map((c) => c.id),
    ["CH-1001", "CH-1008"]
  );
  assert.equal(estado.filtrar({ busca: "nada-com-esse-termo" }).length, 0);
});

test("fila ordena por urgência: vencido primeiro, resolvidos por último", () => {
  const estado = criarEstado(armazenamentoFalso(), relogio);
  const ids = estado.filtrar().map((c) => c.id);
  assert.equal(ids[0], "CH-1001"); // crítico já vencido
  assert.deepEqual(ids.slice(-2), ["CH-1006", "CH-1007"]); // resolvidos, recente antes
});

/* ---------- dashboard ---------- */

test("estatísticas: contadores por status/prioridade, vencidos e tempo médio", () => {
  const estado = criarEstado(armazenamentoFalso(), relogio);
  const stats = estado.estatisticas();
  assert.equal(stats.total, 8);
  assert.deepEqual(stats.porStatus, { aberto: 4, "em-atendimento": 2, resolvido: 2 });
  assert.deepEqual(stats.porPrioridade, { critica: 1, alta: 2, media: 3, baixa: 2 });
  assert.equal(stats.vencidos, 1);
  // Resoluções de exemplo: 3h e 30h → média de 16,5h.
  assert.equal(stats.tempoMedioResolucaoMs, 16.5 * HORA_MS);
});

test("tempo médio é nulo sem nenhum resolvido", () => {
  const estado = criarEstado(armazenamentoFalso({ [CHAVE_ARMAZENAMENTO]: "[]" }), relogio);
  assert.equal(estado.estatisticas().tempoMedioResolucaoMs, null);
});

/* ---------- renderização ---------- */

function elementoFalso() {
  return { textContent: "", innerHTML: "", hidden: false };
}

test("dashboard renderiza contadores, prioridades e tempo médio", () => {
  const elementos = {
    total: elementoFalso(), abertos: elementoFalso(), emAtendimento: elementoFalso(),
    resolvidos: elementoFalso(), vencidos: elementoFalso(), tempoMedio: elementoFalso(),
    porPrioridade: elementoFalso()
  };
  const estado = criarEstado(armazenamentoFalso(), relogio);
  renderizarDashboard(elementos, estado.estatisticas());
  assert.equal(elementos.total.textContent, 8);
  assert.equal(elementos.vencidos.textContent, 1);
  assert.equal(elementos.tempoMedio.textContent, "16,5h");
  assert.match(elementos.porPrioridade.innerHTML, /Crítica · SLA 4h/);
  assert.match(elementos.porPrioridade.innerHTML, /Baixa · SLA 72h/);
});

test("cartão mostra selos, alerta de vencido, exemplo fictício e escapa o texto", () => {
  const [vencido] = chamadosDeExemplo(AGORA);
  const html = cartaoChamado(vencido, AGORA);
  assert.match(html, /sla-overdue/);
  assert.match(html, /SLA vencido há 1h/);
  assert.match(html, /Exemplo fictício/);
  assert.match(html, /data-status-for="CH-1001"/);
  assert.match(html, /<option value="aberto" selected>Aberto<\/option>/);

  const malicioso = { ...vencido, titulo: "<img src=x onerror=alert(1)>" };
  assert.doesNotMatch(cartaoChamado(malicioso, AGORA), /<img/);
});

test("estados vazios distinguem fila vazia de filtro sem resultado", () => {
  const elementos = {
    lista: elementoFalso(), contagem: elementoFalso(), vazio: elementoFalso(),
    vazioTitulo: elementoFalso(), vazioDescricao: elementoFalso()
  };

  renderizarFila(elementos, [], 0, AGORA);
  assert.equal(elementos.vazio.hidden, false);
  assert.equal(elementos.vazioTitulo.textContent, "A fila está vazia");
  assert.equal(elementos.contagem.textContent, "0 chamados exibidos");

  renderizarFila(elementos, [], 8, AGORA);
  assert.equal(elementos.vazioTitulo.textContent, "Nenhum chamado encontrado");

  renderizarFila(elementos, chamadosDeExemplo(AGORA).slice(0, 1), 8, AGORA);
  assert.equal(elementos.vazio.hidden, true);
  assert.equal(elementos.contagem.textContent, "1 chamado exibido");
});

/* ---------- integração com o HTML ---------- */

test("todo ID referenciado no app.js existe no index.html", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const idsReferenciados = [...app.matchAll(/porId\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.ok(idsReferenciados.length >= 15);
  for (const id of idsReferenciados) {
    assert.ok(html.includes(`id="${id}"`), `ID ausente no HTML: ${id}`);
  }
  assert.match(html, /<script type="module" src="js\/app\.js"><\/script>/);
});
