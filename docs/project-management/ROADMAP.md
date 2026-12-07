# LotoAtlas — Roadmap

Última revisão: 2026-12-07 (somente `DATA-002`; os demais itens refletem a revisão de 2026-11-11 e atualizações pontuais). Estado de `main` no momento da revisão: `1444742` (ver `PROJECT_STATE.md`). Última release com tag: `v1.3.0`.

## Status

| Status | Significado |
|---|---|
| `IDEA` | Ideia registrada, sem análise. |
| `RESEARCH` | Em investigação; nenhuma implementação aprovada. |
| `APPROVED` | Escopo aprovado pelo product owner; implementação ainda não iniciada (ou não concluída). |
| `IN_PROGRESS` | Em desenvolvimento em branch. |
| `PR_OPEN` | PR aberto (rascunho ou pronto), ainda não mergeado. |
| `MERGED` | Mergeado em `main`, produção ainda não verificada. |
| `DEPLOYED` | Em produção; verificação ainda incompleta. |
| `DONE` | Implementado + mergeado + CI exigida verde + **verificado em produção** quando afeta produção. |
| `DEFERRED` | Adiado conscientemente. |

Nada é `DONE` só porque o código existe numa branch. Implementado em branch ≠ `MERGED`; `MERGED` ≠ `DEPLOYED`; `DEPLOYED` ≠ `DONE` sem verificação.

## Concluído / em produção

