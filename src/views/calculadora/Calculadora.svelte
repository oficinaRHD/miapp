<script lang="ts">
  // V08 Calculadora del mes: estimate of 0114022 and 0510122 from the month's income.
  // No fiscal logic here: see `calculadora.ts` and the rules in `src/domain/rules`.
  import { untrack } from 'svelte';
  import {
    CALC_INFO,
    draftFromTotals,
    evaluateDraft,
    isEdited,
    percentText,
    withElectronicDiscount,
    type CalcDraft,
  } from '../../app/calculadora';
  import { findEstimateTarget, type EstimateTarget } from '../../app/calculadoraLink';
  import { monthTotals, type MonthTotals } from '../../app/registro';
  import { monthKeyFrom } from '../../app/registroMonth';
  import { localISODate, monthName, parseISODate, shiftMonth } from '../../domain/dates';
  import type { Obligacion } from '../../data/models';
  import type { Centavos } from '../../domain/types';
  import { formatCup } from '../../domain/money';
  import { findTributo } from '../../domain/tributos.catalog';
  import { esCalculadora as t } from '../../i18n/calculadora';
  import { listMovementsByMonth } from '../../stores/movimientos';
  import { listObligations, updateObligation } from '../../stores/obligaciones';
  import { errorMessage } from '../../stores/perfil.svelte';
  import Card from '../../ui/Card.svelte';
  import Icon from '../../ui/Icon.svelte';

  const today = localISODate(new Date());
  const start = parseISODate(today)!;

  let year = $state(start.year);
  let month = $state(start.month);
  let totals = $state<MonthTotals>(monthTotals([]));
  let draft = $state<CalcDraft>(draftFromTotals(monthTotals([])));
  let obligs = $state<Obligacion[]>([]);
  let notice = $state<{ code: string; id: string; label: string } | null>(null);
  let busyCode = $state<string | null>(null);
  let useError = $state<string | null>(null);
  let loading = $state(true);
  let error = $state<string | null>(null);
  let request = 0;

  const mes = $derived(monthKeyFrom(year, month));
  const evaluation = $derived(evaluateDraft(draft));
  const edited = $derived(isEdited(draft, totals));
  const discount = $derived(evaluation.result ? withElectronicDiscount(evaluation.result) : null);
  const targets = $derived(
    evaluation.result
      ? {
          ventas: findEstimateTarget(obligs, '0114022', mes, evaluation.result.ventasTax),
          isip: findEstimateTarget(obligs, '0510122', mes, evaluation.result.isipTax),
        }
      : null,
  );

  function tributoName(code: string): string {
    return findTributo(code)?.shortName ?? code;
  }

  // Reload whenever the month changes. Late answers from an older month are ignored.
  $effect(() => {
    const key = mes;
    untrack(() => void load(key));
  });

  async function load(key: string): Promise<void> {
    const mine = ++request;
    loading = true;
    try {
      const [rows, obls] = await Promise.all([listMovementsByMonth(key), listObligations()]);
      if (mine !== request) return;
      totals = monthTotals(rows);
      draft = draftFromTotals(totals);
      obligs = obls;
      notice = null;
      useError = null;
      error = null;
    } catch (e) {
      if (mine === request) error = errorMessage(e);
    } finally {
      if (mine === request) loading = false;
    }
  }

  async function useEstimate(target: EstimateTarget, amount: Centavos): Promise<void> {
    if (target.status !== 'ready' || target.obligacionId === undefined) return;
    busyCode = target.codigo;
    useError = null;
    notice = null;
    try {
      const updated = await updateObligation(target.obligacionId, { importeEstimado: amount });
      obligs = await listObligations();
      notice = { code: target.codigo, id: updated.id, label: updated.periodoEtiqueta };
    } catch (e) {
      useError = `${t.use.saveError}: ${errorMessage(e)}`;
    } finally {
      busyCode = null;
    }
  }

  function move(delta: number): void {
    const next = shiftMonth(year, month, delta);
    year = next.year;
    month = next.month;
  }
</script>

