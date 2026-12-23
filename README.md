# Helpdesk Tickets — Controle de Chamados de Suporte

Sistema de helpdesk funcional construído com **HTML, CSS e JavaScript puro** (sem frameworks e sem dependências): abertura de chamados, fila ordenada por urgência, controle de status, **SLA por prioridade com alertas visuais**, busca, filtros e dashboard de indicadores. Os dados persistem no navegador via `localStorage`.

> **Projeto pessoal de portfólio**, desenvolvido por Diogo Coelho para demonstrar front-end, organização de código e testes automatizados. Não é um sistema de cliente real: os chamados exibidos inicialmente são **dados de exemplo fictícios**, rotulados na interface como "Exemplo fictício".

## Funcionalidades

- **Abrir chamado** com título, solicitante, categoria, prioridade e descrição, com validação de entrada (campos obrigatórios, limites de tamanho e valores permitidos).
- **Fila de chamados** ordenada por urgência: não resolvidos primeiro, pelo prazo de SLA mais próximo; resolvidos por último, do mais recente para o mais antigo.
- **Status** aberto, em atendimento e resolvido, alterável direto no cartão do chamado. Resolver registra a data/hora; reabrir limpa esse registro.
- **SLA por prioridade** com alerta visual: cartão amarelo quando o prazo está vencendo, vermelho quando vencido, e indicação de resolução dentro ou fora do prazo.
- **Busca textual** (código, título, solicitante, descrição e categoria) e **filtros combináveis** por status, prioridade e categoria, com botão para limpar.
- **Dashboard** com contadores por status, chamados com SLA vencido, contagem por prioridade e **tempo médio de resolução**.
- **Persistência** em `localStorage`: os chamados sobrevivem ao recarregar a página.
- **Restaurar exemplos** para voltar à fila fictícia de demonstração a qualquer momento.
- **Estados vazios** próprios para fila sem chamados e para filtro sem resultado.
- **Acessibilidade**: labels associados a todos os campos, foco visível, mensagens de feedback e contagem de resultados anunciadas (`aria-live`), contraste pensado para leitura e layout responsivo (celular, tablet e desktop).

## SLA por prioridade

| Prioridade | Prazo de resolução |
|---|---|
| Crítica | 4 horas |
| Alta | 8 horas |
| Média | 24 horas |
| Baixa | 72 horas |

Um chamado entra em alerta de **vencimento** quando resta no máximo 25% do prazo (ou 1 hora, o que for maior) e em alerta de **vencido** ao passar do prazo sem resolução. Os alertas são reavaliados a cada minuto sem recarregar a página.

## Tecnologias

- HTML5 semântico
- CSS3 com variáveis (design tokens) e componentes reutilizáveis — sem framework de CSS
- JavaScript (ES Modules, `type="module"`) — sem framework e sem etapa de build
- `localStorage` para persistência
- Testes com o runner nativo do Node.js (`node:test`), sem dependências

## Como usar

Como o JavaScript usa ES Modules, sirva a pasta por HTTP (abrir o `index.html` direto do disco bloqueia os módulos no navegador):

```bash
# opção 1 — Python
python3 -m http.server 8000

# opção 2 — Node
npx serve .
```

Depois acesse `http://localhost:8000`. Em hospedagem estática (GitHub Pages, Netlify etc.) funciona direto, sem configuração.

Para rodar os testes e a checagem de sintaxe (requer Node.js):

```bash
npm test        # 18 testes automatizados
npm run check   # node --check em todos os módulos
```

## Estrutura

```
helpdesk-tickets/
├── index.html          # estrutura da página (dashboard, formulário, fila)
├── style.css           # variáveis, componentes e responsividade
├── js/
│   ├── app.js          # ponto de entrada: eventos e ligação com a página
│   ├── estado.js       # chamados, persistência, validação, filtros, estatísticas
│   ├── render.js       # transformação do estado em DOM (dashboard e fila)
│   ├── dados.js        # chamados de exemplo fictícios
│   └── utils.js        # regras puras: SLA, prioridades, formatação, escape
├── testes/
│   └── helpdesk.test.js
└── package.json        # apenas scripts de teste/checagem (sem dependências)
```

## Decisões técnicas

- **Módulos por responsabilidade.** Regra de negócio (`utils.js`, `estado.js`) não conhece o DOM; renderização (`render.js`) não guarda estado; `app.js` só escuta eventos e conecta as partes. Isso mantém cada arquivo pequeno, legível e testável isoladamente.
- **Armazenamento injetado.** `criarEstado(armazenamento)` recebe o `localStorage` no navegador e um dublê em memória nos testes — o mesmo código roda nos dois ambientes sem adaptação.
- **Exemplos com datas relativas.** Os chamados fictícios são gerados em relação ao momento da carga, então a demonstração sempre mostra um caso vencido, casos vencendo e resoluções dentro e fora do SLA, em vez de envelhecer até tudo ficar vencido.
- **Fila por urgência, não por criação.** A ordenação usa o prazo de SLA, que é o que importa para quem atende: o chamado mais perto de estourar aparece primeiro.
- **Janela de alerta proporcional.** "Vencendo" começa em 25% do prazo restante, então uma crítica (4h) alerta na última hora e uma baixa (72h) alerta com 18h de antecedência — proporcional à urgência de cada uma.
- **Re-renderização sem roubar foco.** Os alertas de SLA atualizam a cada minuto, mas a atualização é adiada enquanto a pessoa está digitando ou usando um seletor.
- **Texto do usuário sempre escapado.** Todo conteúdo digitado passa por `escaparHtml` antes de entrar no HTML gerado, evitando quebra de layout e injeção de marcação.
- **Dados corrompidos não quebram a tela.** Se o conteúdo salvo estiver inválido, o sistema volta aos exemplos; já uma lista vazia salva é respeitada (quem excluiu tudo continua com a fila vazia).
- **Sem build e sem dependências.** O projeto abre em qualquer hospedagem estática e os testes usam só o Node — menos peças móveis, manutenção simples.

## Limitações e próximos passos

Por ser um projeto de portfólio front-end, os dados ficam apenas no navegador de quem usa: não há login, usuários simultâneos nem sincronização entre dispositivos. A evolução natural seria uma API com banco de dados, autenticação de técnicos/solicitantes, comentários no chamado, atribuição de responsável e notificações de SLA — a separação atual entre estado e renderização foi pensada para facilitar essa troca.
