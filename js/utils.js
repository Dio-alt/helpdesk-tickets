/**
 * Regras puras do domínio: prioridades, status, SLA e formatação.
 * Nada aqui toca o DOM ou o armazenamento — por isso é testável isolado.
 */

export const HORA_MS = 60 * 60 * 1000;

/** Prazo de resolução, em horas, por prioridade. */
export const SLA_HORAS = Object.freeze({
  critica: 4,
  alta: 8,
  media: 24,
  baixa: 72
});

export const ROTULOS_PRIORIDADE = Object.freeze({
  critica: "Crítica",
  alta: "Alta",
  media: "Média",
  baixa: "Baixa"
});

export const ROTULOS_STATUS = Object.freeze({
  aberto: "Aberto",
  "em-atendimento": "Em atendimento",
  resolvido: "Resolvido"
});

export const CATEGORIAS = Object.freeze([
  "Hardware",
  "Software",
  "Rede",
  "Acesso",
  "Impressora",
  "Outro"
]);

/** Escapa texto do usuário antes de ele entrar em qualquer HTML gerado. */
export function escaparHtml(valor) {
  return String(valor ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function prazoDoChamado(chamado) {
  return new Date(chamado.criadoEm).getTime() + SLA_HORAS[chamado.prioridade] * HORA_MS;
}

/**
 * Situação do SLA em um instante dado:
 * "vencido" | "vencendo" | "dentro-do-prazo" | "resolvido-no-prazo" | "resolvido-fora-do-prazo".
 * "Vencendo" = resta no máximo 25% do prazo (ou 1h, o que for maior).
 */
export function situacaoSla(chamado, agora = Date.now()) {
  if (chamado.status === "resolvido") {
    const duracao = new Date(chamado.resolvidoEm).getTime() - new Date(chamado.criadoEm).getTime();
    return duracao <= SLA_HORAS[chamado.prioridade] * HORA_MS
      ? "resolvido-no-prazo"
      : "resolvido-fora-do-prazo";
  }
  const restante = prazoDoChamado(chamado) - agora;
  if (restante <= 0) return "vencido";
  const janelaDeAlerta = Math.max(HORA_MS, SLA_HORAS[chamado.prioridade] * HORA_MS * 0.25);
  return restante <= janelaDeAlerta ? "vencendo" : "dentro-do-prazo";
}

export function formatarDuracao(ms) {
  const absoluto = Math.abs(ms);
  const minutos = Math.round(absoluto / 60000);
  if (minutos < 60) return `${minutos} min`;
  const horas = absoluto / HORA_MS;
  if (horas < 24) return `${(Math.round(horas * 10) / 10).toString().replace(".", ",")}h`;
  const dias = Math.floor(horas / 24);
  const resto = Math.round(horas % 24);
  return `${dias} ${dias === 1 ? "dia" : "dias"}${resto ? ` e ${resto}h` : ""}`;
}

export function formatarDataHora(iso) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(iso));
}
