<script lang="ts">
  import { onMount } from 'svelte';
  import type { Obligacion, Perfil } from '../../data/models';
  import { buildInicioSummary, type InicioItem } from '../../app/inicio';
  import { buildMonthSummary, type MonthSummary } from '../../app/inicioMes';
  import { showBackupAlert } from '../../app/inicioRespaldo';
  import { formatDate } from '../../app/format';
  import type { NotificationPermissionState } from '../../app/notificationPermission';
  import { monthKeyOf } from '../../app/registro';
  import { newMovementPath } from '../../app/registroRoutes';
  import { backupState } from '../../app/respaldo';
  import { localISODate, monthName, parseISODate } from '../../domain/dates';
  import { formatCup } from '../../domain/money';
  import { findTributo } from '../../domain/tributos.catalog';
  import { inicio as t, daysText, overdueText } from '../../i18n/inicio';
  import { inicioRespaldo } from '../../i18n/inicioRespaldo';
  import { loadNotificationPermission } from '../../stores/ajustes';
  import { listMovementsByMonth } from '../../stores/movimientos';
  import { listObligations } from '../../stores/obligaciones';
  import { errorMessage } from '../../stores/perfil.svelte';
  import { loadBackupReminder, loadLastBackup } from '../../stores/respaldo';
  import Card from '../../ui/Card.svelte';
  import Chip from '../../ui/Chip.svelte';
  import Icon from '../../ui/Icon.svelte';
  import type { IconName, Tone } from '../../ui/types';

  let { perfil }: { perfil: Perfil } = $props();

  let obligaciones = $state<Obligacion[]>([]);
  let permiso = $state<NotificationPermissionState>('unknown');
  let month = $state<MonthSummary | null>(null);
  let monthError = $state<string | null>(null);
  let backupAlert = $state<string | null>(null);
  let loading = $state(true);
  let error = $state<string | null>(null);
  const today = localISODate(new Date());
  const start = parseISODate(today)!;
  const monthLabel = `${monthName(start.month)} ${start.year}`;

  const summary = $derived(buildInicioSummary(obligaciones, today));

  // Visual look of each urgency level. Colors never carry the meaning alone: the chip has text and icon.
  const urgencyLook: Record<InicioItem['urgencia'], { tone: Tone; icon: IconName }> = {
    vencida: { tone: 'danger', icon: 'error' },
    urgente: { tone: 'danger', icon: 'error' },
    pronto: { tone: 'warn', icon: 'warning' },
    tranquila: { tone: 'ok', icon: 'clock' },
  };

  // The month summary loads on its own: if it fails, the obligations still show.
  async function loadMonth(): Promise<void> {
    try {
      month = buildMonthSummary(await listMovementsByMonth(monthKeyOf(today)));
    } catch (e) {
      monthError = errorMessage(e);
    }
  }

  // The backup alert is optional: a read error just hides it.
  async function loadBackupAlert(): Promise<void> {
    try {
      const [last, reminderOn] = await Promise.all([loadLastBackup(), loadBackupReminder()]);
      const state = backupState(last, today);
      backupAlert = showBackupAlert(state, reminderOn) ? inicioRespaldo.text(state) : null;
    } catch {
      backupAlert = null;
    }
  }

  onMount(async () => {
    void loadMonth();
    void loadBackupAlert();
    try {
      obligaciones = await listObligations({ estado: 'pendiente' });
    } catch (e) {
      error = errorMessage(e);
    } finally {
      loading = false;
    }
    try {
      permiso = await loadNotificationPermission();
    } catch {
      // The permission alert is optional: ignore read errors.
    }
  });

  function tributoName(code: string): string {
    return findTributo(code)?.shortName ?? code;
  }

  function amountText(o: Obligacion): string {
    if (o.importeOficial !== undefined) return `${formatCup(o.importeOficial)} · ${t.officialAmount}`;
    if (o.importeEstimado !== undefined) return `~ ${formatCup(o.importeEstimado)} · ${t.estimatedAmount}`;
    return t.amountUnknown;
  }

  const href = (item: InicioItem): string => `#/obligaciones/${item.obligacion.id}`;
</script>

