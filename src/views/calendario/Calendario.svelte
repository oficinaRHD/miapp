<script lang="ts">
  import { onMount } from 'svelte';
  import type { Obligacion } from '../../data/models';
  import {
    buildMonthGrid,
    defaultSelected,
    filterByTributo,
    groupByMonth,
    obligationsOn,
    statusOf,
    tributoCodes,
    type DayStatus,
  } from '../../app/calendario';
  import { formatDate } from '../../app/format';
  import { localISODate, monthName, parseISODate, shiftMonth } from '../../domain/dates';
  import type { ISODate } from '../../domain/types';
  import { findTributo } from '../../domain/tributos.catalog';
  import { calendario as t, dayCountText } from '../../i18n/calendario';
  import { listObligations } from '../../stores/obligaciones';
  import { errorMessage } from '../../stores/perfil.svelte';
  import Card from '../../ui/Card.svelte';
  import Chip from '../../ui/Chip.svelte';
  import type { IconName, Tone } from '../../ui/types';

  const today = localISODate(new Date());
  const start = parseISODate(today)!;

  let all = $state<Obligacion[]>([]);
  let loading = $state(true);
  let error = $state<string | null>(null);
  let mode = $state<'mes' | 'anio'>('mes');
  let year = $state(start.year);
  let month = $state(start.month);
  let selected = $state<ISODate>(today);
  let filter = $state(''); // '' = all tributos

  const filtered = $derived(filterByTributo(all, filter === '' ? null : filter));
  const codes = $derived(tributoCodes(all));
  const grid = $derived(buildMonthGrid(year, month, filtered, today));
  const dayItems = $derived(obligationsOn(filtered, selected));
  const groups = $derived(groupByMonth(filtered, year));
  const heading = $derived(mode === 'mes' ? `${monthName(month)} ${year}` : String(year));
  const statuses = ['vencida', 'urgente', 'pronto', 'tranquila', 'pagada', 'omitida'] as const;

  // Visual look of each status. Colors never carry the meaning alone: chip and legend have text.
  const statusLook: Record<DayStatus, { tone: Tone; icon: IconName }> = {
    vencida: { tone: 'danger', icon: 'error' },
    urgente: { tone: 'danger', icon: 'error' },
    pronto: { tone: 'warn', icon: 'warning' },
    tranquila: { tone: 'ok', icon: 'clock' },
    pagada: { tone: 'paid', icon: 'check' },
    omitida: { tone: 'omitted', icon: 'omit' },
  };

  onMount(async () => {
    try {
      all = await listObligations();
    } catch (e) {
      error = errorMessage(e);
    } finally {
      loading = false;
    }
  });

  function move(delta: number): void {
    if (mode === 'mes') {
      const next = shiftMonth(year, month, delta);
      year = next.year;
      month = next.month;
      selected = defaultSelected(year, month, today);
    } else {
      year += delta;
    }
  }

  function tributoName(code: string): string {
    return findTributo(code)?.shortName ?? code;
  }
</script>

