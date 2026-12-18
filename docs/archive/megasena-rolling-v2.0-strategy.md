> **HISTÓRICO — não é fonte de verdade.** Documento arquivado em 2026-11-21 por decisão do product owner. Pode estar desatualizado ou superado (ver DECISIONS.md, ROADMAP.md e o Brand Kit v1, DEC-027). Não use como especificação.

# Estratégia Mega-Sena — Rolling Window v2.0

**Status da base:** concursos 1 a 3004
**Último resultado disponível:** concurso 3004, de 05/05/2026
**Janela atual de formação:** concursos 2985 a 3004
**Data da revisão:** 10/09/2026

> Este documento define a estratégia atual de geração de jogos da Mega-Sena no LotoAtlas.
> A estratégia é lúdica e organizada — não prevê sorteios nem altera probabilidades reais.

---

## 1. Objetivo e premissa

A estratégia organiza jogos de 6 dezenas como uma **carteira diversificada**, usando uma
janela móvel de 20 concursos para classificar as dezenas em grupos de frequência.

Ela **não prevê o próximo sorteio**. A probabilidade de uma combinação específica é sempre:

```
1 / C(60,6) = 1 / 50.063.860
```

O orçamento de jogo deve ser fixado antes das apostas, sem aumento para recuperar perdas.

---

## 2. Formação dos grupos (janela de 20 concursos)

A cada novo resultado, a janela desliza: descarta o concurso mais antigo e incorpora o novo.

| Grupo | Critério | Tamanho |
|---|---|---|
| **G1 — Frequentes** | As 20 dezenas com maior frequência nos últimos 20 concursos | 20 dezenas |
| **G2 — Ausentes** | Dezenas que não saíram nenhuma vez no período | variável |
| **G3 — Intermediárias** | Dezenas restantes (apareceram, mas não estão no Top 20) | variável |

Em caso de empate na fronteira do G1/G3, priorizar as dezenas que melhor atendam
aos filtros de paridade, soma e distribuição do jogo sendo construído.

---

## 3. Estratégia de composição — 2-0-4

A análise de **2.973 pares de concursos** (walk-forward com janela de 20) mostrou que
a distribuição **2-0-4** é a mais alinhada com os padrões históricos reais:

| Estratégia | P(4+ acertos) | Comparação com 2-0-4 |
|---|---|---|
| **2-0-4** ✅ | 0,0067% | — referência |
| 2-1-3 | 0,0063% | −6% |
| 3-0-3 | 0,0054% | −19% |
| 1-1-4 | 0,0050% | −25% |
| 4-0-2 | 0,0022% | −67% |
| 4-1-1 | 0,0010% | −85% ❌ pior opção |

**Regra:** cada jogo deve ter **2 dezenas do G1**, **0 do G2** e **4 do G3**.

---

## 4. Filtros obrigatórios por jogo

Todos os filtros abaixo devem ser verificados antes de aceitar um jogo gerado.
São baseados em análise do histórico completo de **3.004 concursos**.

### 4.1 Paridade (pares e ímpares)

| Distribuição | Frequência histórica |
|---|---|
| 3 pares / 3 ímpares | 30,8% |
| 4 pares / 2 ímpares | 24,4% |
| 2 pares / 4 ímpares | 24,1% |
| 5 pares / 1 ímpar | 9,4% |
| 1 par / 5 ímpares | 8,8% |
| Extremos (6-0 ou 0-6) | < 2% ❌ |

✅ **Aceitar:** jogos com 2, 3 ou 4 pares (cobre 79,3% do histórico).
❌ **Rejeitar:** jogos com 0, 1, 5 ou 6 pares.

### 4.2 Soma das dezenas

| Faixa de soma | Frequência histórica |
|---|---|
| Abaixo de 130 | 9,0% |
| 130 – 149 | 12,3% |
| **150 – 174** | **20,0%** |
| **175 – 199** | **23,4%** ← pico |
| **200 – 219** | **16,7%** |
| 220 – 249 | 13,8% |
| Acima de 250 | 4,7% |

✅ **Faixa ideal:** 150 a 220 (cobre 60,1% do histórico).
⚠️ **Faixa aceitável:** 130 a 249 (cobre 90,2% do histórico).
❌ **Rejeitar:** soma abaixo de 130 ou acima de 249.

### 4.3 Distribuição Baixas / Altas (01–30 / 31–60)

| Distribuição | Frequência histórica |
|---|---|
| 3 baixas / 3 altas | 33,8% |
| 2 baixas / 4 altas | 25,2% |
| 4 baixas / 2 altas | 22,5% |
| 1 baixa / 5 altas | 8,4% |
| 5 baixas / 1 alta | 8,1% |
| Extremos (6-0 ou 0-6) | ~2% ❌ |

✅ **Aceitar:** 2B/4A, 3B/3A ou 4B/2A (cobre 81,5% do histórico).
❌ **Rejeitar:** 0B/6A, 1B/5A, 5B/1A ou 6B/0A.

