/**
 * DATA-003 (option C): independent watchdog for the published dataset freshness.
 * Called from .github/workflows/data-watchdog.yml via actions/github-script.
 *
 * It reads the PUBLISHED public/data/status.json (default branch) and raises an alert when a modality has gone
 * more than STALE_AFTER_MS without a fresh `lastCheckedAt` AND a draw was expected since that check (draw
 * calendar below), so a normal Sunday (no Lotofácil/Mega-Sena draw) never alerts by itself.
 *
 * Rules (decided by the product owner on 2026-12-17):
 * - Own label `data-watchdog` and own issue. It NEVER comments on, edits or closes a `data-update-failure` issue
 *   (those belong to data-update.yml; issue #58 is deliberately left alone). It only READS them, to avoid pinging
 *   twice: if an open `data-update-failure` issue mentioned the owner in the last 24 h, the watchdog stays quiet.
 * - The assignee and the mention happen when the issue is created, then at most once per 24 h while stale.
 * - When fresh again, a "recovered" comment is posted and the watchdog's own issue is closed.
 * - dryRun: reads only. No label, issue, comment or close is ever written.
 * - Permissions needed: issues:write + contents:read. No secrets, no push.
 *
 * This detects "no fresh check was published"; it cannot say WHY (runner, Actions, source, network).
 */

const WATCHDOG_LABEL = "data-watchdog";
const UPDATER_LABEL = "data-update-failure";
const WATCHDOG_MARKER = "<!-- data-watchdog -->";
const WATCHDOG_MENTION_MARKER = "<!-- data-watchdog-mention -->";
const UPDATER_MENTION_MARKER = "<!-- data-update-mention -->"; // written by data-update.yml; read-only here
const NOTIFY_LOGIN = "rod-rms";
const WATCHDOG_TITLE = "[Data] Nenhuma verificação recente dos dados publicada";
const STALE_AFTER_MS = 30 * 60 * 60 * 1000;
const MENTION_INTERVAL_MS = 24 * 60 * 60 * 1000;
const MODALITY_NAMES = { lotofacil: "Lotofácil", megasena: "Mega-Sena" };

// Draw calendar (day of week in BRT, 0 = Sunday). Holidays and calendar changes by CAIXA are NOT modelled.
const DRAW_DAYS = { lotofacil: [1, 2, 3, 4, 5, 6], megasena: [2, 4, 6] };
// A draw "has happened" for the watchdog at 22:00 BRT of its day (draws are in the evening; BRT = UTC-3).
const DRAW_DONE_HOUR_BRT = 22;
const BRT_OFFSET_MS = 3 * 60 * 60 * 1000;

function formatBrt(ms) {
  const pad = (n) => String(n).padStart(2, "0");
  const b = new Date(ms - BRT_OFFSET_MS);
  return `${pad(b.getUTCDate())}/${pad(b.getUTCMonth() + 1)}/${b.getUTCFullYear()} ${pad(b.getUTCHours())}:${pad(b.getUTCMinutes())}`;
}

/**
 * The first expected draw (as a UTC ms "draw done" instant) of `modality` that happened after `lastCheckedMs`
 * and no later than `nowMs`, or null when none did (e.g. a normal Sunday).
 */
function expectedDrawSince(modality, lastCheckedMs, nowMs) {
  const days = DRAW_DAYS[modality] ?? [];
  const startDay = Math.floor((lastCheckedMs - BRT_OFFSET_MS) / 86400000); // BRT calendar day index
  const endDay = Math.floor((nowMs - BRT_OFFSET_MS) / 86400000);
  for (let day = startDay; day <= endDay; day += 1) {
    const dow = new Date(day * 86400000).getUTCDay();
    if (!days.includes(dow)) continue;
    const doneMs = day * 86400000 + DRAW_DONE_HOUR_BRT * 3600000 + BRT_OFFSET_MS;
    if (doneMs > lastCheckedMs && doneMs <= nowMs) return doneMs;
  }
  return null;
}