| ID | Item | Status |
|---|---|---|
| CORE-001 | Aplicação original Lotofácil + Mega-Sena (v1.0.0–v1.1.0): estratégias, métricas com status, carteiras locais, backup | DONE |
| CORE-002 | Simulação histórica com proteção no-look-ahead e validação do concurso-alvo (v1.1.1) | DONE |
| CORE-003 | Conferência de resultado de carteiras salvas (v1.1.1) | DONE |
| DATA-001 | Atualizador automático de datasets (CAIXA) com janelas de retry | DONE |
| REL-001 | v1.1.2 — confiabilidade (Worker, Error Boundary, alerta `data-update-failure`, LF) — tag `v1.1.2` | DONE |
| BRAND-000 | Integração da marca LotoAtlas (PR #5), incluída na release `v1.2.0` | DONE (em produção; release `v1.2.0`) |
| FIX-001 | Isolamento do estado de geração entre modalidades (PR #6) | DONE |
| BET-001 | Registro de aposta por jogo + conferência da carteira completa (PR #7, merge `978d63d`) | DONE — verificado em produção em 2026-09-21 (CI de `main` verde, bundle em produção = deploy do merge, smoke Playwright 48/48 contra produção) |
| MEGA-ROLL-001 | Mega-Sena Rolling 20 Balanceada v2.1 — "Organizar pelo histórico recente" (PR #15, merge `3e88e4d`) | DONE — verificado em produção em 2026-09-24 (CI de `main` verde no commit do merge; bundle em produção idêntico ao deploy do merge; UI em produção confirmada mostrando "Organizar pelo histórico recente" como primeiro card de estratégia da Mega-Sena e gerando normalmente para concurso histórico) |
| BET-002 | Registro de aposta padrão visível (opt-out, `DEC-023`, emenda `DEC-009`) + destaque visual do painel de salvar (PR #17, merge `9e3d660`) | DONE — verificado em produção em 2026-09-28 (PR mergeado em 2026-09-24T21:46:59Z após validação pessoal do product owner via preview; CI de `main` verde no commit do merge; comportamento opt-out e destaque visual (`bg-brand-action/10`) confirmados presentes no bundle atual de produção) |
| CART-001 | Meus jogos salvos: agrupado por dia (teto de 3 dias + "Carregar mais"), faixa de cor por modalidade, filtro por concurso, data real/estimada do sorteio, aviso de resultado pendente no dialog e painel "Detalhes" logo abaixo do cartão aberto (PR #20; a correção de posição foi incorporada ao mesmo item) | DONE — verificado em produção em 2026-09-26 (CI de `main` verde no commit do merge; bundle em produção = deploy do merge; UI confirmada: Detalhes abre logo abaixo do cartão clicado) |
| BRAND-001 | Centralização óptica do trevo no símbolo/logo (micro-ajuste de translação, `translate(200,165)` → `translate(200,155.5)`); quebra de linha defensiva (`break-all`) no identificador técnico de estratégia em "Detalhes técnicos do resultado" (PR #24, merge `edfabe0`) | DONE — verificado em produção em 2026-09-29 (validação pessoal do product owner via preview antes do merge, `DEC-022`; CI de `main` verde no commit do merge; bundle em produção confirmado contendo `translate(200,155.5)` e nenhum resquício de `translate(200,165)`) |
| BRAND-002 | Nova identidade visual (Brand Kit v1, símbolo em módulos; substitui o trevo): logotipo compacto e símbolo no menu/barra superior, favicon, ícones de app e imagem de compartilhamento. Kit em `docs/global/LotoAtlas_BrandKit_v1/`, oficial desde `DEC-027`. Só ativos de marca; tokens de cor da interface inalterados | DONE (PR #52 mergeado em `85f9f8a`, preview validado pelo product owner, CI verde em `main`; produção verificada em 2026-11-20: o bundle carrega o build `85f9f8afbf8f` e favicon, ícone 512 e imagem de compartilhamento têm hash idêntico aos arquivos do repositório) |
| RMS-201 | RMS v2.1: desempate multi-horizonte 20+50 nos pools da RMS (empates de frequência da janela de 20 na fronteira entre pools passam a ser desempatados pela frequência nos 50 concursos anteriores antes da seed; por determinismo/auditabilidade, **sem** ganho preditivo; `DEC-024`; estratégia `2.1.0` / `rms-v2.1.0`) (PR #31, merge `c52e4da`) | DONE — verificado em produção em 2026-10-17 (validação pessoal do product owner via preview antes do merge, `DEC-022`; CI de `main` verde no commit do merge; o deploy do Cloudflare Pages do próprio `c52e4da` falhou de forma transitória, mas foi superado pelos deploys seguintes dos commits de dados `7958cd7` e `be69808`; o bundle do worker de geração em produção contém `rms-v2.1.0` e `multi_horizon_20_50`) |

## Pesquisa

### RMS-201 — RMS v2.x, desempate multi-horizonte 20+50
Status: **DONE** — implementado e em produção (PR #31, merge `c52e4da`, `DEC-024`); ver a linha RMS-201 em "Concluído / em produção". O texto de pesquisa abaixo é mantido como registro histórico. Experimento exigido por `DEC-017`: [`../lotofacil/RMS_201_EXPERIMENT_RESULTS.md`](../lotofacil/RMS_201_EXPERIMENT_RESULTS.md).

Memorando de pesquisa com a análise exploratória reproduzida: [`../lotofacil/RMS_MULTI_HORIZON_20_50_RESEARCH.md`](../lotofacil/RMS_MULTI_HORIZON_20_50_RESEARCH.md).

Regra candidata:
1. ranking primário: frequência em T-20 … T-1;
2. **somente** quando as frequências primárias empatarem: comparar frequência em T-50 … T-1;
3. persistindo o empate: desempate determinístico por seed.

Interpretação: os 20 últimos concursos continuam soberanos; a janela de 50 **não** substitui a de 20. Como os números empatados têm a mesma frequência nos últimos 20, comparar seus totais em 50 equivale a comparar a frequência nos 30 concursos anteriores (T-50 … T-21).

Objetivo: reduzir a resolução arbitrária, por seed, de empates na fronteira do pool, preservando a janela curta. **Não** se alega melhora preditiva. A análise exploratória preliminar indicou que o benefício principal seria estabilidade do pool / menos empates não resolvidos, e não evidência de melhor previsão.

Antes de qualquer implementação exige-se experimento histórico reprodutível comparando RMS-20 atual, RMS-50 puro e RMS 20+50 (desempate), com: mesmo conjunto histórico de alvos; no-look-ahead estrito; seeds controladas; carteiras completas de seis jogos; distribuição de 11/12/13/14/15 acertos; melhor jogo por carteira; comportamento estrutural J1–J6; estabilidade do pool; frequência de empates na fronteira; e baselines relevantes. O experimento deve ser documentado antes da decisão.

### Análise de resultados (ANL-001 a ANL-003) — `DEC-025` / `DEC-026`
Comparar as estratégias com três fontes: **A** backtest histórico (sem look-ahead), **B** carteiras reais salvas pelo usuário, **C** ledger prospectivo gerado pelo sistema antes de cada sorteio e pontuado depois. A fonte C é a única que o tempo não recupera, por isso começa primeiro. Estatística descritiva do desempenho observado é permitida; afirmações sobre sorteios futuros não são (`DEC-013`, `DEC-025`).

- **ANL-001 — Ledger prospectivo** (esta fase; protocolo: [`../analysis/PROSPECTIVE_LEDGER_PROTOCOL.md`](../analysis/PROSPECTIVE_LEDGER_PROTOCOL.md), `DEC-026`). Status: **DONE** (PR #38 mergeado em `7d354f8`; primeira execução supervisionada verificada em 2026-11-12 e primeira pontuação verificada em 2026-11-13; workflow `ledger.yml` com chave de desligamento `LEDGER_ENABLED`). Sem interface nesta fase. Nada é `DONE` até a primeira execução supervisionada em produção ser verificada.
- **ANL-002 — Motor de backtest histórico** (fonte A; roda offline e grava um artefato JSON; CPU pesada não é feita no navegador). Status: **DONE** (PR #40 mergeado em `fb28bd7`, auditado pelo advisor, CI verde; produção verificada em 2026-11-12: `/data/backtest/lotofacil/backtest.json` e `/data/backtest/megasena/backtest.json` em https://loterias-bkr.pages.dev respondem HTTP 200 com 239233 e 70711 bytes; motor offline `npm run backtest`, esquema, `backtest:validate`, auxiliar hipergeométrico exato em `src/shared/lib/hitsDistribution.ts`; artefatos em `public/data/backtest/{modalidade}/backtest.json`, janelas Lotofácil 3388–3827 e Mega-Sena 2950–3084 escolhidas pela regra de tempo, sem olhar resultados). Ferramenta de triagem, não evidência (estratégias desenhadas sobre este histórico). Sem interface, sem workflow.
- **ANL-003 — Página "Análise de resultados"** com 11 gráficos: distribuição vs teórica exata; média de acertos com intervalo; taxas ≥11 / ≥3; melhor jogo por carteira; diferença acumulada vs esperado dentro de um funil de variação; medidor de progresso da amostra; backtest vs prospectivo; comparação entre versões da estratégia; diversidade da carteira e cobertura de dezenas; calendário do ledger; exportação CSV/JSON. **Cada gráfico com um botão de informação que funciona por toque e teclado (hover é bônus)**, explicando o que mede, como ler e o que não afirma. Status: **incremento 1 DONE** (PR #42 mergeado em `3123c04`, preview validado pelo product owner em `112da94` e ajustes finais autorizados, CI verde; produção verificada em 2026-11-12: `/analise` responde 200 e o bundle de produção em https://loterias-bkr.pages.dev carrega o build `3123c047a982`; artefatos de backtest servidos com 239233 bytes). **Incremento 2 (ledger e carteiras salvas): APPROVED, não iniciado.** Incremento 2 (ledger e carteiras salvas) não iniciado. Absorve o OBS-001.

### OBS-001 — Registro de Pesquisa Observacional
Status: **RESEARCH / PLANNED**, absorvido pelo `ANL-003`. Não há painel nem análise implementados.

Base criada pelo BET-001: carteira gerada ≠ seleção de aposta real; todos os jogos gerados continuam conferíveis.

Escopo futuro possível: registro prospectivo; gerado × realmente apostado; resultado dos jogos apostados e não apostados; snapshot de estratégia/versão/seed/dataset; análise temporal; exportação anonimizada.

Ressalvas: `resultAvailability` descreve se o LotoAtlas já tinha o resultado no dataset no momento do registro — **não prova** quando a aposta real foi feita. Registros pessoais permanecem locais salvo exportação explícita. Sem alegações preditivas.

### Interface — redesenho visual e navegação (UI-001)

- **UI-001 — Redesenho visual e shell de navegação** (apenas apresentação e navegação; sem mudança de domínio, estratégias, dados, estatística ou alegações). Barra lateral recolhível no desktop (≥ 1024 px), barra superior + abas inferiores + gaveta "Mais" no celular; rotas canônicas `/:modalidade/{gerar,carteiras,analise,metodologia}` com todas as URLs antigas preservadas; registro de modalidades em `game-config.json` (ponto de extensão documentado em `ARCHITECTURE_V1.md` §23); Início como painel; tokens (escala neutra `ink`, cor de modalidade por variável CSS, IBM Plex Sans/Mono auto-hospedadas, escala tipográfica 12/14/16/20/28, raio ≤ 6 px). Status: **DONE** (PR #45 mergeado em `de18e7a`, preview validado pelo product owner no SHA exato `1ab4b91`, CI verde em `main`; produção verificada em 2026-11-19: o bundle de produção em https://loterias-bkr.pages.dev carrega o build `de18e7a3d2e4`; `/analise`, `/lotofacil/gerar` e `/megasena/gerar` carregam; `/analise?modalidade=megasena` redireciona para `/megasena/analise`; `public/data/ledger` idêntico antes e depois do merge).

## Backlog / adiado

| ID | Item | Status |
|---|---|---|
| TECH-001 | Limpeza da descrição legada/interna em `package.json` | DEFERRED |
| TECH-002 | Upgrades major de dependências (React, Router, Vite, Tailwind, TypeScript…); não fazer em lote casualmente | DEFERRED |
| TECH-003 | Housekeeping de runtime do GitHub Actions (avisos de depreciação do Node, upgrade de actions) | DEFERRED |
| TECH-004 | Prontidão para migração futura do `ubuntu-latest` | DEFERRED |
| TECH-005 | Aviso no upload do relatório do Playwright quando o diretório não existe | DEFERRED |
| TECH-006 | Investigar o erro intermitente de teardown assíncrono "window is not defined" se reaparecer (visto uma vez em `carteirasResultChecking.test.tsx`; re-run passou) | DEFERRED |
| REPO-001 | Limpeza opcional/baixa prioridade do repositório e de arquivos locais não versionados | DEFERRED |
| AUTH-001 | Integração com Supabase para autenticação (login opcional) e possível sincronização de dados entre dispositivos. No radar; só se o volume de dados do ledger justificar um backend | IDEA |
| DATA-002 | Atualizador automático (`data-update.yml`). **(1) Bloqueio:** HTTP 403 da CAIXA a IPs do GitHub Actions em 2026-09-29/30 e de novo em 2026-10-02 (alertas #23 e #28 abriram e fecharam sozinhos; execuções com sucesso de 2026-10-03 em diante; catch-up manual `8312dfb`). **(2) Dados defasados em 2026-10-18/19:** o app ficou em Lotofácil 3806 / Mega-Sena 3070 enquanto a fonte já tinha 3807 / 3071; as três execuções agendadas de domingo consultaram o endpoint "último concurso", a fonte respondeu 3806/3070 (HTTP 200, sem falha e sem alerta) e o atualizador, por desenho, trata "ainda não publicado" como "base atualizada". Causa raiz (logs dos runs `39154137037`, `39165722023`, `39183410658` e histórico do git): **lacuna de agenda, não bloqueio** — os crons noturnos rodavam só de terça a sábado (UTC), então a segunda-feira UTC não tinha nenhuma execução; o GitHub atrasa as execuções agendadas em 2 a 4 h (mediana ~4 h); e dos 5 domingos com sorteio observados nenhum foi capturado durante o dia de domingo (4 só na terça de manhã, 1 na noite de domingo), o que contradiz a suposição antiga de sorteio de domingo às 11h BRT. O horário real de publicação dos resultados de domingo **não está confirmado** e nada foi assumido sobre ele. Cabeçalho `Cache-Control: no-cache` e ausência de `Age` não indicam cache de CDN (verificado em 2026-10-19; não há logs de cabeçalhos de 18/10). **Correção (PR #36):** crons noturnos de `2-6` para `1-6` + duas verificações extras só na segunda (12h e 16h BRT); aviso de sorteio atrasado (próximo sorteio informado pela fonte já passou da margem "dia seguinte 14h BRT", constante `OVERDUE_MARGIN_NEXT_DAY_BRT_HOUR`, sem avanço do último concurso → abre/comenta a issue `data-update-failure`, no máximo uma vez a cada 12 h, sem afirmar falha da CAIXA); diagnóstico em todo run (status, `Date`, `Age`, `Cache-Control`, `numero`, `dataApuracao`, `dataProximoConcurso`, linha UTC de "first seen") para medir o atraso real de publicação em algumas semanas. Contingência: Worker da Cloudflare em `workers/lottery-data-updater/` (PR #29, **mergeado e inerte: não implantado**; o product owner implanta manualmente, passos e ressalvas no README do Worker, incluindo o limite de CPU de 10 ms por execução agendada do plano Free). Ele não teria evitado o caso de 18/10, pois lê o mesmo endpoint e tinha a mesma lacuna de agenda; agora tem a mesma cobertura de segunda-feira, o mesmo aviso de sorteio atrasado e os mesmos logs, e uma corrida de ref com o Actions não abre incidente. **(3) Observação de 2026-11-12 (fato + hipótese, causa não provada):** em 2026-11-12 às 05:59Z a API da CAIXA já servia Lotofácil 3827 enquanto `main` seguia em 3826; um `workflow_dispatch` às 06:04Z capturou 3827 (`bfd49d0`). Nos 15 dias anteriores a lista de execuções agendadas mostra, por dia UTC, número de execuções igual ou quase igual ao de horários esperados, mas a primeira do dia costuma começar entre 07:30Z e 08:50Z em vez de 01:45Z (sem nenhuma execução agendada em 2026-11-12 até 06:00Z). Hipótese: o GitHub atrasa (ou descarta) execuções agendadas sob carga; os `createdAt` não distinguem atraso de descarte, e a latência de ~7,5–8,8 h entre sorteio e captura NÃO deve ser lida como publicação tardia da CAIXA. Cronograma e Worker inalterados; o product owner decidiu em 2026-11-12 não usar plano pago por ora, então o Worker segue inerte. **(4) Recorrência de 2026-11-28 a 2026-12-02 — INCIDENTE EM ABERTO:** nenhum commit de dataset entre `d72825c` (2026-11-28 09:27Z) e a recuperação manual `13568ce` (2026-12-02 20:58Z). Classe de causa: a CAIXA responde HTTP 403 aos IPs do GitHub Actions (a mesma fonte respondia 200 a partir da máquina do product owner). 13 execuções seguidas falharam de 2026-11-28 12:10Z a 2026-12-02 07:28Z; a base ficou em Lotofácil 3840 / Mega-Sena 3091. Recuperação manual na máquina do product owner (`npm run data:update` + `data:validate`, commit `13568ce`): Lotofácil 3841–3843 e Mega-Sena 3092–3093, sem lacunas; em seguida o ledger foi disparado (run `46969366441`, commit `6dac4c1`). **A origem não foi resolvida:** a execução agendada seguinte à recuperação (2026-12-02 23:22Z, run `46993974689`) voltou a falhar; sem nova recuperação manual ou outra origem de atualização, a base volta a ficar defasada. **Lacunas permanentes no ledger prospectivo:** Lotofácil **3842** e **3843** e Mega-Sena **3093** **não têm entradas** e **nunca devem ser preenchidos retroativamente** (gerar depois do sorteio violaria o no-look-ahead, `DEC-026`, protocolo §3). O protocolo manda excluir entradas inválidas e prefere nenhuma entrada a uma inválida, mas **não define como a página de análise deve exibir um concurso sem entrada** (por exemplo, marcar a lacuna nos gráficos acumulados ou no calendário do ledger): **questão em aberto** para o incremento 2 do `ANL-003`. **Falha de alerta:** a issue #58 foi criada e comentada pelo robô (12 comentários até a recuperação) sem responsável atribuído, sem menção e com o repositório sem nenhum inscrito (watcher), e o product owner não foi alertado por ela; as notificações de execução com falha chegaram à caixa de notificações do GitHub, em sua maioria não lidas (a entrega por e-mail não pôde ser verificada). Ajuste do roteamento do alerta em PR separado. Decisão em aberto sobre a origem de atualização: ver `DECISIONS.md` ("Decisões em aberto"). **(5) Executor local** (`scripts/ops/local-data-runner.mjs`, [`../ops/LOCAL_DATA_RUNNER.md`](../ops/LOCAL_DATA_RUNNER.md), `DEC-028` **aceita em 2026-12-07**, PR #61, merge `1444742`): **caminho principal em operação, pendente da primeira verificação real.** Instalado em 2026-12-07 (tarefa "LotoAtlas Local Data Runner", 07:00, 12:00, 16:00, 22:15 e 23:15 BRT, só com o product owner conectado ao Windows); ensaio OK e primeira execução real sem mudança (sem commit); **o primeiro commit real ainda não foi observado** (arquivos tocados, push, disparo do ledger). **(6) Atraso de 12-04 a 12-07:** a recuperação manual de 12-04 não foi executada; a base ficou em Lotofácil 3844 / Mega-Sena 3093 até a recuperação de 12-07 (dados `6c60962`, ledger `32f60c2`); sem entradas no ledger (nunca preenchidas retroativamente): Lotofácil 3846 e 3847 e Mega-Sena 3095. O atualizador agendado do GitHub segue falhando (última execução observada 2026-12-07 13:59Z). **Worker da Cloudflare: backlog; não implantado e sem autorização de implantação** (plano Free provavelmente estoura o limite de CPU nas execuções com commit; Mega-Sena não testada a partir da Cloudflare). Não é `DONE`. | RESEARCH |
| DATA-003 | Alerta de falha / batimento do executor local (hoje ele falha em silêncio: só o Agendador de Tarefas e os logs em `%LOCALAPPDATA%\LotoAtlasRunner\logs`). Não implementado; exige definição de escopo e canal e autorização | IDEA |

### Ideias de produto (IDEA — sem aprovação)

- **BRAND-003 (IDEA)** — alinhar os tokens de cor da interface (Atlas Ink `#101729`, violeta `#6D3CFF`, Brand Kit v0.3) aos valores do Brand Kit v1 (Navy Dark `#07142F`, violeta `#6C3DFF`/`#7A3DFF`, ciano `#00D6C6`). Mudança visível: exige decisão e preview (`DEC-022`).

Migradas do antigo pacote local de gestão (v1.1.1); todas exigem definição de escopo e aprovação antes de virar `APPROVED`:

- premiação oficial por concurso e ciclo de conferência (aguardando / disponível / conferido), conferência automática;
- histórico mais rico, filtros, indicadores e exportação melhorada; eventual impressão/PDF;
- analytics de adoção (hoje não há métricas de uso estruturadas);
- monetização: somente após dados de uso, sem prejudicar a transparência (ex.: freemium/recursos analíticos), separando análise de incentivo à aposta;
- novas modalidades e apostas ampliadas; PWA mais avançado;
- verificação de nome/marca (INPI, domínio, lojas): status **não verificado** no repositório;
- RMS v3, Crowd Score, popularidade/rateio, ablação de regras (pesquisa).

Adiados de produto herdados da v1 (`docs/global/DECISIONS_AND_OPEN_POINTS_V1.md`): Crowd Score calibrado, ROI previsto, compra de apostas, pagamentos, push, IA explicativa em runtime, RMS v3, apostas ampliadas.
