<script lang="ts">
  import { onMount } from 'svelte';
  import type { Obligacion } from '../../data/models';
  import { statusOf, type DayStatus } from '../../app/calendario';
  import { formatDate } from '../../app/format';
  import { nextYearPlan, nextYearToGenerate } from '../../app/nextYear';
  import { holidaysStore } from '../../stores/holidays.svelte';
  import { planSummary } from '../../app/yearDates';
  import {
    FILTERS,
    amountOf,
    filterCounts,
    filterObligations,
    groupByDueMonth,
    type ObligationFilter,
  } from '../../app/obligacionesList';
  import { localISODate, monthName } from '../../domain/dates';
  import { formatCup } from '../../domain/money';
  import { findTributo } from '../../domain/tributos.catalog';
  import { obligaciones as t } from '../../i18n/obligaciones';
  import { addObligationDrafts, listObligations, type SaveResult } from '../../stores/obligaciones';
  import { errorMessage, perfilStore } from '../../stores/perfil.svelte';
  import Card from '../../ui/Card.svelte';
  import Chip from '../../ui/Chip.svelte';
  import Icon from '../../ui/Icon.svelte';
  import type { IconName, Tone } from '../../ui/types';
  import EditarFechas from './EditarFechas.svelte';

  const today = localISODate(new Date());

  let all = $state<Obligacion[]>([]);
  let loading = $state(true);
  let error = $state<string | null>(null);
  let filter = $state<ObligationFilter>('pendientes');
  let editing = $state(false);
  let notice = $state<string | null>(null);

  // Next year (the period's fiscal year): offered while it has no obligations yet.
  let generating = $state(false);
  let genBusy = $state(false);
  let genError = $state<string | null>(null);
  const nextYear = $derived(nextYearToGenerate(all, today));
  const genPlan = $derived(
    nextYear === null ? [] : nextYearPlan(perfilStore.perfil?.tributosActivos ?? [], nextYear, holidaysStore.value),
  );
  const genSummary = $derived(planSummary(genPlan));

  const counts = $derived(filterCounts(all, today));
  const groups = $derived(groupByDueMonth(filterObligations(all, filter, today)));

  // Visual look of each status. Colors never carry the meaning alone: the chip has text and icon.
  const statusLook: Record<DayStatus, { tone: Tone; icon: IconName }> = {
    vencida: { tone: 'danger', icon: 'error' },
    urgente: { tone: 'danger', icon: 'error' },
    pronto: { tone: 'warn', icon: 'warning' },
    tranquila: { tone: 'ok', icon: 'clock' },
    pagada: { tone: 'paid', icon: 'check' },
    omitida: { tone: 'omitted', icon: 'omit' },
  };

  async function load(): Promise<void> {
    try {
      all = await listObligations();
      error = null;
    } catch (e) {
      error = errorMessage(e);
    } finally {
      loading = false;
    }
  }

  onMount(load);

  async function closeEditor(result: SaveResult | null): Promise<void> {
    editing = false;
    if (!result) return;
    const base = t.editDates.saved(result.updated);
    notice =
      result.failed.length === 0
        ? base
        : `${base} ${t.editDates.failed(result.failed.length)}: ${result.failed[0]!.message}`;
    if (result.updated > 0) await load();
  }

  async function confirmGenerate(): Promise<void> {
    const year = nextYear;
    if (year === null) return;
    genBusy = true;
    genError = null;
    try {
      const { added } = await addObligationDrafts(genPlan);
      generating = false;
      notice = t.nextYear.created(added, year);
      await load();
    } catch (e) {
      genError = errorMessage(e);
    } finally {
      genBusy = false;
    }
  }

  function tributoName(code: string): string {
    return findTributo(code)?.shortName ?? code;
  }

  function amountText(o: Obligacion): string {
    const a = amountOf(o);
    if (a.kind === 'ninguno') return t.amount.ninguno;
    return t.amount[a.kind](formatCup(a.centavos));
  }
</script>

