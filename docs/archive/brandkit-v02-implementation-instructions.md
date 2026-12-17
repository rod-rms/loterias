> **HISTÓRICO — não é fonte de verdade.** Documento arquivado em 2026-11-21 por decisão do product owner. Pode estar desatualizado ou superado (ver DECISIONS.md, ROADMAP.md e o Brand Kit v1, DEC-027). Não use como especificação.

# Instruções — LotoAtlas: Brand Kit v0.2 + Implementação no App

Duas sessões separadas. Bloco 1 vai para a sessão que cuida do Brand Kit. Bloco 2 vai para a sessão que cuida do código do app (`D:\Apps\Loterias`). O Bloco 2 depende dos arquivos que o Bloco 1 vai gerar.

---

## BLOCO 1 — Para a sessão do Brand Kit

**Contexto**: existe um Brand Kit v0.1 aprovado em `D:\Apps\Loterias\docs\global\LotoAtlas_BrandKit_v0.1\LotoAtlas_BrandKit_v0.1`, com guidelines completos (estratégia de marca, sistema de cores, tipografia, tom de voz, aplicação em UI), tokens (`design-tokens/colors.json`, `tokens.css`, `typography.json`) e logos em SVG/PNG (símbolo "rede + trevo", wordmark "LotoAtlas"). O símbolo, o nome, a tagline ("Organize. Analise. Confira.") e a estratégia de marca (arquétipo Sábio/Explorador, pilares Clareza/Método/Controle/Responsabilidade) estão aprovados e **não devem mudar**.

**O que precisa mudar — paleta e aplicação, não identidade**: o v0.1 foi desenhado para fundo claro (`atlas-offwhite #F7F9FC`) com três cores de destaque coexistindo (violet, blue, teal) mais o verde do trevo. Isso funciona bem no brandboard institucional, mas ao aplicar num app de dashboard analítico (tela escura, densa em números, uso prolongado) gera dois problemas: (1) o roxo-azul-degradê sobre fundo claro é uma linguagem visual saturada no mercado de SaaS/fintech, pouco diferenciada; (2) usar violet + blue + teal simultaneamente como cores de interface ativa viola a própria diretriz 07 do kit ("uma cor de ação por contexto... evitar interface arco-íris").

**Peça à sessão do Brand Kit para produzir uma v0.2 com estas mudanças específicas**, preservando todo o resto do v0.1:

1. **Modo escuro como superfície primária do produto** (não como variante secundária). `Atlas Ink (#101729)` já existe no kit — promovê-lo a cor de fundo principal da UI do app (hoje ele é só "fundo escuro para o brandboard/logo reverso"). Definir uma segunda camada de superfície um pouco mais clara que Atlas Ink para cards (ex.: algo entre `#101729` e `#1D2740`, ou usar o próprio `atlas-ink-2 #1D2740` que já existe). O texto principal passa a ser branco/off-white sobre esse fundo escuro. Manter o modo claro documentado como alternativa (para telas institucionais, apresentações, ou um eventual toggle de tema), mas o app abre em escuro por padrão.

2. **Uma única cor de ação na UI**: escolher **Atlas Violet (`#6D3CFF`)** como a única cor de destaque funcional em botões primários, links, seleção ativa, foco. Atlas Blue e Atlas Teal deixam de aparecer como cor de interface ativa e ficam reservados para: (a) o símbolo da marca, (b) badges/indicadores de modalidade (ex.: um selo discreto "Mega-Sena" pode usar blue, mas nunca um CTA), (c) gráficos/visualizações de dados onde múltiplas cores servem para diferenciar séries. Luck Green continua restrito a confirmação factual (ex.: "carteira salva", "dado atualizado"), nunca como cor dominante — isso já está certo no v0.1, só reforçar.

3. **Acrescentar uma família tipográfica monoespaçada para dados numéricos**: o v0.1 define só Inter. Adicionar uma mono (recomendo JetBrains Mono ou IBM Plex Mono, ambas com licença livre e boa presença no Google Fonts) como `--la-font-mono`, reservada exclusivamente para: dezenas sorteadas/selecionadas, contadores, valores monetários, IDs de concurso, timestamps. Inter continua sendo a família de todo o resto (títulos, corpo, labels). Isso não substitui nada do v0.1, é um token novo.

