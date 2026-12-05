<script lang="ts">
  // V06 Registro: movements of one month, with totals and an income/expense filter.
  // No fiscal logic here: see `registro.ts` and `registroMonth.ts`.
  import { onMount, untrack } from 'svelte';
  import { formatDate } from '../../app/format';
  import { categoryName, filterByTipo, groupByDay, monthTotals, type TipoFilter } from '../../app/registro';
  import { emptyKind, formatNet, monthKeyFrom, tipoForNew } from '../../app/registroMonth';
  import { editMovementPath, newMovementPath } from '../../app/registroRoutes';
  import { localISODate, monthName, parseISODate, shiftMonth } from '../../domain/dates';
  import { formatCup } from '../../domain/money';
  import type { Categoria, Movimiento } from '../../data/models';
  import { esRegistroLista as t } from '../../i18n/registroLista';
  import { listCategories, listMovementsByMonth } from '../../stores/movimientos';
  import { errorMessage } from '../../stores/perfil.svelte';
  import Card from '../../ui/Card.svelte';
  import Chip from '../../ui/Chip.svelte';
  import Icon from '../../ui/Icon.svelte';

  const today = localISODate(new Date());
  const start = parseISODate(today)!;
  const FILTERS: TipoFilter[] = ['todos', 'ingreso', 'gasto'];

  let year = $state(start.year);
  let month = $state(start.month);
  let filter = $state<TipoFilter>('todos');
  let all = $state<Movimiento[]>([]);
  let categorias = $state<Categoria[]>([]);
  let loading = $state(true);
  let error = $state<string | null>(null);
  let request = 0;

  const mes = $derived(monthKeyFrom(year, month));
  const totals = $derived(monthTotals(all));
  const shown = $derived(filterByTipo(all, filter));
  const groups = $derived(groupByDay(shown));
  const empty = $derived(emptyKind(all.length, shown.length));

  onMount(() => {
    void (async () => {
      try {
        categorias = await listCategories();
      } catch (e) {
        error = errorMessage(e);
      }
    })();
  });

  // Reload whenever the month changes. Late answers from an older month are ignored.
  $effect(() => {
    const key = mes;
    untrack(() => void load(key));
  });

  async function load(key: string): Promise<void> {
    const mine = ++request;
    loading = true;
    try {
      const rows = await listMovementsByMonth(key);
      if (mine !== request) return;
      all = rows;
      error = null;
    } catch (e) {
      if (mine === request) error = errorMessage(e);
    } finally {
      if (mine === request) loading = false;
    }
  }

  function move(delta: number): void {
    const next = shiftMonth(year, month, delta);
    year = next.year;
    month = next.month;
  }
</script>