<section class="page">
  {#if loading}
    <h2>{t.title}</h2>
    <p>{t.loading}</p>
  {:else if error}
    <h2>{t.title}</h2>
    <p role="alert">{t.loadError}: {error}</p>
  {:else if editing}
    <EditarFechas obligaciones={all} {today} onclose={closeEditor} />
  {:else}
    <h2>{t.title}</h2>

    <div class="actions">
      <button
        type="button"
        class="btn"
        onclick={() => {
          notice = null;
          editing = true;
        }}>{t.editDates.button}</button>

      {#if nextYear !== null && !generating}
        <button
          type="button"
          class="btn tonal"
          onclick={() => {
            notice = null;
            genError = null;
            generating = true;
          }}>{t.nextYear.button(nextYear)}</button>
      {/if}
    </div>

    {#if generating && nextYear !== null}
      <div class="panel">
        <h3>{t.nextYear.title(nextYear)}</h3>
        <p>{t.nextYear.lead}</p>
        {#if genSummary.first && genSummary.last}
          <p class="num">
            <strong>{t.nextYear.summary(genSummary.count, formatDate(genSummary.first), formatDate(genSummary.last))}</strong>
          </p>
        {:else}
          <p>{t.nextYear.none}</p>
        {/if}
        {#if holidaysStore.value.size === 0}<p class="small">{t.nextYear.holidaysNote}</p>{/if}
        {#if genError}
          <p class="error" role="alert">{t.nextYear.error}: {genError}</p>
        {/if}
        <div class="row">
          <button type="button" class="btn" onclick={() => (generating = false)} disabled={genBusy}>
            {t.nextYear.cancel}
          </button>
          <button
            type="button"
            class="btn primary"
            onclick={confirmGenerate}
            disabled={genBusy || genSummary.count === 0}>{t.nextYear.confirm}</button>
        </div>
      </div>
    {/if}

    {#if notice}
      <p class="notice" role="status">
        <Icon name="check" />
        <span>{notice}</span>
      </p>
    {/if}

    <div class="filters" role="group" aria-label={t.filterLabel}>
      {#each FILTERS as f (f)}
        <button type="button" class="chip-btn num" aria-pressed={filter === f} onclick={() => (filter = f)}>
          {t.filters[f]} ({counts[f]})
        </button>
      {/each}
    </div>

    {#if groups.length === 0}
      <Card>
        <p class="empty">
          <Icon name="omit" size={24} />
          <span>{t.empty[filter]}</span>
        </p>
      </Card>
    {:else}
      {#each groups as g (g.key)}
        <div class="block">
          <div class="block-head" class:danger-head={filter === 'vencidas'}>
            <h3>{monthName(g.month)} {g.year}</h3>
          </div>
          <div class="list">
            {#each g.items as o (o.id)}
              {@const status = statusOf(o, today)}
              {@const look = statusLook[status]}
              <Card href={'#/obligaciones/' + o.id} tone={status === 'vencida' ? 'danger' : undefined}>
                <div class="top">
                  <div class="who">
                    <strong class="name">{tributoName(o.tributoCodigo)}</strong>
                    <span class="muted num">{o.periodoEtiqueta}</span>
                  </div>
                  <Chip tone={look.tone} icon={look.icon} label={t.status[status]} />
                </div>
                <div class="foot">
                  <span class="num" class:danger-text={status === 'vencida'} class:muted={status !== 'vencida'}>
                    {t.due} {formatDate(o.vence)}
                  </span>
                  <span class="amount num">{amountText(o)}</span>
                </div>
              </Card>
            {/each}
          </div>
        </div>
      {/each}
    {/if}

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
  p {
    margin: 0;
  }
  .muted {
    color: var(--muted);
  }
  .small {
    font-size: 14px;
    line-height: 20px;
  }
  .danger-text {
    color: var(--danger);
  }

  /* Buttons */
  .actions {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
  }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: var(--touch-min);
    padding: 0 var(--sp-lg);
    border: 1px solid var(--line);
    border-radius: var(--r-md);
    background: var(--surface);
    color: var(--primary);
    font: inherit;
    font-size: 16px;
    font-weight: 600;
    transition: background var(--t-state);
  }
  .btn:active {
    background: var(--surface-2);
  }
  .btn.tonal {
    border-color: transparent;
    background: var(--primary-soft);
    color: var(--primary-soft-text);
  }
  .btn.primary {
    border-color: var(--primary);
    background: var(--primary);
    color: var(--primary-text);
  }
  .btn:disabled {
    opacity: 0.5;
  }

  /* Generate next year panel */
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
    padding: var(--sp-lg);
    border: 1px solid var(--primary);
    border-radius: var(--r-lg);
    background: var(--primary-soft);
    color: var(--primary-soft-text);
  }
  .row {
    display: flex;
    gap: var(--sp-sm);
  }
  .error {
    color: var(--danger-fg);
    background: var(--danger-bg);
    padding: var(--sp-sm) var(--sp-md);
    border-radius: var(--r-md);
    font-weight: 600;
  }

  .notice {
    display: flex;
    align-items: flex-start;
    gap: var(--sp-sm);
    padding: var(--sp-sm) var(--sp-md);
    border-radius: var(--r-md);
    background: var(--ok-bg);
    color: var(--ok-fg);
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
  }

  /* Status filters */
  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: var(--sp-sm);
  }
  .chip-btn {
    min-height: var(--touch-min);
    padding: 0 var(--sp-lg);
    border: 1px solid var(--line);
    border-radius: var(--r-full);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: 14px;
    font-weight: 600;
  }
  .chip-btn[aria-pressed='true'] {
    border-color: var(--primary);
    background: var(--primary);
    color: var(--primary-text);
  }

  /* Month groups and rows */
  .block {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
  }
  .block-head {
    padding-bottom: var(--sp-xs);
    border-bottom: 1px solid var(--line);
  }
  .danger-head h3 {
    color: var(--danger);
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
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

  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--sp-sm);
    padding: var(--sp-lg) 0;
    color: var(--muted);
    text-align: center;
  }

  .note {
    display: flex;
    align-items: flex-start;
    gap: var(--sp-sm);
    padding-bottom: var(--sp-md);
    color: var(--muted);
    font-size: 14px;
    line-height: 20px;
  }
</style>
