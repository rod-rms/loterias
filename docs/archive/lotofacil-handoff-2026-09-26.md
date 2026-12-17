> **HISTÓRICO — não é fonte de verdade.** Documento arquivado em 2026-11-21 por decisão do product owner. Pode estar desatualizado ou superado (ver DECISIONS.md, ROADMAP.md e o Brand Kit v1, DEC-027). Não use como especificação.

# Lotofácil — Handoff de Encerramento de Sessão
**Documento gerado em:** 26/09/2026, para fins de auditoria e cruzamento com o conhecimento já existente no projeto LotoAtlas.
**Motivo:** esta sessão (Claude, interface Chat/Web) não possui acesso ao bridge de dispositivo/pasta local (`D:\Loterias`), necessário para ler o código-fonte real (`rms.ts`) e o backup de jogos. Esta sessão está sendo aposentada em favor de sessões Cowork com esse acesso.

---

## 0. Aviso importante sobre o que este documento é (e não é)

Este documento reconstrói a **linha do tempo e a lógica matemática discutida nesta conversa**, com base:
- no histórico de mensagens desta sessão;
- no arquivo `Lotofacil_Estrategia_Revisada_v2_Concurso_3780.md`, presente na pasta de conhecimento do projeto (lido e validado por esta sessão).

**Isto NÃO é uma leitura do código-fonte do app** (`rms.ts`, `strategies/definitions.ts`). Existe a possibilidade real de que a implementação em produção do LotoAtlas já tenha evoluído além do que está descrito aqui — inclusive um item identificado como **RMS-201**, mencionado em instruções de desenvolvimento como um trabalho de revisão da lógica RMS ainda não iniciado no momento em que esta sessão tinha visibilidade. **Trate este documento como o "estado da arte conforme discutido em chat", a ser confrontado — não como fonte de verdade absoluta.**

---

## 1. Linha do tempo da estratégia

### Fase 1 — Estrutura original (anterior a 22/05/2026)
6 jogos fixos: 3× padrão 9-3-3, 2× padrão 10-3-2, 1× padrão 12-2-1.
**Problema identificado:** essa combinação de padrões cobria apenas **~25%** dos sorteios históricos reais.

### Fase 2 — Estrutura dos "6 padrões mais frequentes" (adotada em 22/05/2026)
Substituição pelos 6 padrões A-B-C historicamente mais comuns:

| Jogo | Padrão | Frequência histórica |
|---|---|---|
| J1 | 9-3-3 | 15,7% |
| J2 | 8-3-4 | 10,0% |
| J3 | 8-4-3 | 9,8% |
| J4 | 10-2-3 | 9,4% |
| J5 | 10-3-2 | 8,2% |
| J6 | 9-4-2 (ou 9-2-4, variante equivalente) | 7,7% |

Cobertura conjunta validada por backtest independente: **60,79%** dos sorteios (contra 25% da estrutura antiga).

Regras adicionais criadas incrementalmente nesse período, cada uma com sua justificativa e ajuste histórico:
- **13 ou 17 obrigatório** por jogo (depois ampliado por "ao menos um dos dois")
- **Pares:** começou em 7-8, ampliado para 6-9 após dados mostrarem 6 pares como comum
- **Baixos (01-09):** começou em 5-6, ampliado para 4-7 (reduziu violação de 40,7% para 8,5%)
- **01 e 02 juntos** obrigatório em J1/J2 (ocorre em 35% dos sorteios; ao menos um em 85%)
- **Sequência consecutiva máxima:** começou em ≤5, ampliado para ≤7 após dados de sorteios reais mostrarem sequências de 7
- **Gap máximo entre números:** avaliado e **explicitamente descartado** — Rodrigo decidiu não criar essa regra porque gaps grandes (ex: 4) são estatisticamente comuns (40,3% dos sorteios) e não indicam erro

### Fase 3 — Auditoria estatística e Estratégia v2 (04/09/2026)
Uma análise externa (via ChatGPT/OpenAI, usando contexto exportado desta mesma sessão) rodou um **backtest walk-forward de 3.759 janelas** (concursos 21 a 3779) e revisou a estratégia. **Esta sessão validou de forma independente e reproduziu integralmente esse backtest** na planilha do projeto — todas as 10 métricas-chave bateram exatamente, incluindo casas decimais. A v2 foi então formalmente adotada.

**Documento fonte, já presente na pasta do projeto:** `Lotofacil_Estrategia_Revisada_v2_Concurso_3780.md`

---

## 2. A Estratégia v2 — especificação completa (vigente desde 04/09/2026)

### 2.1 Princípio central, validado estatisticamente
A auditoria de 3.759 janelas provou que **nenhuma pool tem poder preditivo sobre o sorteio seguinte**:

| Pool | Média esperada | Média observada | Taxa por dezena |
|---|---:|---:|---:|
| A — 15 dezenas | 9,000 | 8,992 | 59,95% |
| B — 5 dezenas | 3,000 | 3,018 | 60,35% |
| C — 5 dezenas | 3,000 | 2,990 | 59,80% |