{#snippet row(m: Movimiento)}
  <Card href={'#' + editMovementPath(m.id)}>
    <div class="top">
      <strong class="name">{m.descripcion ?? categoryName(m.categoriaId, categorias)}</strong>
      <span class="amount num t-{m.tipo}">{m.tipo === 'ingreso' ? '+' : '-'}{formatCup(m.monto)}</span>
    </div>
    <span class="sub">
      {categoryName(m.categoriaId, categorias)}{m.contraparte ? ` · ${m.contraparte}` : ''}
    </span>
    {#if m.tipo === 'gasto' && m.justificado}
      <div class="tags"><Chip tone="ok" icon="check" label={t.receipt} /></div>
    {/if}
  </Card>
{/snippet}

<section class="page">
  <h2>{t.title}</h2>

  <div class="nav">
    <button type="button" class="step" aria-label={t.prevMonth} onclick={() => move(-1)}>‹</button>
    <h3 class="num">{monthName(month)} {year}</h3>
    <button type="button" class="step" aria-label={t.nextMonth} onclick={() => move(1)}>›</button>
  </div>

  {#if error}
    <p role="alert">{t.loadError}: {error}</p>
  {:else if loading}
    <p>{t.loading}</p>
  {:else}
    <Card>
      <dl class="totals">
        <div>
          <dt>{t.totals.ingresos}</dt>
          <dd class="num t-ingreso">{formatCup(totals.ingresos)}</dd>
        </div>
        <div>
          <dt>{t.totals.gastos}</dt>
          <dd class="num t-gasto">{formatCup(totals.gastos)}</dd>
        </div>
        <div>
          <dt>{t.totals.neto}</dt>
          <dd class="num">{formatNet(totals.neto, formatCup)}</dd>
        </div>
      </dl>
      <p class="count num">{t.count(totals.count)}</p>
    </Card>

    <div class="filters" role="group" aria-label={t.filterLabel}>
      {#each FILTERS as f (f)}
        <button type="button" aria-pressed={filter === f} onclick={() => (filter = f)}>
          {t.filters[f]}
        </button>
      {/each}
    </div>

    {#if empty === 'month'}
      <Card>
        <div class="empty">
          <Icon name="info" size={24} />
          <p>{t.emptyMonth}</p>
          <a class="btn primary" href={'#' + newMovementPath('ingreso')}>{t.firstIncome}</a>
        </div>
      </Card>
    {:else if empty === 'filter'}
      <Card>
        <div class="empty">
          <Icon name="info" size={24} />
          <p>{t.emptyFilter[filter === 'gasto' ? 'gasto' : 'ingreso']}</p>
        </div>
      </Card>
    {:else}
      {#each groups as g (g.fecha)}
        <div class="block">
          <div class="block-head"><h3 class="num">{formatDate(g.fecha)}</h3></div>
          <div class="list">
            {#each g.items as m (m.id)}
              {@render row(m)}
            {/each}
          </div>
        </div>
      {/each}
    {/if}
  {/if}

  <a class="fab" href={'#' + newMovementPath(tipoForNew(filter))} aria-label={t.add}>+</a>
</section>

<style>
  .page {
    display: flex;
    flex-direction: column;
    gap: var(--sp-lg);
    /* Room so the floating button never covers the last row. */
    padding-bottom: 80px;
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

  /* Month selector */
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

  /* Totals */
  .totals {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--sp-sm);
    margin: 0;
  }
  .totals dt {
    color: var(--muted);
    font-size: 12px;
    line-height: 16px;
    font-weight: 600;
    letter-spacing: 0.25px;
  }
  .totals dd {
    margin: var(--sp-xs) 0 0;
    font-size: 16px;
    line-height: 24px;
    font-weight: 700;
  }
  .t-ingreso {
    color: var(--ok);
  }
  .t-gasto {
    color: var(--danger);
  }
  .count {
    color: var(--muted);
    font-size: 14px;
    line-height: 20px;
  }

  /* Filter */
  .filters {
    display: flex;
    gap: var(--sp-xs);
    padding: var(--sp-xs);
    border: 1px solid var(--line);
    border-radius: var(--r-md);
    background: var(--surface-2);
  }
  .filters button {
    flex: 1;
    min-height: 40px;
    border: none;
    border-radius: var(--r-sm);
    background: transparent;
    color: var(--muted);
    font: inherit;
    font-size: 14px;
    font-weight: 600;
  }
  .filters button[aria-pressed='true'] {
    background: var(--primary);
    color: var(--primary-text);
  }

  /* Day groups and rows */
  .block {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
  }
  .block-head {
    padding-bottom: var(--sp-xs);
    border-bottom: 1px solid var(--line);
  }
  .block-head h3 {
    font-size: 16px;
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
  .name {
    min-width: 0;
    font-size: 16px;
    line-height: 24px;
    font-weight: 600;
  }
  .amount {
    flex-shrink: 0;
    font-size: 16px;
    line-height: 24px;
    font-weight: 700;
    text-align: right;
  }
  .sub {
    color: var(--muted);
    font-size: 14px;
    line-height: 20px;
  }
  .tags {
    display: flex;
  }

  /* Empty state */
  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--sp-md);
    padding: var(--sp-md) 0;
    color: var(--muted);
    text-align: center;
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
    color: var(--primary);
    font-size: 16px;
    font-weight: 600;
    text-decoration: none;
  }
  .btn.primary {
    border-color: var(--primary);
    background: var(--primary);
    color: var(--primary-text);
  }

  /* Floating add button */
  .fab {
    position: fixed;
    right: calc(var(--sp-lg) + var(--sar, 0px));
    bottom: calc(var(--sp-lg) + var(--sab, 0px));
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: var(--primary);
    color: var(--primary-text);
    font-size: 32px;
    line-height: 1;
    text-decoration: none;
    box-shadow: var(--shadow-lg);
  }
  .fab:active {
    opacity: 0.9;
  }
</style>