4. **Recalcular contraste de acessibilidade para o novo par fundo-escuro/violet**: o v0.1 já tem uma tabela de contraste (guidelines/03_COLOR_SYSTEM.md) mas ela assume fundos claros. Pedir que a v0.2 adicione as razões de contraste para: Atlas Violet Light sobre Atlas Ink, White sobre Atlas Ink, Atlas Violet sobre Atlas Ink — para garantir que texto e botões no tema escuro atendam WCAG AA (mínimo 4.5:1 para texto normal, 3:1 para texto grande/UI).

5. **Entregáveis esperados da v0.2** (mesma estrutura de pastas do v0.1, para não quebrar nada que já usa o v0.1):
   - `design-tokens/colors.json` e `tokens.css` atualizados com: `--la-bg-primary`, `--la-bg-surface` (cards), `--la-action` (= violet), `--la-font-mono`, mantendo todos os tokens antigos intactos (nada é removido, só adicionado/reorganizado por papel semântico além do nome da cor crua).
   - `guidelines/03_COLOR_SYSTEM.md` atualizado com a nova tabela de contraste e a orientação "uma cor de ação" explicitada com exemplos.
   - `guidelines/04_TYPOGRAPHY.md` atualizado com a família mono e onde usá-la.
   - Se possível, um novo preview (`preview/lotoatlas-brandboard-dark.png` ou similar) mostrando o brandboard já no tema escuro proposto, para validação visual rápida antes de ir para o código.
   - Versionar como `LotoAtlas_BrandKit_v0.2` (pasta nova, não sobrescrever o v0.1 — o v0.1 fica como registro histórico da aprovação de marca).

**Não mexer em**: símbolo (rede + trevo), wordmark, nome, tagline, arquétipos, pilares de marca, tom de voz, guidelines de 08 a 14 (social, ícone de app/favicon, naming/governança, checklist de ativos, personas, mensagens, monetização/co-branding) — nada disso muda com a paleta.

---

## BLOCO 2 — Para a sessão de código do app (D:\Apps\Loterias)

**Contexto**: o app atual (React 18 + Vite + TypeScript + Tailwind) não tem identidade visual — usa paleta cinza padrão do Tailwind (`slate-*`), sem logo, sem favicon, sem fonte customizada, sem dark mode. Vamos aplicar a identidade **LotoAtlas** (ver Brand Kit em `docs/global/LotoAtlas_BrandKit_v0.1/` — ou v0.2 se já disponível nessa pasta com o mesmo nome incrementado).

**Antes de tocar em código**, ler nesta ordem:
1. `docs/global/LotoAtlas_BrandKit_v0.2/design-tokens/colors.json` e `tokens.css` (ou v0.1 se a v0.2 ainda não existir)
2. `docs/global/LotoAtlas_BrandKit_v0.2/guidelines/03_COLOR_SYSTEM.md`, `04_TYPOGRAPHY.md`, `07_UI_BRAND_APPLICATION.md`
3. `logos/svg/` — usar SVG, não PNG, sempre que o contexto permitir (favicon pode usar os PNGs pré-gerados em `logos/png/lotoatlas-favicon-*.png` e `logos/png/lotoatlas-app-icon-*.png`, que já vêm nos tamanhos padrão de mercado)

**Passo a passo de implementação**:

1. **Tailwind config** (`tailwind.config.js`): trazer os tokens de cor do Brand Kit para dentro do `theme.extend.colors`, com nomes semânticos (ex.: `brand.action`, `brand.bg`, `brand.surface`, `brand.ink`, `brand.violet`, `brand.blue`, `brand.teal`, `brand.luck`) em vez de usar os hex direto espalhados pelo código. Manter as paletas `lotofacil` e `megasena` já existentes — elas continuam servindo para identificar modalidade, conforme a diretriz do kit ("cores de modalidade são identificadores locais, nunca substituem a identidade LotoAtlas"). Adicionar `fontFamily: { sans: ['Inter', ...], mono: ['"JetBrains Mono"', 'ui-monospace', ...] }` (ou a mono escolhida pelo Brand Kit).