{#snippet useBlock(target: EstimateTarget, amount: Centavos)}
  <div class="use">
    {#if target.status === 'missing'}
      <p class="hint">{t.use.missing(`${monthName(month)} ${year}`)}</p>
    {:else if target.status === 'paid'}
      <p class="hint">{t.use.paid}</p>
    {:else if target.status === 'omitted'}
      <p class="hint">{t.use.omitted}</p>
    {:else}
      <p class="hint">{t.use.forPeriod(target.periodoEtiqueta ?? '')}</p>
      {#if target.hasOfficial}
        <p class="hint">{t.use.official}</p>
      {/if}
      {#if edited}
        <p class="hint">{t.use.editedNote}</p>
      {/if}
      {#if target.upToDate}
        <p class="hint">{t.use.upToDate}</p>
      {:else}
        <button type="button" class="btn tonal" disabled={busyCode !== null} onclick={() => void useEstimate(target, amount)}>
          {t.use.button}
        </button>
      {/if}
    {/if}
    {#if notice && notice.code === target.codigo}
      <p class="notice" role="status">{t.use.saved(notice.label)} <a href={'#/obligaciones/' + notice.id}>{t.use.open}</a></p>
    {/if}
  </div>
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
    <p class="hint">{t.lead}</p>
    {#if totals.ingresos === 0}
      <p class="warn">{t.noIncome} <a href="#/registro">{t.goRegistro}</a></p>
    {/if}

    <Card>
      <label for="cv-ventas">{t.ventasLabel}</label>
      <input
        id="cv-ventas"
        class="money num"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        aria-invalid={evaluation.errors.includes('ventas-invalid') || evaluation.errors.includes('ventas-exceeds')}
        bind:value={draft.ventasText}
      />
      <p class="hint">{t.ventasHint}</p>

      <label for="cv-ingresos">{t.ingresosLabel}</label>
      <input
        id="cv-ingresos"
        class="money num"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        aria-invalid={evaluation.errors.includes('ingresos-invalid')}
        bind:value={draft.ingresosText}
      />
      <p class="hint">{t.ingresosHint}</p>

      {#if edited}
        <button type="button" class="btn" onclick={() => (draft = draftFromTotals(totals))}>{t.reset}</button>
      {/if}

      {#each evaluation.errors as e (e)}
        <p class="error" role="alert">{t.error(e)}</p>
      {/each}
    </Card>

    {#if evaluation.result}
      {@const r = evaluation.result}
      <Card>
        <h3>{tributoName('0114022')} · 0114022</h3>
        <dl>
          <div><dt>{t.base}</dt><dd class="num">{formatCup(r.ventas)}</dd></div>
          <div><dt>{t.rate}</dt><dd class="num">{percentText(CALC_INFO.salesRateBp)}</dd></div>
          <div class="strong"><dt>{t.tax}</dt><dd class="num">{formatCup(r.ventasTax)}</dd></div>
        </dl>
        {#if targets}
          {@render useBlock(targets.ventas, r.ventasTax)}
        {/if}
      </Card>

      <Card>
        <h3>{tributoName('0510122')} · 0510122</h3>
        <dl>
          <div><dt>{t.base}</dt><dd class="num">{formatCup(r.ingresos)}</dd></div>
          <div><dt>{t.exempt}</dt><dd class="num">{formatCup(CALC_INFO.exemptMinimum)}</dd></div>
          <div><dt>{t.rate}</dt><dd class="num">{t.rateOverExcess(percentText(CALC_INFO.isipRateBp))}</dd></div>
          <div class="strong"><dt>{t.tax}</dt><dd class="num">{formatCup(r.isipTax)}</dd></div>
        </dl>
        {#if targets}
          {@render useBlock(targets.isip, r.isipTax)}
        {/if}
      </Card>

      <Card highlight>
        <h3>{t.totalTitle}</h3>
        <p class="big num">{formatCup(r.total)}</p>
      </Card>

      {#if discount}
        <Card>
          <h3>{t.discount.title}</h3>
          <p class="hint">{t.discount.lead(percentText(CALC_INFO.discountRateBp))}</p>
          <dl>
            <div><dt>{tributoName('0114022')}</dt><dd class="num">{formatCup(discount.ventas.total)}</dd></div>
            <div><dt>{tributoName('0510122')}</dt><dd class="num">{formatCup(discount.isip.total)}</dd></div>
            <div class="strong"><dt>{t.discount.total}</dt><dd class="num">{formatCup(discount.total)}</dd></div>
            <div><dt>{t.discount.saved}</dt><dd class="num">{formatCup(discount.saved)}</dd></div>
          </dl>
        </Card>
      {/if}

      {#if useError}
        <p class="error" role="alert">{useError}</p>
      {/if}
    {/if}

    <p class="note"><Icon name="info" size={18} /><span>{t.disclaimer}</span></p>
    <p class="note"><Icon name="info" size={18} /><span>{t.exceptionNote}</span></p>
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

  /* Fields */
  label {
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
  }
  input[type='text'] {
    width: 100%;
    min-height: var(--touch-min);
    padding: 0 var(--sp-md);
    box-sizing: border-box;
    border: 1px solid var(--line);
    border-radius: var(--r-md);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: 16px;
  }
  input[aria-invalid='true'] {
    border-color: var(--danger);
    border-width: 2px;
  }
  .money {
    min-height: 56px;
    font-size: 24px;
    font-weight: 700;
    text-align: right;
  }

  /* Messages */
  .hint {
    color: var(--muted);
    font-size: 14px;
    line-height: 20px;
  }
  .warn {
    padding: var(--sp-sm) var(--sp-md);
    border-radius: var(--r-md);
    background: var(--warn-bg);
    color: var(--warn-fg);
    font-weight: 600;
  }
  .warn a,
  .notice a {
    color: inherit;
    text-decoration: underline;
  }
  .error {
    padding: var(--sp-sm) var(--sp-md);
    border-radius: var(--r-md);
    background: var(--danger-bg);
    color: var(--danger-fg);
    font-weight: 600;
  }
  .notice {
    padding: var(--sp-sm) var(--sp-md);
    border-radius: var(--r-md);
    background: var(--ok-bg);
    color: var(--ok-fg);
    font-weight: 600;
  }
  .note {
    display: flex;
    align-items: flex-start;
    gap: var(--sp-sm);
    color: var(--muted);
    font-size: 14px;
    line-height: 20px;
  }

  /* Result cards */
  dl {
    display: flex;
    flex-direction: column;
    margin: 0;
  }
  dl div {
    display: flex;
    justify-content: space-between;
    gap: var(--sp-md);
    padding: var(--sp-sm) 0;
    border-top: 1px solid var(--line);
  }
  dl div:first-child {
    border-top: none;
    padding-top: 0;
  }
  dt {
    color: var(--muted);
  }
  dd {
    margin: 0;
    text-align: right;
  }
  .strong dt {
    color: var(--text);
    font-weight: 600;
  }
  .strong dd {
    color: var(--primary);
    font-size: 18px;
    font-weight: 700;
  }
  .big {
    color: var(--primary);
    font-size: 28px;
    line-height: 36px;
    font-weight: 700;
  }
  .use {
    display: flex;
    flex-direction: column;
    gap: var(--sp-sm);
    padding-top: var(--sp-md);
    border-top: 1px solid var(--line);
  }

  /* Buttons */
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
  .btn:disabled {
    opacity: 0.5;
  }
</style>
