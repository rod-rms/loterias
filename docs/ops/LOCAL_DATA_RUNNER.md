# Executor local de dados (DATA-002)

Programa determinístico (sem IA) que roda no computador do product owner pelo Agendador de Tarefas do Windows, atualiza os datasets com a mesma rotina do app e publica no `main` **somente arquivos de dados**. Existe porque a CAIXA responde HTTP 403 aos IPs do GitHub Actions. O workflow `data-update.yml` continua como está; os dois são idempotentes.

Autorização e escopo: ver `DEC-028` em [`../project-management/DECISIONS.md`](../project-management/DECISIONS.md).

## O que ele pode e o que não pode tocar

| Pode | Não pode |
|---|---|
| commitar `public/data/lotofacil/results.json`, `public/data/megasena/results.json`, `public/data/status.json` em `main` (push simples, só fast-forward) | commitar qualquer outro arquivo (a guarda de caminhos aborta sem commit) |
| disparar `ledger.yml` depois de um push que trouxe concurso novo | gerar ou editar entradas do ledger; preencher concursos passados |
| `git reset --hard origin/main` e `git clean` (somente `public/data`) **dentro do clone dedicado** | operar em um repositório sem o marcador `.git/lotoatlas-runner-clone` ou fora do branch `main` |
| `npm ci` no clone dedicado quando o `package-lock.json` muda | force push, tag, release, merge, alterar workflows |

A guarda de caminhos e o marcador limitam **o que o programa faz**. Eles não são uma barreira de segurança do GitHub: a credencial usada é a do product owner, já presente na máquina.

## Atenção: o clone executa o que está em `main`

A cada execução o clone é igualado a `origin/main` e roda o código de lá (o próprio executor, o atualizador e, quando o lockfile muda, a instalação de dependências). Um merge em `main` passa a rodar neste computador sem outro passo. É mais um motivo para só fazer merge com revisão.

## Uma execução

1. Se existir o arquivo `STOP` (abaixo), registra no log e sai.
2. Repete um disparo do ledger que tenha ficado pendente.
3. `git fetch`, `git reset --hard origin/main`; `npm ci` se necessário.
4. `npm run data:update` e `npm run data:validate`. Se qualquer um falhar (inclusive uma só modalidade), nada é publicado.
5. Guarda de caminhos: só modificações dos três arquivos.
6. Sem mudança: termina. Com mudança: commit `data: update lottery datasets (local runner)` com autor `loterias-local-runner`, e `git push origin HEAD:main`. Se o push for rejeitado, recomeça uma vez a partir do `main` novo; depois desiste.
7. Se entrou concurso novo, `gh workflow run ledger.yml`.

**Batimento diário:** a primeira execução de cada dia (BRT) que encontra `lastCheckedAt` de dia anterior grava a verificação mesmo sem concurso novo (`ALLOW_CHECKED_ONLY_STATUS_WRITE=true`). As demais não criam commit só de status.

## Agenda

Todos os dias às 07:00, 12:00, 16:00, 22:15 e 23:15 (horário local, que deve ser BRT; o instalador confere). Execução perdida roda assim que possível; "acordar o computador" fica desligado; só roda com rede disponível e **com o usuário conectado** ao Windows. Pode aparecer rapidamente uma janela de console no início.

## Instalar

Pré-requisitos: Node 22 ou mais novo, Git com credencial de push funcionando, `gh` autenticado.

```powershell
git clone https://github.com/rod-rms/loterias.git D:\Apps\Loterias-updater   # se ainda não existir
cd D:\Apps\Loterias-updater
powershell -ExecutionPolicy Bypass -File scripts\ops\install-local-runner.ps1 -WhatIf
powershell -ExecutionPolicy Bypass -File scripts\ops\install-local-runner.ps1
```

O instalador recusa um clone com outros branches, arquivos soltos ou commits locais, e **não executa** a tarefa.