As pools servem **exclusivamente para organizar a diversificação da carteira**, nunca para prever. Isso é o princípio que rege toda a estratégia — qualquer regra que trate uma pool como "mais provável" foi identificada como equívoco e removida.

### 2.2 Formação das pools
Usar os **20 concursos imediatamente anteriores** ao concurso-alvo:
- **Pool A:** as 15 dezenas mais frequentes na janela
- **Pool B:** as 5 dezenas menos frequentes
- **Pool C:** as 5 dezenas intermediárias restantes

Empates de fronteira são a regra, não exceção (validado: 71,93% das janelas têm empate no corte A/C; 68,85% no corte C/B; 91,67% têm ao menos um). Quando houver empate, registrar explicitamente as dezenas empatadas — o desempate é decidido durante a otimização conjunta dos 6 jogos, não arbitrariamente antes.

### 2.3 Os 6 padrões A-B-C (mantidos da Fase 2, validados na v2)
| Jogo | Padrão |
|---|---|
| J1 | 9-3-3 |
| J2 | 8-3-4 |
| J3 | 8-4-3 |
| J4 | 10-2-3 |
| J5 | 10-3-2 |
| J6 | 9-4-2 ou 9-2-4 (mesma probabilidade combinatória — escolher a variante que gerar melhor equilíbrio na carteira) |

Cobertura conjunta validada: **exatamente 60,79%** (contando só os 6 padrões nomeados — 9-2-4 é tratado como variante do J6, não como 7º padrão adicional).

### 2.4 Restrições por jogo individual
- Exatamente 15 dezenas distintas
- Cumprir seu padrão A-B-C
- 4 a 7 dezenas entre 01-09 (cobertura validada: 91,54%)
- Sequência consecutiva máxima de 7 (cobertura validada: 94,71%)
- **Sem regra de gap máximo** (decisão explícita, mantida na v2 — distância entre números não tem vantagem preditiva demonstrada)

### 2.5 Restrições da carteira de 6 jogos (mudanças-chave da v2)
- Cada uma das 25 dezenas presente em **3 ou 4 jogos** (distribuição de 90 posições: ~10 dezenas×3 + ~15 dezenas×4)
- Paridade distribuída como **5, 6, 7, 7, 8 e 9 pares** (não mais um teto único de 6-9 — 1 jogo reservado com 5 pares; cobertura 5-9: 95,85% vs 6-9: 88,75%)
- Dezenas 20-25 distribuídas como **2, 3, 3, 4, 4 e 5** entre os 6 jogos (substitui o teto rígido antigo de "3 ou 4 por jogo", que cobria só 66,40%)
- Interseção preferencial de **8 dezenas** entre cada par de jogos; faixa aceitável 7-9 (todas as 15 interseções possíveis devem ser verificadas)
- Nenhum jogo duplicado
- **01, 02, 13 e 17 presentes em 3 ou 4 jogos cada** (não mais fixos em jogos específicos — validado que qualquer par de dezenas tem os mesmos 35%/85% de ocorrência conjunta/individual)
- Ao menos 1 jogo sem 01 e 02; ao menos 1 jogo sem 13 e 17
- Características extremas devem, quando possível, ficar em jogos diferentes (ex: o jogo de 5 pares não deve ser automaticamente também o único com 2 ou 5 dezenas finais)

### 2.6 Regras que foram testadas e explicitamente REJEITADAS (não devem retornar sem nova evidência)
- Tratar dezenas da Pool A como mais prováveis no concurso seguinte
- Obrigar 01 e 02 em jogos específicos
- Obrigar 13 ou 17 em jogos específicos
- Limitar todos os jogos a 3 ou 4 dezenas entre 20-25 (regra rígida antiga)
- Excluir jogos com 5 pares
- Regra de gap máximo
- Afirmar que acertar o padrão A-B-C multiplica a chance real de 15 acertos
- Alterar a estratégia para perseguir oscilações de poucos concursos (reagir a curto prazo)

### 2.7 Correção conceitual importante — sempre comunicar
Acertar previamente uma classe A-B-C **não multiplica a chance real de jackpot**. A chance de uma combinação específica é sempre:
```
1 / C(25,15) = 1 / 3.268.760
```
Com 6 jogos simples e distintos: `6 / 3.268.760 ≈ 1 em 544.793`. Os padrões ajudam a organizar a carteira; não tornam nenhuma combinação individual mais provável.

### 2.8 Cobertura combinatória esperada da carteira (referência)
| Faixa alcançada por ao menos 1 jogo | Cobertura |
|---|---:|
| 11+ acertos | 56,31% |
| 12+ acertos | 10,92% |
| 13+ acertos | 0,895% |
| 14+ acertos | 0,0277% |
| 15 acertos | ~1 em 544.793 |

O ganho real da formação conjunta está concentrado em 11-12 acertos; o efeito em 13-15 é marginal frente a 6 jogos distintos quaisquer.

---

## 3. Procedimento operacional (como gerar uma nova rodada)

