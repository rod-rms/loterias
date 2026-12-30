# LotoAtlas — Estado Atual do Projeto

> Este arquivo responde: **"onde exatamente está o LotoAtlas hoje?"**
> Em caso de divergência, o estado real do GitHub (`git log`, `gh pr list`, `public/data/status.json`) prevalece — veja `HANDOFF.md`.

| Campo | Valor |
|---|---|
| Última revisão | 2026-12-29 (`ANL-004`, `UI-COS-001` em produção; `DATA-003` mergeado, `UI-FIX-001` `DONE`; antes: incidente `DATA-002`, executor local, datasets e dívida técnica; demais seções não reauditadas) |
| Repositório | https://github.com/rod-rms/loterias |
| Produção | https://loterias-bkr.pages.dev/ |
| `main` no momento da revisão | `3b345544506b3db45ddada61d716e6c81d019998` (o `main` real avança por commits automáticos de dataset e ledger) |
| Versão em `package.json` | `1.3.0` |
| Última release estável com tag | `v1.3.0` (2026-10-19), tag anotada no commit de merge do PR de release |

## Release com tag ≠ estado atual de produção

`v1.3.0` reúne o que foi entregue desde a `v1.2.0` (marca LotoAtlas, FIX-001, BET-001, fundação de continuidade e clareza do fluxo de salvar): **MEGA-ROLL-001** (PR #15), **BET-002** (PR #17), **CART-001** (PR #20), **BRAND-001** (PR #24), a reorganização da tela de resultado (PR #30), a **RMS v2.1 / RMS-201** (PR #31, desempate determinístico e auditável, sem alegação preditiva), a correção de concurso desatualizado e correções de copy — ver `CHANGELOG.md` e a tabela abaixo. Correções internas sem superfície de UI (PR #12, #13, #14, #33) e PRs somente de documentação/pesquisa (por exemplo PR #25) também entraram.

**Observação (DEC-006):** tag e produção continuam sendo coisas separadas. Neste momento a tag `v1.3.0` aponta para o commit de merge do PR de release; a produção pode estar à frente dela apenas por commits automáticos de dataset (`data: update lottery datasets`) e por qualquer merge posterior — ambos devem ser verificados no GitHub, não assumidos. O Cloudflare Worker de contingência do atualizador (PR #29) foi mergeado depois da release e **não** faz parte dela; está inerte até o product owner implantá-lo.

## Capacidades atualmente em produção

- Lotofácil (LF15) e Mega-Sena (Mega6): geração de jogos simples por estratégias do Strategy Registry (incl. RMS v2 = exatamente 6 jogos), sempre com seed, métricas com status `exact/estimated/upper_bound/lower_bound/not_computed`.
- Simulação histórica com proteção *no-look-ahead* (o concurso-alvo e os posteriores nunca chegam à estratégia).
- Carteiras salvas localmente (IndexedDB), backup/importação, conferência de resultado contra concurso histórico.
- **BET-001:** salvar ≠ apostar. A carteira gerada é salva por inteiro; o registro dos jogos realmente apostados (`betSelection`) é append-only e separado; a conferência checa **todos** os jogos, com selos Apostado/Não apostado e comparação factual.
- **BET-002:** o painel "Salvar carteira" mostra "Registrar também quais jogos foram apostados" já marcada por padrão (opt-out, `DEC-023`, emenda `DEC-009`) — o usuário desmarca jogos ou desativa o registro antes de confirmar, em vez de precisar marcar antes. Painel com destaque visual próprio (borda `brand-borderStrong` + fundo `bg-brand-action/10`).
- **FIX-001:** isolamento do estado de geração entre modalidades (Lotofácil ↔ Mega-Sena).
- **MEGA-ROLL-001:** estratégia Mega-Sena "Organizar pelo histórico recente" (Rolling 20 Balanceada v2.1, `megasena.rolling_20_v2`) — agrupamento G1/G2/G3 pelos 20 concursos anteriores, alocação proporcional, filtros estruturais e otimizador de exposição/sobreposição; estritamente no-look-ahead, sem afirmação preditiva.
- **CART-001:** "Meus jogos salvos" agrupado por dia de criação (Hoje/Ontem/data completa, teto de 3 dias com "Carregar mais"), faixa de cor por modalidade nos cartões, filtro rápido por concurso, data real (do dataset) ou estimada (pela periodicidade oficial CAIXA, sempre rotulada como estimativa) do sorteio em cada cartão, aviso de resultado ainda não divulgado dentro do diálogo de detalhes (não mais no topo da página), e o próprio painel de detalhes abrindo logo abaixo do cartão clicado.
- **BRAND-001:** centralização óptica do trevo no símbolo/logo LotoAtlas (micro-ajuste de translação, `translate(200,165)` → `translate(200,155.5)`, mesmo trevo/tamanho, validado visualmente sobre os dois fundos escuros do app) e quebra de linha defensiva (`break-all`) no identificador técnico de estratégia em "Detalhes técnicos do resultado".
- **Tela de resultado reorganizada (PR #30):** em "Seus jogos estão prontos" (Lotofácil e Mega-Sena) os botões de ação (salvar, copiar, gerar outra opção, exportar, limpar) ficam logo abaixo do resumo, seguidos dos jogos; os cartões de probabilidade e a comparação com jogos aleatórios equivalentes vêm depois (a comparação não repete mais "Seus jogos: X%"). Somente apresentação.
- **RMS-201 / RMS v2.1 (PR #31, `DEC-024`):** na "Equilibrar meus 6 jogos (RMS)", empates de frequência na janela de 20 concursos na fronteira entre pools são desempatados pela frequência nos 50 concursos anteriores e, persistindo o empate, pela seed (estratégia `2.1.0`, `algorithmVersion` `rms-v2.1.0`; com menos de 50 concursos anteriores completos vale o comportamento v2.0, só seed, registrado como `rms-v2.0.0`). Decisão de determinismo/auditabilidade; o experimento não mostrou ganho em acertos e **não há alegação preditiva**.
- Atualização automática de datasets a partir da API da CAIXA (workflow agendado, com alerta por issue `data-update-failure`).
- Identidade visual LotoAtlas (dark-first, tokens `brand.*`).
- Dados pessoais somente locais; nenhuma conta, nenhum backend.

## Datasets (lidos de `public/data/status.json` em 2026-12-08, após o primeiro commit real do executor local)

| Modalidade | Último concurso | Data do sorteio | Status |
|---|---|---|---|
| Lotofácil | 3848 | 2026-12-07 | ok, 0 lacunas |
| Mega-Sena | 3095 | 2026-12-06 | ok, 0 lacunas |

Em condições normais estes números avançam sozinhos (commits `data: update lottery datasets` em `main`); **enquanto o incidente `DATA-002` estiver aberto, não avançam sem recuperação manual.** **Sempre releia `public/data/status.json`.**

**Incidente DATA-002 em aberto (recorrência de 2026-11-28 a 2026-12-02):** a CAIXA responde HTTP 403 ao GitHub Actions; sem commit de dataset entre `d72825c` (11-28) e a recuperação manual `13568ce` (12-02). A execução agendada seguinte (12-02 23:22Z) voltou a falhar. Lotofácil 3842 e 3843 e Mega-Sena 3093 ficaram sem entradas no ledger prospectivo e **não podem ser preenchidos retroativamente** (`DEC-026`). A issue #58 não alertou o product owner. Detalhes em `ROADMAP.md` (`DATA-002`).

**Recuperações manuais e atraso (2026-12-03 a 2026-12-07):** a recuperação de 12-03 (dados `2256797`, ledger `19e27e8`: Lotofácil 3845) foi feita. **A de 12-04 não foi executada** (nenhum commit de dataset entre 12-03 e 12-07): a base ficou em Lotofácil 3844 / Mega-Sena 3093 até 12-07 e o ledger perdeu Lotofácil 3846 e 3847 e Mega-Sena 3095. Em 12-07 (14:45 BRT) nova recuperação manual (dados `6c60962`, Lotofácil 3847 / Mega-Sena 3095) e ledger `32f60c2` (Lotofácil 3848 e Mega-Sena 3096, geradas às 14:46:54 BRT sobre as bases 3847/3095). Causa do atraso: o atualizador agendado do GitHub Actions segue falhando (a última execução observada, 2026-12-07 13:59Z, falhou) e, até a instalação do executor local, não havia outra fonte automática. Entradas do ledger não são preenchidas retroativamente (`DEC-026`).

**Executor local (`DEC-028`, aceita em 2026-12-07; PR #61, merge `1444742`):** instalado em 2026-12-07 a partir de `D:\Apps\Loterias-updater`, tarefa agendada "LotoAtlas Local Data Runner" às 07:00, 12:00, 16:00, 22:15 e 23:15 (BRT), executa assim que possível se perder um horário (`StartWhenAvailable`) e **somente com o product owner conectado ao Windows**. **Estado: instalado; ensaio (`--dry-run`) OK; primeira execução real pelo Agendador (2026-12-07 15:50 BRT) terminou sem erro e sem mudança (nada a commitar); **primeiro commit real verificado em 2026-12-08: `7da3258` (Lotofácil 3848)**, ver o incidente abaixo. Não é `DONE` (`DEC-007`): faltam execuções agendadas publicando sozinhas e o alerta de falha. **Lacunas conhecidas:** o executor falha em silêncio — foi o que permitiu o incidente abaixo (só "Resultado da Última Execução" no Agendador de Tarefas e os logs em `%LOCALAPPDATA%\LotoAtlasRunner\logs`); o atualizador agendado do GitHub segue falhando e a issue #58 continua aberta, sem responsável; o Worker da Cloudflare **não está implantado** e sua implantação **não está autorizada**.

**Incidente do executor (2026-12-07 19:00Z a 2026-12-08 18:50Z):** o executor recusou rodar em 7 execuções seguidas (log: `refusing to touch D:\Apps\Loterias-updater: it is on "docs/data-002-dec028-accepted-2026-12-07", not "main"`). Causa: a pasta do executor foi usada para o trabalho de documentação do PR #62 e ficou no branch dessa documentação; a guarda de branch fez o que devia (recusar), mas ninguém foi avisado. Em 2026-12-08 o product owner devolveu a pasta a `main` e uma execução manual das 18:56Z publicou Lotofácil 3848 (commit `7da3258`, só `results.json` e `status.json` de Lotofácil, autor `loterias-local-runner`) e disparou o `ledger.yml` (run `48136185696`, sucesso; commit do ledger `3b34554`). Produção verificada. É o **primeiro commit real do executor**: arquivos tocados dentro da lista permitida, push e disparo do ledger funcionaram. Ainda não é `DONE`: falta observar execuções agendadas (Agendador) publicando sozinhas e a decisão sobre o alerta (`DATA-003`). **Regra:** `D:\Apps\Loterias-updater` é exclusivo do executor e deve ficar sempre em `main`; documentação e desenvolvimento ficam em `D:\Apps\Loterias`.

**Incidente DATA-002 (2026-09-29, recorrente em 2026-10-02; segunda causa em 2026-10-18/19):** (1) o workflow agendado `data-update.yml` falhou com HTTP 403 de `servicebus2.caixa.gov.br` em 2026-09-29/30 e de novo em 2026-10-02, deixando o app, na primeira ocorrência, oferecer o concurso errado como próximo a jogar; a mesma chamada funcionava fora do GitHub Actions (bloqueio intermitente por IP do lado da CAIXA; dataset corrigido manualmente, commit `8312dfb`; alertas #23 e #28 abriram e fecharam sozinhos; execuções com sucesso de 2026-10-03 em diante). (2) Em 2026-10-18/19 o app ficou em Lotofácil 3806 / Mega-Sena 3070 com a fonte já em 3807 / 3071, **sem falha e sem alerta**: as três execuções agendadas de domingo viram 3806/3070 no endpoint "último concurso" e o atualizador trata "ainda não publicado" como "base atualizada". Causa raiz: lacuna de agenda (nenhuma execução às segundas em UTC, execuções agendadas atrasadas 2 a 4 h pelo GitHub, e nenhum domingo observado capturado durante o dia). Dataset corrigido por execução manual (commit `bf941b8`). Correção no PR #36: cobertura de segunda-feira, aviso de sorteio atrasado e diagnóstico por run. O horário real de publicação dos resultados de domingo **não está confirmado**; os novos logs vão permitir medi-lo. Contingência: Cloudflare Worker em `workers/lottery-data-updater/` (PR #29), **mergeado e inerte, não implantado** — ver `DATA-002` em `ROADMAP.md`.

## PRs abertos

Nenhum no momento em que esta revisão foi escrita (releia com `gh pr list`).

Mergeado em 2026-12-29: PR #65 (merge `7c8682c`, `UI-FIX-001`): os jogos gerados não somem mais ao cruzar 1024 px (zoom do navegador); preview validado pelo product owner e produção verificada; `DONE`.

Mergeado em 2026-12-21: PR #64 (merge `117fb2a`): vigia independente da frescura dos dados (`DATA-003`, opção C, `DEC-030`); workflow ativo no `main`, ensaio sem alerta real passou; ainda não observado em execução agendada real; não é `DONE`.

Mergeado em 2026-12-21: PR #63 (merge `bd2d886`): estrela do melhor jogo (`UI-COS-001`, ao lado do título da carteira), seletor de período da Análise (`ANL-004`, `DEC-029`), build no menu lateral e arquivamento de 3 documentos antigos. Em produção (estrela e linha de build verificadas em 2026-12-21); não marcado `DONE`.

## Item de desenvolvimento em andamento

Nenhum.

## Próxima implementação aprovada

Nenhuma no momento (MEGA-ROLL-001, BET-002, CART-001, BRAND-001, a reorganização da tela de resultado e RMS-201 já estão em produção — ver acima e `ROADMAP.md`).

## Itens de pesquisa

- **RMS-201** — concluído e em produção (RMS v2.1, PR #31, `DEC-024`); ver acima e `ROADMAP.md`. Base: [`docs/lotofacil/RMS_MULTI_HORIZON_20_50_RESEARCH.md`](../lotofacil/RMS_MULTI_HORIZON_20_50_RESEARCH.md) e [`docs/lotofacil/RMS_201_EXPERIMENT_RESULTS.md`](../lotofacil/RMS_201_EXPERIMENT_RESULTS.md).
- **Identidade visual oficial:** Brand Kit v1 (`docs/global/LotoAtlas_BrandKit_v1/`), `DEC-027`; `BRAND-002` `DONE` (PR #52, em produção no build `85f9f8afbf8f`). Kits v0.1–v0.3 são histórico. Tokens de cor da interface ainda seguem o v0.3 (`BRAND-003` IDEA).
- **UI-001** — redesenho visual e shell de navegação (barra lateral/abas, rotas `/:modalidade/...`, registro de modalidades, tokens, Início como painel): `DONE` (PR #45, em produção no build `de18e7a3d2e4`). Presentation-only. Ver `ROADMAP.md`.
- **ANL-001 / ANL-002 / ANL-003** — análise de resultados (ledger prospectivo, backtest, página): decisões `DEC-025` e `DEC-026`, protocolo em [`docs/analysis/PROSPECTIVE_LEDGER_PROTOCOL.md`](../analysis/PROSPECTIVE_LEDGER_PROTOCOL.md). `ANL-001`: `DONE` (PR #38; primeira execução supervisionada verificada em 2026-11-12, primeira pontuação em 2026-11-13); `ANL-002`: `DONE` (PR #40, artefatos servidos em produção); `ANL-003`: incremento 1 `DONE` (PR #42, em produção no build `3123c047a982`); incremento 2 `APPROVED`, não iniciado. Nada em produção ainda. Ver `ROADMAP.md`.
- **OBS-001** — Registro de Pesquisa Observacional: `RESEARCH / PLANNED`. Existe apenas a base de dados do BET-001; **não há painel/análise**.

## Dívida técnica conhecida, não bloqueante

TECH-001 … TECH-006 (ver `ROADMAP.md`). BRAND-001 (centralização óptica do trevo/logo) foi resolvida — ver tabela acima. **DATA-002** (bloqueio da CAIXA a IPs do GitHub Actions) **voltou em 2026-11-28 e está em aberto**: afeta a atualização dos dados e a coleta do ledger prospectivo; o executor local (`DEC-028`) é o caminho em operação (primeiro commit real `7da3258` em 2026-12-08, depois de um incidente de branch de ~24 h), e o problema no GitHub Actions segue sem solução — ver `ROADMAP.md` e a decisão em aberto em `DECISIONS.md`.

## Observações

- Arquivos locais não versionados podem existir na máquina do product owner (`Claude outputs/`, pacote bruto de auditoria, Brand Kits, DOCX, pacote antigo de gestão `docs/project-management/00_…14_*.md`). São material histórico/de referência; não os adicione ao git sem pedido explícito e não os trate como fonte de estado.
- `00_START_HERE_CLAUDE_CODE.md` é o handoff histórico da implementação original da v1 e **não** é fonte de estado atual.