{#snippet row(o: Obligacion)}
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
    <div class="foot muted num">{formatDate(o.vence)}</div>
  </Card>
{/snippet}

<section class="page">
  <h2>{t.title}</h2>

  {#if loading}
    <p>{t.loading}</p>
  {:else if error}
    <p role="alert">{t.loadError}: {error}</p>
  {:else}
    <div class="controls">
      <div class="nav">
        <button
          type="button"
          class="step"
          aria-label={mode === 'mes' ? t.prevMonth : t.prevYear}
          onclick={() => move(-1)}>‹</button>
        <h3 class="num">{heading}</h3>
        <button
          type="button"
          class="step"
          aria-label={mode === 'mes' ? t.nextMonth : t.nextYear}
          onclick={() => move(1)}>›</button>
      </div>

      <div class="bar">
        <div class="modes" role="group" aria-label={t.title}>
          <button type="button" aria-pressed={mode === 'mes'} onclick={() => (mode = 'mes')}>{t.modeMonth}</button>
          <button type="button" aria-pressed={mode === 'anio'} onclick={() => (mode = 'anio')}>{t.modeYear}</button>
        </div>
        <label class="filter">
          <span class="sr">{t.filterLabel}</span>
          <select bind:value={filter}>
            <option value="">{t.filterAll}</option>
            {#each codes as code (code)}
              <option value={code}>{tributoName(code)}</option>
            {/each}
          </select>
        </label>
      </div>
    </div>

    {#if mode === 'mes'}
      <Card>
        <div class="grid head" aria-hidden="true">
          {#each t.weekdays as w (w)}<span>{w}</span>{/each}
        </div>
        <div class="weeks">
          {#each grid as week (week[0]?.date)}
            <div class="grid">
              {#each week as cell (cell.date)}
                <button
                  type="button"
                  class="cell"
                  class:out={!cell.inMonth}
                  class:today={cell.isToday}
                  class:has={cell.count > 0}
                  aria-pressed={cell.inMonth && cell.date === selected}
                  aria-current={cell.isToday ? 'date' : undefined}
                  aria-label={`${cell.day} de ${monthName(month)}: ${dayCountText(cell.count)}`}
                  disabled={!cell.inMonth}
                  onclick={() => (selected = cell.date)}>
                  <span class="day">{cell.day}</span>
                  {#if cell.status}
                    <span class="mark">
                      <span class="dot s-{cell.status}"></span>
                      {#if cell.count > 1}<span class="count">{cell.count}</span>{/if}
                    </span>
                  {/if}
                </button>
              {/each}
            </div>
          {/each}
        </div>

        <ul class="legend" aria-label={t.legend}>
          {#each statuses as s (s)}
            <li><span class="dot s-{s}"></span>{t.status[s]}</li>
          {/each}
        </ul>
      </Card>

      <div class="block">
        <div class="block-head">
          <h3 class="num">{formatDate(selected)}</h3>
          <span class="muted small num">{dayCountText(dayItems.length)}</span>
        </div>
        {#if dayItems.length === 0}
          <p class="muted">{t.dayNone}</p>
        {:else}
          <div class="list">
            {#each dayItems as o (o.id)}
              {@render row(o)}
            {/each}
          </div>
        {/if}
      </div>
    {:else if groups.length === 0}
      <p class="muted">{t.yearNone}</p>
    {:else}
      {#each groups as g (g.month)}
        <div class="block">
          <div class="block-head ruled">
            <h3>{monthName(g.month)}</h3>
            <span class="muted small num">{dayCountText(g.items.length)}</span>
          </div>
          <div class="list">
            {#each g.items as o (o.id)}
              {@render row(o)}
            {/each}
          </div>
        </div>
      {/each}
    {/if}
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
  .muted {
    color: var(--muted);
  }
  .small {
    font-size: 12px;
    line-height: 16px;
    font-weight: 600;
    letter-spacing: 0.25px;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
  .block {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
  }
  .block-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--sp-sm);
  }
  .block-head.ruled {
    padding-bottom: var(--sp-xs);
    border-bottom: 1px solid var(--line);
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
  }

  /* Month / year selector, mode toggle, filter */
  .controls {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
  }
  .nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sp-sm);
    padding: var(--sp-xs);
    border: 1px solid var(--line);
    border-radius: var(--r-md);
    background: var(--surface);
  }
  .nav h3 {
    font-size: 16px;
    line-height: 24px;
  }
  .step {
    width: var(--touch-min);
    height: var(--touch-min);
    border: none;
    border-radius: var(--r-md);
    background: transparent;
    color: var(--text);
    font: inherit;
    font-size: 28px;
    line-height: 1;
    transition: background var(--t-state);
  }
  .step:active {
    background: var(--surface-2);
  }
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--sp-sm);
  }
  .modes {
    display: inline-flex;
    padding: var(--sp-xs);
    border: 1px solid var(--line);
    border-radius: var(--r-md);
    background: var(--surface-2);
  }
  .modes button {
    min-height: 40px;
    padding: 0 var(--sp-lg);
    border: none;
    border-radius: var(--r-sm);
    background: transparent;
    color: var(--muted);
    font: inherit;
    font-size: 14px;
    font-weight: 600;
  }
  .modes button[aria-pressed='true'] {
    background: var(--primary);
    color: var(--primary-text);
  }
  .filter select {
    min-height: var(--touch-min);
    max-width: 100%;
    padding: 0 var(--sp-md);
    border: 1px solid var(--line);
    border-radius: var(--r-full);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: 14px;
    font-weight: 600;
  }

  /* Month grid */
  .grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: var(--sp-xs);
  }
  .head {
    padding-bottom: var(--sp-xs);
    border-bottom: 1px solid var(--line);
    text-align: center;
    color: var(--muted);
    font-size: 12px;
    line-height: 16px;
    font-weight: 600;
  }
  .weeks {
    display: flex;
    flex-direction: column;
    gap: var(--sp-xs);
  }
  .cell {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-height: var(--touch-min);
    padding: 2px;
    border: 2px solid transparent;
    border-radius: var(--r-md);
    background: transparent;
    color: var(--text);
    font: inherit;
    transition: background var(--t-state);
  }
  .cell .day {
    font-size: 14px;
    line-height: 20px;
    font-variant-numeric: tabular-nums;
  }
  .cell.has .day {
    font-weight: 600;
  }
  .cell:not(.out):active {
    background: var(--surface-2);
  }
  .cell.out {
    background: var(--surface-2);
    color: var(--muted);
  }
  .cell.today {
    border-color: var(--primary);
  }
  .cell.today .day {
    color: var(--primary);
    font-weight: 600;
  }
  .cell[aria-pressed='true'] {
    border-color: var(--primary);
    background: var(--primary);
    color: var(--primary-text);
  }
  .cell[aria-pressed='true'] .day {
    color: var(--primary-text);
  }
  .mark {
    display: inline-flex;
    align-items: center;
    gap: var(--sp-xs);
  }
  .count {
    font-size: 12px;
    line-height: 16px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .dot {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    box-shadow: 0 0 0 1px var(--surface);
  }
  .cell[aria-pressed='true'] .dot {
    box-shadow: 0 0 0 1px var(--primary-text);
  }
  .dot.s-vencida,
  .dot.s-urgente {
    background: var(--danger);
  }
  .dot.s-pronto {
    background: var(--warn);
  }
  .dot.s-tranquila {
    background: var(--ok);
  }
  .dot.s-pagada {
    background: var(--paid);
  }
  .dot.s-omitida {
    background: var(--omitted);
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--sp-xs) var(--sp-md);
    margin: 0;
    padding: var(--sp-sm) 0 0;
    border-top: 1px solid var(--line);
    list-style: none;
    color: var(--muted);
    font-size: 12px;
    line-height: 16px;
    font-weight: 600;
  }
  .legend li {
    display: inline-flex;
    align-items: center;
    gap: var(--sp-xs);
  }

  /* Obligation rows */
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
    padding-top: var(--sp-sm);
    border-top: 1px solid var(--line);
    font-size: 14px;
    line-height: 20px;
  }
</style>