1. Concurso-alvo = último concurso da base + 1
2. Usar apenas os 20 resultados imediatamente anteriores (nunca olhar concursos futuros — regra de no-look-ahead)
3. Recalcular a frequência das 25 dezenas na janela
4. Identificar e registrar explicitamente os empates nos cortes A/C e C/B
5. Montar as pools; decidir o desempate durante a otimização conjunta dos 6 jogos (não antes, isoladamente)
6. Gerar os 6 jogos **simultaneamente como um conjunto otimizado** — nunca um de cada vez isoladamente, pois as restrições de carteira (exposição, interseção, distribuição de pares/20-25) só fazem sentido no nível do conjunto
7. Validar cada jogo individualmente E as 15 interseções entre pares de jogos
8. Apresentar em ordem crescente, com o número do concurso claramente indicado no topo
9. Invalidar pools e jogos anteriores assim que um novo resultado real entrar na base

### Prioridades do otimizador (em ordem)
1. Cumprir os 6 padrões A-B-C
2. Usar todas as 25 dezenas 3 ou 4 vezes
3. Manter interseção de 8 dezenas entre pares (ou o mais próximo possível)
4. Cumprir as distribuições de pares e de dezenas 20-25
5. Cumprir baixos 01-09 e sequência máxima
6. Equilibrar 01, 02, 13 e 17
7. Escolher entre 9-4-2 e 9-2-4 para o J6 pela qualidade global da carteira

---

## 4. Dados que deveriam estar sendo registrados a cada rodada (conforme a v2)

A v2 identificou que **não existia histórico sistemático** dos jogos efetivamente apostados até 04/09/2026 — por isso não era possível saber se a estratégia superava carteiras aleatórias equivalentes. A partir do concurso 3780, a recomendação era registrar, por rodada:
- Concurso e data
- Janela de 20 concursos usada
- Frequências e pools A/B/C
- Empates e critério de desempate aplicado
- Os 6 jogos gerados
- Acertos de cada jogo
- Valor total apostado
- Prêmio bruto e resultado líquido
- Comparação com uma amostra de carteiras aleatórias de 6 jogos e mesmo custo

**Ponto para checar na auditoria:** o app LotoAtlas (via "Meus jogos salvos" / backup `.json`) parece ser exatamente o mecanismo que resolveria essa lacuna — vale confirmar se esse registro estruturado está de fato acontecendo e se cobre todos esses campos.

---

## 5. Resultados conhecidos por esta sessão até a v2 ser adotada (contexto histórico, não uma auditoria completa)

Antes da v2, ao longo da Fase 2, houve alternância entre rodadas com pequeno retorno (ex: 12 acertos = R$14, ou dois jogos premiados numa mesma rodada somando R$21 em break-even) e rodadas sem nenhum retorno — inclusive uma sequência de várias rodadas seguidas sem prêmio relevante (concursos ~3701-3706), que gerou a pergunta de Rodrigo sobre se a estratégia precisava de revisão. Essa pergunta foi o gatilho direto que levou à auditoria estatística e à v2.

**Este documento não contém um levantamento financeiro consolidado** (total apostado vs. total ganho ao longo de toda a sessão) porque esse registro sistemático, como apontado na seção 4, nunca foi mantido de forma completa nesta conversa — reforça a importância de confirmar se o app já resolve isso.

---

## 6. Perguntas em aberto para a auditoria na sessão com acesso à pasta local

1. **O código-fonte de `rms.ts` implementa a v2 completa**, incluindo: paridade 5-6-7-7-8-9 (não mais teto 6-9), distribuição 20-25 em 2-3-3-4-4-5 (não mais teto fixo 3-4), e 01/02/13/17 como presença de 3-4 jogos (não mais obrigatoriedade fixa por jogo)?
2. **O que é RMS-201?** Foi mencionado em instruções de desenvolvimento como um item de revisão da lógica RMS ainda "not started" — pode já ter sido implementado e mudado a lógica além do que este documento descreve.
3. **O registro estruturado por rodada** (seção 4 acima) está de fato sendo persistido pelo app, com todos os campos recomendados?
4. Existe divergência entre a especificação em `Lotofacil_Estrategia_Revisada_v2_Concurso_3780.md` (já na pasta de conhecimento) e o que o código realmente calcula hoje?

---

## 7. Onde este conhecimento já vive na pasta do projeto (para não duplicar)

- `Lotofacil_Estrategia_Revisada_v2_Concurso_3780.md` — especificação completa da v2, com a auditoria estatística detalhada (seções 1 a 10 do documento original). Este handoff resume e contextualiza esse arquivo, mas não o substitui — ele deve continuar sendo a fonte primária para os números exatos da auditoria de 3.759 janelas.
- Arquivos `claude_instrucoes-*.md` — documentam o desenvolvimento do **aplicativo** LotoAtlas (UI, brand kit, fluxos, MEGA-ROLL-001 para Mega-Sena) mas não contêm a lógica matemática da Lotofácil em si.
