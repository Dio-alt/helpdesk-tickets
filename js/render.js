/**
 * Renderização: transforma estado em DOM.
 * Recebe os elementos por parâmetro e não guarda estado próprio;
 * quem escuta eventos é o app.js (delegação na lista de chamados).
 */
import {
  ROTULOS_PRIORIDADE,
  ROTULOS_STATUS,
  SLA_HORAS,
  escaparHtml,
  formatarDataHora,
  formatarDuracao,
  prazoDoChamado,
  situacaoSla
} from "./utils.js";

function linhaSla(chamado, agora) {
  const situacao = situacaoSla(chamado, agora);
  const sla = SLA_HORAS[chamado.prioridade];
  const prazo = formatarDataHora(new Date(prazoDoChamado(chamado)).toISOString());

  if (chamado.status === "resolvido") {
    const duracao = new Date(chamado.resolvidoEm) - new Date(chamado.criadoEm);
    return situacao === "resolvido-no-prazo"
      ? { classe: "ok", texto: `Resolvido em ${formatarDuracao(duracao)} — dentro do SLA de ${sla}h.` }
      : { classe: "overdue", texto: `Resolvido em ${formatarDuracao(duracao)} — fora do SLA de ${sla}h.` };
  }

  const restante = prazoDoChamado(chamado) - agora;
  if (situacao === "vencido") {
    return { classe: "overdue", texto: `SLA vencido há ${formatarDuracao(restante)} (prazo era ${prazo}).` };
  }
  if (situacao === "vencendo") {
    return { classe: "warning", texto: `SLA vencendo: restam ${formatarDuracao(restante)} (prazo ${prazo}).` };
  }
  return { classe: "", texto: `SLA de ${sla}h — restam ${formatarDuracao(restante)} (prazo ${prazo}).` };
}

export function cartaoChamado(chamado, agora = Date.now()) {
  const situacao = situacaoSla(chamado, agora);
  const sla = linhaSla(chamado, agora);
  const classes = [
    "ticket",
    situacao === "vencido" ? "sla-overdue" : "",
    situacao === "vencendo" ? "sla-warning" : "",
    chamado.status === "resolvido" ? "is-resolved" : ""
  ].filter(Boolean).join(" ");

  const opcoesStatus = Object.entries(ROTULOS_STATUS)
    .map(([valor, rotulo]) =>
      `<option value="${valor}"${chamado.status === valor ? " selected" : ""}>${rotulo}</option>`)
    .join("");

  return `<article class="${classes}">
    <div class="ticket-head">
      <div>
        <span class="ticket-code">${escaparHtml(chamado.id)}</span>
        <h3>${escaparHtml(chamado.titulo)}</h3>
      </div>
      <div class="badges">
        <span class="badge badge-status-${chamado.status}">${ROTULOS_STATUS[chamado.status]}</span>
        <span class="badge badge-priority-${chamado.prioridade}">${ROTULOS_PRIORIDADE[chamado.prioridade]}</span>
        <span class="badge badge-category">${escaparHtml(chamado.categoria)}</span>
        ${chamado.exemplo ? '<span class="badge badge-example">Exemplo fictício</span>' : ""}
      </div>
    </div>
    <p class="ticket-meta">
      <span>Solicitante: <strong>${escaparHtml(chamado.solicitante)}</strong></span>
      <span>Aberto em: <strong>${formatarDataHora(chamado.criadoEm)}</strong></span>
      ${chamado.resolvidoEm ? `<span>Resolvido em: <strong>${formatarDataHora(chamado.resolvidoEm)}</strong></span>` : ""}
    </p>
    <p class="ticket-desc">${escaparHtml(chamado.descricao)}</p>
    <p class="sla-line ${sla.classe}">${escaparHtml(sla.texto)}</p>
    <div class="ticket-actions">
      <div class="field">
        <label for="status-${escaparHtml(chamado.id)}">Alterar status</label>
        <select id="status-${escaparHtml(chamado.id)}" data-status-for="${escaparHtml(chamado.id)}">${opcoesStatus}</select>
      </div>
      <button type="button" class="btn btn-delete" data-delete="${escaparHtml(chamado.id)}">Excluir chamado</button>
    </div>
  </article>`;
}

export function renderizarDashboard(elementos, estatisticas) {
  elementos.total.textContent = estatisticas.total;
  elementos.abertos.textContent = estatisticas.porStatus.aberto;
  elementos.emAtendimento.textContent = estatisticas.porStatus["em-atendimento"];
  elementos.resolvidos.textContent = estatisticas.porStatus.resolvido;
  elementos.vencidos.textContent = estatisticas.vencidos;
  elementos.tempoMedio.textContent = estatisticas.tempoMedioResolucaoMs === null
    ? "—"
    : formatarDuracao(estatisticas.tempoMedioResolucaoMs);

  elementos.porPrioridade.innerHTML = Object.entries(ROTULOS_PRIORIDADE)
    .map(([prioridade, rotulo]) =>
      `<li><span class="badge badge-priority-${prioridade}">${rotulo} · SLA ${SLA_HORAS[prioridade]}h</span>` +
      `<strong>${estatisticas.porPrioridade[prioridade]}</strong></li>`)
    .join("");
}

/**
 * `totalGeral` distingue os dois estados vazios: fila sem nenhum chamado
 * (orienta a abrir/restaurar) e filtro sem resultado (orienta a ajustar).
 */
export function renderizarFila(elementos, visiveis, totalGeral, agora = Date.now()) {
  elementos.lista.innerHTML = visiveis.map((chamado) => cartaoChamado(chamado, agora)).join("");
  elementos.contagem.textContent = visiveis.length === 1
    ? "1 chamado exibido"
    : `${visiveis.length} chamados exibidos`;

  elementos.vazio.hidden = visiveis.length > 0;
  if (visiveis.length === 0) {
    if (totalGeral === 0) {
      elementos.vazioTitulo.textContent = "A fila está vazia";
      elementos.vazioDescricao.textContent = "Abra o primeiro chamado no formulário ou restaure os dados de exemplo.";
    } else {
      elementos.vazioTitulo.textContent = "Nenhum chamado encontrado";
      elementos.vazioDescricao.textContent = "Ajuste a busca ou limpe os filtros para ver os demais chamados.";
    }
  }
}