2. **Fonte**: importar Inter + a mono via `@import` no `src/index.css` ou via `<link>` no `index.html` apontando para Google Fonts (mais simples e já é o padrão usado pelo mockup). Aplicar `font-mono` especificamente nos componentes que exibem dezenas/números (`NumberChip`, `MetricCard`, valores monetários em `QuantityBudgetInput`/orçamento) — não trocar a fonte do app inteiro para mono, só números.

3. **Dark mode**: configurar `darkMode: 'class'` no Tailwind e aplicar a classe no `<html>` (pode ser fixo por enquanto, sem toggle, já que o produto abre em escuro por padrão segundo o Brand Kit v0.2). Definir `bg-brand-bg text-white` (ou tokens equivalentes) no elemento raiz do `AppShell.tsx`. Trocar todos os `bg-slate-50`, `bg-white`, `text-slate-900`, `border-slate-200` etc. pelos tokens de marca correspondentes — isso vai tocar os ~25 componentes em `src/shared/components/`. Fazer incrementalmente, começando pelo `AppShell.tsx` (header/footer) e pelas páginas (`Home.tsx`, `GerarPage.tsx`) antes dos componentes menores.

4. **Logo**: substituir o `<span>LotoAtlas</span>` textual do `AppShell.tsx` pelo SVG real (`logos/svg/lotoatlas-logo-horizontal.svg` para telas maiores, ou o símbolo sozinho `lotoatlas-symbol-color.svg` em contextos compactos/mobile). Copiar o SVG para `src/assets/` (criar a pasta se não existir) e importá-lo como componente ou via `<img>`. Adicionar o favicon: copiar `logos/png/lotoatlas-favicon-32.png`, `-16.png`, `.ico` e os `app-icon-*` para `public/` e referenciar no `index.html` (`<link rel="icon">`, `<link rel="apple-touch-icon">`).

5. **Botão/ação primária**: qualquer componente com cor de ação (botões "Gerar carteira", toggles ativos, links) usa a cor de ação única do Brand Kit v0.2 (`brand.action`, Atlas Violet). Não usar blue/teal como cor de botão — só como acento em badges de modalidade ou gráficos, conforme a diretriz "uma cor de ação por contexto".

6. **Não existe ainda um design system de componentes genéricos** (Button, Card, Modal, Input) — hoje cada componente estiliza ad-hoc com classes Tailwind. Recomendo criar esses 3-4 primitivos em `src/shared/components/ui/` como parte dessa reforma, para centralizar a aplicação da marca em vez de repetir classes em 25 arquivos. Isso é opcional para o "banho de loja" funcionar, mas evita que a próxima mudança de marca precise tocar tudo de novo.

7. **Error handling que já foi identificado como gap** (não é escopo desta tarefa de UI, mas fica registrado): ao mexer no `AppShell.tsx`/roteador para aplicar o novo tema, aproveitar para adicionar um Error Boundary genérico no nível do `RouterProvider` — hoje uma exceção não tratada derruba a árvore inteira para tela branca, o que ficaria pior visualmente com o fundo escuro (branco puro no meio do app escuro é um contraste ruim de UX).

8. **Testar responsividade mobile** depois da troca de tema — a reclamação original era "ok no PC, horrível no mobile". Cards com `grid-template-columns` fixo (ex.: os stat cards e strategy cards do mockup usam grid de 2-4 colunas) precisam de breakpoint para colapsar em coluna única abaixo de `sm`. Isso vale tanto para o layout novo quanto para os componentes existentes.

**Referência visual**: existe um mockup publicado (Home + tela de Gerar) na direção "terminal quant" que já usa fundo escuro + acento único + mono para números — pode servir de referência de composição, mas as cores exatas nele eram placeholder (âmbar) e devem ser substituídas pelos tokens reais do Brand Kit v0.2 (violet).