### 4.4 Dezenas entre 01 e 10

| Quantidade | Frequência histórica |
|---|---|
| 0 dezenas 01–10 | 29,8% |
| **1 dezena 01–10** | **44,4%** ← mais comum |
| 2 dezenas 01–10 | 21,0% |
| 3+ dezenas 01–10 | 4,8% |

✅ **Preferencial:** 1 ou 2 dezenas entre 01 e 10 por jogo (cobre 65,4%).
⚠️ **Aceitável:** 0 dezenas nessa faixa (29,8% dos casos).
❌ **Rejeitar:** 3 ou mais dezenas entre 01 e 10.

### 4.5 Pares sequenciais

| Pares consecutivos | Frequência histórica |
|---|---|
| 0 pares | 57,9% |
| 1 par | 37,9% |
| 2 pares | 4,1% |
| 3+ pares | < 0,1% |

✅ **Aceitar:** 0 ou 1 par sequencial por jogo (cobre 95,8% do histórico).
❌ **Rejeitar:** 2 ou mais pares sequenciais.

---

## 5. Filtros opcionais — contexto de memória (modo lúdico)

Os filtros abaixo não têm base matemática de previsão, mas fazem parte do
modo lúdico da estratégia e podem ser ativados opcionalmente pelo usuário.

### 5.1 Repetição do concurso anterior

Em **48% dos sorteios históricos**, ao menos 1 dezena se repete do concurso anterior.
Quando ativado, ao menos 1 dezena do jogo gerado deve estar presente no último resultado.

### 5.2 Inclusão de dezena entre 01 e 10

Quando ativado, o jogo deve obrigatoriamente incluir ao menos 1 dezena entre 01 e 10
(reforça o padrão de 70,2% dos sorteios históricos que contêm ao menos 1 número nessa faixa).

---

## 6. Checklist de validação por jogo

Antes de registrar um jogo como válido, verificar:

- [ ] Exatamente 6 dezenas distintas
- [ ] Composição 2-0-4 (G1 / G2 / G3)
- [ ] Paridade: 2, 3 ou 4 pares ✅
- [ ] Soma: entre 150 e 220 (ideal) ou 130–249 (aceitável) ✅
- [ ] Baixas/Altas: 2B/4A, 3B/3A ou 4B/2A ✅
- [ ] Dezenas 01–10: 0, 1 ou 2 ✅
- [ ] Pares sequenciais: 0 ou 1 ✅
- [ ] [Opcional] Repetição do concurso anterior: ao menos 1 dezena ✅

---

## 7. Grupos ativos — janela 2985 a 3004

> Atualizar a cada novo concurso inserido na base.

**G1 — Frequentes (20 dezenas):**
`01 · 04 · 05 · 06 · 08 · 13 · 14 · 21 · 23 · 27 · 28 · 31 · 32 · 36 · 41 · 42 · 49 · 52 · 58 · 60`

**G2 — Ausentes:**
`02 · 11 · 12 · 25 · 34 · 35 · 48`

**G3 — Intermediárias:**
`03 · 07 · 09 · 10 · 15 · 16 · 17 · 18 · 19 · 20 · 22 · 24 · 26 · 29 · 30 · 33 · 37 · 38 · 39 · 40 · 43 · 44 · 45 · 46 · 47 · 50 · 51 · 53 · 54 · 55 · 56 · 57 · 59`

**Último sorteio (concurso 3004 — 05/05/2026):**
`01 · 05 · 07 · 22 · 50 · 59`

---

## 8. Procedimento para atualização

Quando um novo resultado for registrado:

1. Identificar o concurso mais recente e definir a nova janela (últimos 20 antes do alvo).
2. Recalcular a frequência das 60 dezenas na nova janela.
3. Reclassificar G1 (Top 20), G2 (ausentes) e G3 (demais).
4. Invalidar os grupos anteriores — jogos já registrados para o concurso passado não mudam.
5. Gerar novos jogos aplicando todos os filtros da seção 4.
6. Registrar: concurso, data, grupos, jogos gerados, acertos e resultado líquido.

---

## 9. Registro histórico de apostas

| Concurso | Data | J1 | J2 | J3 | Resultado | Acertos máx. |
|---|---|---|---|---|---|---|
| 3005 | pendente | 01·09·24·36·44·53 | 05·09·37·42·47·59 | 20·23·33·46·52·57 | — | — |

---

## 10. Limites do modelo

- Nenhum filtro aumenta a probabilidade real de uma combinação específica (1 em 50.063.860).
- Os filtros eliminam combinações estatisticamente incomuns, **não selecionam combinações vencedoras**.
- O único efeito prático real é reduzir a chance de dividir o prêmio ao evitar padrões populares.
- Qualquer alteração futura na estratégia deve ser apoiada por análise do histórico completo,
  não por oscilações de poucos concursos.