> **`D:\Apps\Loterias-updater` é exclusivo do executor: nunca faça checkout de outro branch ali, nem desenvolva ou edite documentação nele.** Ele deve ficar sempre em `main`. Trabalho de documentação e desenvolvimento vai em `D:\Apps\Loterias`. Se o clone estiver fora de `main`, o executor recusa rodar (`refusing to touch ... not "main"`) e **não avisa ninguém** — em 2026-12-07/08 isso parou as atualizações por ~24 h. Para corrigir: `git switch main` no clone e confirmar com `git status`.

Ensaio sem publicar (não faz commit, push nem disparo):

```powershell
node scripts\ops\local-data-runner.mjs --dry-run
```

Execução imediata pela tarefa: `Start-ScheduledTask -TaskName "LotoAtlas Local Data Runner"`.

## Parar e remover

- **Desligar sem desinstalar:** crie o arquivo `%LOCALAPPDATA%\LotoAtlasRunner\STOP`. Apague-o para religar.
- **Desinstalar:** `powershell -ExecutionPolicy Bypass -File scripts\ops\install-local-runner.ps1 -Uninstall`. O clone e os logs ficam; apague-os manualmente se quiser.

## Logs e falhas

- Logs em `%LOCALAPPDATA%\LotoAtlasRunner\logs\AAAA-MM-DD.log` (data BRT), mantidos por 30 dias.
- Qualquer falha termina com código diferente de zero, visível em "Resultado da Última Execução" no Agendador de Tarefas.
- **O executor não envia aviso por conta própria.** O aviso vem do vigia independente `data-watchdog.yml` (`DATA-003`, `DEC-030`), que roda no GitHub a cada 3 h aproximadamente (o GitHub atrasa execuções agendadas, às vezes 2 a 4 h): se uma modalidade fica mais de 30 h sem `lastCheckedAt` novo no `status.json` publicado **e** houve sorteio esperado desde então (Lotofácil seg–sáb, Mega-Sena ter/qui/sáb; um domingo normal não alerta), abre uma issue com o rótulo `data-watchdog`, atribuída e com menção a `rod-rms` (nova menção no máximo a cada 24 h) e a fecha com "Recuperado" quando aparece verificação nova. Ensaio sem efeito real: Actions → "Data freshness watchdog" → Run workflow com `dry_run` marcado (opcional: `now_override`). Se já houver menção recente numa issue `data-update-failure`, o vigia não avisa de novo (e nunca escreve nessas issues). **Estado:** o vigia só passa a rodar depois do merge; antes disso, vale a descrição das Limitações abaixo.
- `run.lock` impede duas execuções simultâneas; um lock com mais de 1 h é descartado.
- `ledger-dispatch-pending` na mesma pasta indica um disparo do ledger ainda devido.

## Limitações conhecidas

- **O que o vigia (`DATA-003`) não cobre:** (1) ele só vê que **nenhuma verificação nova chegou** ao `status.json` publicado, não o motivo (executor, Actions, fonte, rede); (2) o calendário não conhece feriados nem mudanças da CAIXA, e um resultado só de domingo é visto no sorteio esperado seguinte; (3) o atraso do GitHub (2 a 4 h, às vezes execuções puladas) soma-se às 30 h; (4) depende do próprio GitHub Actions e do repositório estar ativo (o GitHub desativa agendas de repositórios parados por 60 dias); (5) o aviso chega pela notificação de issue do GitHub, sem push/SMS; (6) **não** faz o executor voltar a `main` (opção D não implementada): uma pasta do executor fora de `main` continua sendo recusada, e só será percebida pelo vigia depois de 30 h.
- Depende do computador ligado, conectado e com o usuário logado. Se ficar desligado entre o resultado e o corte (60 minutos antes do sorteio estimado), o concurso seguinte fica sem entrada no ledger, sem recuperação posterior (`DEC-026`).
- **Questão em aberto (ledger):** dentro do GitHub Actions a verificação ao vivo na CAIXA (protocolo, §3, regra 3, "melhor esforço") recebe 403 e é ignorada. A proteção contra olhar o futuro fica sendo a base em `alvo − 1` e o horário de corte, que é uma estimativa. Este executor não altera isso; a decisão é do product owner.
- O aviso de sorteio atrasado (`overdue`) aparece apenas no log do executor; ele não abre issue.
