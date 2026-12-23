/**
 * Estado da aplicação: coleção de chamados, persistência, validação,
 * filtros, ordenação da fila e estatísticas do dashboard.
 * O armazenamento é injetado (localStorage no navegador, um dublê nos
 * testes), então este módulo não depende de APIs do navegador.
 */
import { chamadosDeExemplo } from "./dados.js";
import {
  CATEGORIAS,
  ROTULOS_PRIORIDADE,
  ROTULOS_STATUS,
  prazoDoChamado,
  situacaoSla
} from "./utils.js";

export const CHAVE_ARMAZENAMENTO = "helpdeskTicketsV1";

export const LIMITES = Object.freeze({ titulo: 90, solicitante: 70, descricao: 600 });

/** Retorna a lista de erros de validação; vazia significa entrada válida. */
export function validarNovoChamado(dados) {
  const erros = [];
  const titulo = String(dados?.titulo ?? "").trim();
  const solicitante = String(dados?.solicitante ?? "").trim();
  const descricao = String(dados?.descricao ?? "").trim();

  if (!titulo) erros.push("Informe o título do chamado.");
  else if (titulo.length > LIMITES.titulo) erros.push(`O título deve ter no máximo ${LIMITES.titulo} caracteres.`);

  if (!solicitante) erros.push("Informe quem está solicitando.");
  else if (solicitante.length > LIMITES.solicitante) erros.push(`O solicitante deve ter no máximo ${LIMITES.solicitante} caracteres.`);

  if (!descricao) erros.push("Descreva o problema.");
  else if (descricao.length > LIMITES.descricao) erros.push(`A descrição deve ter no máximo ${LIMITES.descricao} caracteres.`);

  if (!CATEGORIAS.includes(dados?.categoria)) erros.push("Selecione uma categoria válida.");
  if (!Object.hasOwn(ROTULOS_PRIORIDADE, dados?.prioridade ?? "")) erros.push("Selecione uma prioridade válida.");

  return erros;
}

export function criarEstado(armazenamento, agora = () => Date.now()) {
  let chamados = carregar();

  function carregar() {
    try {
      const bruto = armazenamento.getItem(CHAVE_ARMAZENAMENTO);
      if (bruto === null) {
        const exemplos = chamadosDeExemplo(agora());
        armazenamento.setItem(CHAVE_ARMAZENAMENTO, JSON.stringify(exemplos));
        return exemplos;
      }
      const salvo = JSON.parse(bruto);
      // Uma lista vazia salva é legítima (usuário excluiu tudo); só
      // conteúdo corrompido ou de outro formato volta para os exemplos.
      return Array.isArray(salvo) ? salvo : chamadosDeExemplo(agora());
    } catch {
      return chamadosDeExemplo(agora());
    }
  }

  function persistir() {
    armazenamento.setItem(CHAVE_ARMAZENAMENTO, JSON.stringify(chamados));
  }

  function proximoId() {
    const numeros = chamados
      .map((chamado) => Number.parseInt(String(chamado.id).replace(/\D/g, ""), 10))
      .filter(Number.isFinite);
    return `CH-${(numeros.length ? Math.max(...numeros) : 1000) + 1}`;
  }

  return {
    listar() {
      return [...chamados];
    },

    /** Cria um chamado aberto. Lança Error com a primeira mensagem de validação. */
    abrir(dados) {
      const erros = validarNovoChamado(dados);
      if (erros.length) throw new Error(erros[0]);
      const chamado = {
        id: proximoId(),
        titulo: dados.titulo.trim(),
        solicitante: dados.solicitante.trim(),
        categoria: dados.categoria,
        prioridade: dados.prioridade,
        descricao: dados.descricao.trim(),
        status: "aberto",
        criadoEm: new Date(agora()).toISOString(),
        resolvidoEm: null,
        exemplo: false
      };
      chamados = [chamado, ...chamados];
      persistir();
      return chamado;
    },

    alterarStatus(id, novoStatus) {
      if (!Object.hasOwn(ROTULOS_STATUS, novoStatus)) throw new Error("Status inválido.");
      const chamado = chamados.find((item) => item.id === id);
      if (!chamado) return null;
      chamado.status = novoStatus;
      // Reabrir limpa a resolução para o tempo médio não contar um
      // chamado que voltou para a fila.
      chamado.resolvidoEm = novoStatus === "resolvido" ? new Date(agora()).toISOString() : null;
      persistir();
      return chamado;
    },

    excluir(id) {
      const antes = chamados.length;
      chamados = chamados.filter((chamado) => chamado.id !== id);
      if (chamados.length !== antes) persistir();
      return chamados.length !== antes;
    },

    restaurarExemplos() {
      chamados = chamadosDeExemplo(agora());
      persistir();
      return this.listar();
    },

    /**
     * Busca textual + filtros combinados. A fila é ordenada por urgência:
     * não resolvidos primeiro, pelo prazo de SLA mais próximo; resolvidos
     * por último, do mais recente para o mais antigo.
     */
    filtrar({ busca = "", status = "", prioridade = "", categoria = "" } = {}) {
      const termo = busca.trim().toLowerCase();
      return chamados
        .filter((chamado) => {
          const texto = [chamado.id, chamado.titulo, chamado.solicitante, chamado.descricao, chamado.categoria]
            .join(" ")
            .toLowerCase();
          return (!termo || texto.includes(termo)) &&
            (!status || chamado.status === status) &&
            (!prioridade || chamado.prioridade === prioridade) &&
            (!categoria || chamado.categoria === categoria);
        })
        .sort((a, b) => {
          const aResolvido = a.status === "resolvido";
          const bResolvido = b.status === "resolvido";
          if (aResolvido !== bResolvido) return aResolvido ? 1 : -1;
          if (aResolvido) return new Date(b.resolvidoEm) - new Date(a.resolvidoEm);
          return prazoDoChamado(a) - prazoDoChamado(b);
        });
    },

    estatisticas() {
      const porStatus = { aberto: 0, "em-atendimento": 0, resolvido: 0 };
      const porPrioridade = { critica: 0, alta: 0, media: 0, baixa: 0 };
      let vencidos = 0;
      let somaResolucaoMs = 0;
      let resolvidosComTempo = 0;

      for (const chamado of chamados) {
        if (Object.hasOwn(porStatus, chamado.status)) porStatus[chamado.status] += 1;
        if (Object.hasOwn(porPrioridade, chamado.prioridade)) porPrioridade[chamado.prioridade] += 1;
        if (situacaoSla(chamado, agora()) === "vencido") vencidos += 1;
        if (chamado.status === "resolvido" && chamado.resolvidoEm) {
          somaResolucaoMs += new Date(chamado.resolvidoEm) - new Date(chamado.criadoEm);
          resolvidosComTempo += 1;
        }
      }

      return {
        total: chamados.length,
        porStatus,
        porPrioridade,
        vencidos,
        tempoMedioResolucaoMs: resolvidosComTempo ? somaResolucaoMs / resolvidosComTempo : null
      };
    }
  };
}