/** Pure decision. status = parsed status.json. Never throws on bad data: reports `unreadable` per modality. */
function evaluate(status, nowMs) {
  const modalities = Object.keys(DRAW_DAYS).map((modality) => {
    const raw = status && status[modality] ? status[modality].lastCheckedAt : undefined;
    const lastCheckedMs = typeof raw === "string" ? Date.parse(raw) : NaN;
    if (!Number.isFinite(lastCheckedMs)) return { modality, verdict: "unreadable", lastCheckedAt: raw ?? null };
    const ageMs = nowMs - lastCheckedMs;
    if (ageMs <= STALE_AFTER_MS) return { modality, verdict: "fresh", lastCheckedAt: raw, lastCheckedMs, ageMs };
    const drawMs = expectedDrawSince(modality, lastCheckedMs, nowMs);
    if (drawMs === null) return { modality, verdict: "quiet-no-draw", lastCheckedAt: raw, lastCheckedMs, ageMs };
    return { modality, verdict: "stale", lastCheckedAt: raw, lastCheckedMs, ageMs, drawMs };
  });
  return {
    modalities,
    stale: modalities.filter((m) => m.verdict === "stale"),
    unreadable: modalities.filter((m) => m.verdict === "unreadable"),
  };
}

const hours = (ms) => Math.floor(ms / 3600000);

function buildBody({ stale, runUrl, nowMs }) {
  const lines = stale.map(
    (m) =>
      `- **${MODALITY_NAMES[m.modality]}**: última verificação publicada em ${formatBrt(m.lastCheckedMs)} (BRT), há ${hours(m.ageMs)} h; ` +
      `houve sorteio esperado depois disso (${formatBrt(m.drawMs)} BRT, pelo calendário Lotofácil seg–sáb, Mega-Sena ter/qui/sáb).`,
  );
  return [
    WATCHDOG_MARKER,
    "**Os dados publicados não têm uma verificação recente (mais de 30 h).**",
    "",
    ...lines,
    "",
    "Isto só indica que nenhuma verificação nova chegou ao `status.json` publicado; não diz o motivo. Pode ser o executor local (computador desligado, sem rede, pasta fora de `main`), o GitHub Actions ou a fonte oficial. Veja `docs/ops/LOCAL_DATA_RUNNER.md` (diagnóstico) e a aba Actions.",
    "",
    "O calendário usado não conhece feriados nem mudanças da CAIXA. O último dataset validado continua sendo servido pelo app.",
    "",
    `- Execução do vigia: ${runUrl}`,
    `- Horário (UTC): ${new Date(nowMs).toISOString()}`,
    "",
    "Esta issue fecha sozinha quando uma verificação nova aparecer. Novas menções: no máximo uma a cada 24 h.",
  ].join("\n");
}

async function listAll(github, args) {
  return typeof github.paginate === "function"
    ? github.paginate(github.rest.issues.listComments, args)
    : (await github.rest.issues.listComments(args)).data;
}

function mentionTimes(items, marker) {
  return items.filter((i) => typeof i.body === "string" && i.body.includes(marker)).map((i) => Date.parse(i.created_at));
}

async function ensureLabelExists(github, owner, repo) {
  try {
    await github.rest.issues.getLabel({ owner, repo, name: WATCHDOG_LABEL });
  } catch (getError) {
    if (getError.status !== 404) throw getError;
    try {
      await github.rest.issues.createLabel({
        owner,
        repo,
        name: WATCHDOG_LABEL,
        color: "fbca04",
        description: "Vigia independente da frescura dos dados (criada/gerenciada por data-watchdog.yml)",
      });
    } catch (createError) {
      if (createError.status !== 422) throw createError; // a concurrent run created it
    }
  }
}

/**
 * @returns {Promise<{ action: string, evaluation: object, dryRun: boolean }>}
 * action: none-fresh | none-quiet | created | commented | skipped-recent-mention | skipped-updater-mentioned |
 *         recovered | unreadable | would-* (dry run: the action that WOULD have happened)
 */
