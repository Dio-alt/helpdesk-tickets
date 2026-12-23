/**
 * Ponto de entrada: liga os elementos da página ao estado e à renderização.
 * Toda a regra de negócio fica em estado.js/utils.js; aqui só há eventos.
 */
import { criarEstado } from "./estado.js";
import { renderizarDashboard, renderizarFila } from "./render.js";
import { SLA_HORAS } from "./utils.js";

const porId = (id) => document.getElementById(id);

const elementos = {
  formulario: porId("ticket-form"),
  titulo: porId("title"),
  solicitante: porId("requester"),
  categoria: porId("category"),
  prioridade: porId("priority"),
  descricao: porId("description"),
  feedback: porId("form-feedback"),
  busca: porId("search-input"),
  filtroStatus: porId("filter-status"),
  filtroPrioridade: porId("filter-priority"),
  filtroCategoria: porId("filter-category"),
  limparFiltros: porId("clear-filters"),
  restaurar: porId("restore-btn"),
  dashboard: {
    total: porId("stat-total"),
    abertos: porId("stat-aberto"),
    emAtendimento: porId("stat-em-atendimento"),
    resolvidos: porId("stat-resolvido"),
    vencidos: porId("stat-vencidos"),
    tempoMedio: porId("avg-resolution"),
    porPrioridade: porId("priority-counts")
  },
  fila: {
    lista: porId("tickets-list"),
    contagem: porId("results-count"),
    vazio: porId("empty-state"),
    vazioTitulo: porId("empty-title"),
    vazioDescricao: porId("empty-description")
  }
};

const estado = criarEstado(window.localStorage);

function atualizar() {
  renderizarDashboard(elementos.dashboard, estado.estatisticas());
  const visiveis = estado.filtrar({
    busca: elementos.busca.value,
    status: elementos.filtroStatus.value,
    prioridade: elementos.filtroPrioridade.value,
    categoria: elementos.filtroCategoria.value
  });
  renderizarFila(elementos.fila, visiveis, estado.listar().length);
}

function mostrarFeedback(mensagem, tipo) {
  elementos.feedback.textContent = mensagem;
  elementos.feedback.className = `feedback ${tipo}`;
}

elementos.formulario.addEventListener("submit", (evento) => {
  evento.preventDefault();
  try {
    const chamado = estado.abrir({
      titulo: elementos.titulo.value,
      solicitante: elementos.solicitante.value,
      categoria: elementos.categoria.value,
      prioridade: elementos.prioridade.value,
      descricao: elementos.descricao.value
    });
    elementos.formulario.reset();
    elementos.prioridade.value = "media";
    mostrarFeedback(`Chamado ${chamado.id} aberto com SLA de ${SLA_HORAS[chamado.prioridade]}h.`, "success");
    elementos.titulo.focus();
    atualizar();
  } catch (erro) {
    mostrarFeedback(erro.message, "error");
  }
});

/* Delegação: um único ouvinte atende todos os cartões, inclusive os
   criados depois da carga da página. */
elementos.fila.lista.addEventListener("change", (evento) => {
  const seletor = evento.target.closest("[data-status-for]");
  if (!seletor) return;
  estado.alterarStatus(seletor.dataset.statusFor, seletor.value);
  atualizar();
});

elementos.fila.lista.addEventListener("click", (evento) => {
  const botao = evento.target.closest("[data-delete]");
  if (!botao) return;
  const chamado = estado.listar().find((item) => item.id === botao.dataset.delete);
  if (!chamado) return;
  if (!window.confirm(`Excluir o chamado ${chamado.id} — ${chamado.titulo}?`)) return;
  estado.excluir(chamado.id);
  atualizar();
});

for (const campo of [elementos.busca, elementos.filtroStatus, elementos.filtroPrioridade, elementos.filtroCategoria]) {
  campo.addEventListener("input", atualizar);
}

elementos.limparFiltros.addEventListener("click", () => {
  elementos.busca.value = "";
  elementos.filtroStatus.value = "";
  elementos.filtroPrioridade.value = "";
  elementos.filtroCategoria.value = "";
  atualizar();
  elementos.busca.focus();
});

elementos.restaurar.addEventListener("click", () => {
  if (!window.confirm("Restaurar os chamados de exemplo? Os chamados atuais serão substituídos.")) return;
  estado.restaurarExemplos();
  mostrarFeedback("Dados de exemplo restaurados.", "success");
  atualizar();
});

atualizar();

/* Reavalia os alertas de SLA a cada minuto, mas nunca enquanto a pessoa
   está interagindo com um campo — re-renderizar roubaria o foco. */
setInterval(() => {
  const ativo = document.activeElement;
  if (ativo && ["INPUT", "SELECT", "TEXTAREA"].includes(ativo.tagName)) return;
  atualizar();
}, 60000);
