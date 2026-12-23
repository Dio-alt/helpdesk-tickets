/**
 * Dados de exemplo fictícios, apenas para demonstração do portfólio.
 * As datas são relativas ao momento da carga para que a fila sempre
 * mostre um caso vencido, casos vencendo e resolvidos dentro/fora do SLA.
 */
import { HORA_MS } from "./utils.js";

export function chamadosDeExemplo(agora = Date.now()) {
  const horasAtras = (horas) => new Date(agora - horas * HORA_MS).toISOString();

  return [
    {
      id: "CH-1001", exemplo: true, status: "aberto", prioridade: "critica", categoria: "Rede",
      titulo: "Servidor de arquivos fora do ar",
      solicitante: "Equipe Financeira (exemplo)",
      descricao: "Ninguém do setor consegue acessar as pastas compartilhadas desde o início da manhã. Impacto direto no fechamento do mês.",
      criadoEm: horasAtras(5), resolvidoEm: null
    },
    {
      id: "CH-1002", exemplo: true, status: "em-atendimento", prioridade: "alta", categoria: "Software",
      titulo: "Sistema de vendas travando no caixa 2",
      solicitante: "Loja Centro — Caixa (exemplo)",
      descricao: "O sistema congela ao finalizar a venda e precisa ser reiniciado. Já foram testados outro usuário e outra estação.",
      criadoEm: horasAtras(6.5), resolvidoEm: null
    },
    {
      id: "CH-1003", exemplo: true, status: "aberto", prioridade: "media", categoria: "Hardware",
      titulo: "Notebook não liga após queda de energia",
      solicitante: "Ana Paula — RH (exemplo)",
      descricao: "O notebook não acende nenhum LED mesmo conectado à tomada. Fonte testada em outra máquina e funcionou.",
      criadoEm: horasAtras(3), resolvidoEm: null
    },
    {
      id: "CH-1004", exemplo: true, status: "aberto", prioridade: "baixa", categoria: "Hardware",
      titulo: "Solicitação de mouse e teclado novos",
      solicitante: "Carlos Mendes — Estoque (exemplo)",
      descricao: "Teclado com teclas falhando e mouse com clique duplo involuntário. Sem urgência, trabalho segue com periféricos reserva.",
      criadoEm: horasAtras(20), resolvidoEm: null
    },
    {
      id: "CH-1005", exemplo: true, status: "em-atendimento", prioridade: "baixa", categoria: "Impressora",
      titulo: "Impressora do almoxarifado atolando papel",
      solicitante: "Almoxarifado (exemplo)",
      descricao: "Atolamentos frequentes na bandeja principal, mesmo com papel novo. Impressões de etiquetas estão atrasadas.",
      criadoEm: horasAtras(60), resolvidoEm: null
    },
    {
      id: "CH-1006", exemplo: true, status: "resolvido", prioridade: "alta", categoria: "Acesso",
      titulo: "Usuário novo sem acesso ao sistema interno",
      solicitante: "Gestão de Pessoas (exemplo)",
      descricao: "Colaborador admitido precisa de login, e-mail corporativo e acesso ao sistema interno no primeiro dia.",
      criadoEm: horasAtras(12), resolvidoEm: horasAtras(9)
    },
    {
      id: "CH-1007", exemplo: true, status: "resolvido", prioridade: "media", categoria: "Software",
      titulo: "Planilha compartilhada abrindo somente leitura",
      solicitante: "Planejamento (exemplo)",
      descricao: "A planilha de controle abre bloqueada para edição para toda a equipe, mesmo sem ninguém editando.",
      criadoEm: horasAtras(40), resolvidoEm: horasAtras(10)
    },
    {
      id: "CH-1008", exemplo: true, status: "aberto", prioridade: "media", categoria: "Rede",
      titulo: "Wi-Fi instável na sala de reuniões",
      solicitante: "Diretoria (exemplo)",
      descricao: "Quedas frequentes durante videoconferências na sala de reuniões do segundo andar.",
      criadoEm: horasAtras(10), resolvidoEm: null
    }
  ];
}