{#snippet row(item: InicioItem, featured: boolean = false)}
  {@const look = urgencyLook[item.urgencia]}
  <Card href={href(item)} highlight={featured} tone={item.urgencia === 'vencida' ? 'danger' : undefined}>
    {#if featured}<span class="eyebrow">{t.nextTitle}</span>{/if}
    <div class="top">
      <div class="who">
        <strong class="name">{tributoName(item.obligacion.tributoCodigo)}</strong>
        <span class="muted num">{item.obligacion.periodoEtiqueta}</span>
      </div>
      <Chip tone={look.tone} icon={look.icon} label={t.urgency[item.urgencia]} />
    </div>
    <div class="foot">
      <span class="muted num">{formatDate(item.obligacion.vence)} · {daysText(item.dias)}</span>
      <span class="amount num">{amountText(item.obligacion)}</span>
    </div>
  </Card>
{/snippet}

<section class="page">
  <header>
    <h2>{t.greeting(perfil.nombreVisible)}</h2>
    <a class="btn ghost" href="#/ajustes">{t.settings}</a>
  </header>

  {#if loading}
    <p>{t.loading}</p>
  {:else if error}
    <p role="alert">{t.loadError}: {error}</p>
  {:else}
    {#if summary.overdue.length > 0 || permiso === 'denied' || backupAlert !== null}
      <div class="alerts" role="status" aria-label={t.alertsTitle}>
        {#if summary.overdue.length > 0}
          <div class="alert danger">
            <Icon name="error" />
            <span>{overdueText(summary.overdue.length)}</span>
          </div>
        {/if}
        {#if permiso === 'denied'}
          <div class="alert warn">
            <Icon name="warning" />
            <span>{t.notificationsDenied} <a href="#/ajustes/notificaciones">{t.notificationsFix}</a></span>
          </div>
        {/if}
        {#if backupAlert !== null}
          <div class="alert">
            <Icon name="info" />
            <span>{backupAlert} <a class="plain" href="#/ajustes/respaldo">{inicioRespaldo.link}</a></span>
          </div>
        {/if}
      </div>
    {/if}

    {#if summary.next}
      {@render row(summary.next, true)}
    {:else}
      <div class="block">
        <h3>{t.nextTitle}</h3>
        <p class="muted">{t.nextNone}</p>
      </div>
    {/if}

    <Card>
      <h3>{t.month.title(monthLabel)}</h3>
      {#if monthError}
        <p role="alert">{t.month.loadError}: {monthError}</p>
      {:else if month === null}
        <p>{t.loading}</p>
      {:else}
        <dl class="totals">
          <div>
            <dt>{t.month.income}</dt>
            <dd class="num">{formatCup(month.ingresos)}</dd>
          </div>
          <div>
            <dt>{t.month.expenses}</dt>
            <dd class="num">{formatCup(month.gastos)}</dd>
          </div>
          <div class="tax">
            <dt>{t.month.tax}</dt>
            <dd class="num">{formatCup(month.impuesto)}</dd>
          </div>
        </dl>
        <p class="muted small">{t.month.taxHint}</p>
      {/if}
    </Card>

    <div class="actions">
      <a class="btn primary" href={'#' + newMovementPath('ingreso')}>{t.month.addIncome}</a>
      <a class="btn" href={'#' + newMovementPath('gasto')}>{t.month.addExpense}</a>
    </div>

    {#if summary.overdue.length > 0}
      <div class="block">
        <h3 class="danger-title">{t.overdueTitle}</h3>
        <div class="list">
          {#each summary.overdue as item (item.obligacion.id)}
            {@render row(item)}
          {/each}
        </div>
      </div>
    {/if}

    <div class="block">
      <h3>{t.upcomingTitle}</h3>
      {#if summary.upcoming.length === 0}
        <p class="muted">{t.upcomingNone}</p>
      {:else}
        <div class="list">
          {#each summary.upcoming as item (item.obligacion.id)}
            {@render row(item)}
          {/each}
        </div>
      {/if}
    </div>

    <div class="actions">
      <a class="btn link" href="#/registro">{t.month.seeRegistro}</a>
      <a class="btn link" href="#/calculadora">{t.month.seeCalculadora}</a>
    </div>

    <p class="note">
      <Icon name="info" size={18} />
      <span>{t.disclaimer}</span>
    </p>
  {/if}
</section>

<style>
  .page {
    display: flex;
    flex-direction: column;
    gap: var(--sp-lg);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sp-sm);
  }
  h2 {
    margin: 0;
    font-size: 24px;
    line-height: 32px;
    font-weight: 700;
    letter-spacing: -0.25px;
  }
  h3 {
    margin: 0;
    font-size: 18px;
    line-height: 24px;
    font-weight: 600;
  }
  .danger-title {
    color: var(--danger);
  }
  .block {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
  }
  .muted {
    color: var(--muted);
  }
  .small {
    margin: 0;
    font-size: 14px;
    line-height: 20px;
  }

  /* Alerts */
  .alerts {
    display: flex;
    flex-direction: column;
    gap: var(--sp-sm);
  }
  .alert {
    display: flex;
    align-items: flex-start;
    gap: var(--sp-sm);
    padding: var(--sp-sm) var(--sp-md);
    border: 1px solid var(--line);
    border-radius: var(--r-md);
    background: var(--surface);
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
  }
  .alert :global(svg) {
    margin-top: 1px;
  }
  .alert.danger {
    background: var(--danger-bg);
    color: var(--danger-fg);
  }
  .alert.warn {
    background: var(--warn-bg);
    color: var(--warn-fg);
  }
  .alert a {
    color: inherit;
    text-decoration: underline;
  }
  .alert a.plain {
    color: var(--primary);
  }

  /* Obligation card */
  .eyebrow {
    color: var(--primary);
    font-size: 12px;
    line-height: 16px;
    font-weight: 600;
    letter-spacing: 0.25px;
    text-transform: uppercase;
  }
  .top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--sp-md);
  }
  .who {
    display: flex;
    flex-direction: column;
    gap: var(--sp-xs);
    min-width: 0;
  }
  .name {
    font-size: 16px;
    line-height: 24px;
    font-weight: 600;
  }
  .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--sp-xs) var(--sp-md);
    padding-top: var(--sp-sm);
    border-top: 1px solid var(--line);
    font-size: 14px;
    line-height: 20px;
  }
  .amount {
    margin-left: auto;
    font-weight: 600;
    text-align: right;
  }

  /* Month card */
  .totals {
    display: flex;
    flex-direction: column;
    margin: 0;
  }
  .totals div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sp-md);
    padding: var(--sp-sm) 0;
    border-top: 1px solid var(--line);
  }
  .totals div:first-child {
    border-top: none;
  }
  .totals dt {
    color: var(--muted);
  }
  .totals dd {
    margin: 0;
    font-weight: 600;
    text-align: right;
  }
  .totals .tax dt {
    color: var(--text);
    font-weight: 600;
  }
  .totals .tax dd {
    color: var(--primary);
    font-size: 20px;
    line-height: 28px;
  }

  /* Buttons and links */
  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--sp-md);
  }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: var(--touch-min);
    padding: 0 var(--sp-lg);
    border: 1px solid var(--line);
    border-radius: var(--r-md);
    background: var(--surface);
    color: var(--text);
    font-size: 16px;
    font-weight: 600;
    text-decoration: none;
    transition: background var(--t-state);
  }
  .btn:active {
    background: var(--surface-2);
  }
  .actions .btn:not(.link) {
    min-height: 52px;
  }
  .btn.primary {
    border-color: var(--primary);
    background: var(--primary);
    color: var(--primary-text);
  }
  .btn.primary:active {
    opacity: 0.9;
    background: var(--primary);
  }
  .btn.link {
    color: var(--primary);
    font-size: 14px;
  }
  .btn.ghost {
    padding: 0 var(--sp-sm);
    border-color: transparent;
    background: transparent;
    font-size: 14px;
  }

  .note {
    display: flex;
    align-items: flex-start;
    gap: var(--sp-sm);
    margin: 0;
    padding-bottom: var(--sp-md);
    color: var(--muted);
    font-size: 14px;
    line-height: 20px;
  }
</style>