async function watchdog({ github, context, now = new Date(), dryRun = false, log = () => {} }) {
  const { owner, repo } = context.repo;
  const nowMs = now.getTime();
  const runUrl = `${context.serverUrl}/${owner}/${repo}/actions/runs/${context.runId}`;
  const WRITES = ["created", "commented", "recovered"];
  const done = (action, evaluation) => ({ action: dryRun && WRITES.includes(action) ? `would-${action}` : action, evaluation, dryRun });

  // Published status.json on the default branch (not this run's workspace).
  const { data: file } = await github.rest.repos.getContent({ owner, repo, path: "public/data/status.json" });
  let status;
  try {
    status = JSON.parse(Buffer.from(file.content, "base64").toString("utf8"));
  } catch (error) {
    log(`status.json is not valid JSON: ${error.message}`);
    return done("unreadable", { modalities: [], stale: [], unreadable: [{ modality: "status.json" }] });
  }
  const evaluation = evaluate(status, nowMs);
  if (evaluation.unreadable.length > 0) return done("unreadable", evaluation);

  const { data: ownOpen } = await github.rest.issues.listForRepo({ owner, repo, state: "open", labels: WATCHDOG_LABEL });

  if (evaluation.stale.length === 0) {
    if (ownOpen.length === 0) return done(evaluation.modalities.some((m) => m.verdict === "quiet-no-draw") ? "none-quiet" : "none-fresh", evaluation);
    if (!dryRun) {
      for (const issue of ownOpen) {
        await github.rest.issues.createComment({
          owner,
          repo,
          issue_number: issue.number,
          body: `Recuperado: há uma verificação nova nos dados publicados.\n\n- Execução do vigia: ${runUrl}\n- Horário (UTC): ${new Date(nowMs).toISOString()}`,
        });
        await github.rest.issues.update({ owner, repo, issue_number: issue.number, state: "closed" });
      }
    }
    return done("recovered", evaluation);
  }

  // Stale. Dedupe against the existing updater alert: READ ONLY; never comment on/edit those issues.
  const { data: updaterOpen } = await github.rest.issues.listForRepo({ owner, repo, state: "open", labels: UPDATER_LABEL });
  for (const issue of updaterOpen) {
    const comments = await listAll(github, { owner, repo, issue_number: issue.number, per_page: 100 });
    const last = Math.max(0, ...mentionTimes([issue, ...comments], UPDATER_MENTION_MARKER));
    if (last > 0 && nowMs - last < MENTION_INTERVAL_MS) return done("skipped-updater-mentioned", evaluation);
  }

  const body = buildBody({ stale: evaluation.stale, runUrl, nowMs });
  if (ownOpen.length === 0) {
    if (!dryRun) {
      await ensureLabelExists(github, owner, repo);
      await github.rest.issues.create({
        owner,
        repo,
        title: WATCHDOG_TITLE,
        body: `${body}\n\n${WATCHDOG_MENTION_MARKER}\n@${NOTIFY_LOGIN}`,
        labels: [WATCHDOG_LABEL],
        assignees: [NOTIFY_LOGIN],
      });
    }
    return done("created", evaluation);
  }

  const issue = ownOpen[0];
  const comments = await listAll(github, { owner, repo, issue_number: issue.number, per_page: 100 });
  const last = Math.max(0, ...mentionTimes([issue, ...comments], WATCHDOG_MENTION_MARKER));
  if (last > 0 && nowMs - last < MENTION_INTERVAL_MS) return done("skipped-recent-mention", evaluation);
  if (!dryRun) {
    await github.rest.issues.createComment({
      owner,
      repo,
      issue_number: issue.number,
      body: `${WATCHDOG_MENTION_MARKER}\n@${NOTIFY_LOGIN} continua sem verificação nova.\n\n${body}`,
    });
  }
  return done("commented", evaluation);
}

module.exports = watchdog;
module.exports.evaluate = evaluate;
module.exports.expectedDrawSince = expectedDrawSince;
module.exports.buildBody = buildBody;
module.exports.formatBrt = formatBrt;
module.exports.LABEL = WATCHDOG_LABEL;
module.exports.UPDATER_LABEL = UPDATER_LABEL;
module.exports.STALE_AFTER_MS = STALE_AFTER_MS;
module.exports.DRAW_DAYS = DRAW_DAYS;
