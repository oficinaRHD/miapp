<script lang="ts">
  // "Editar fechas del año": the user types the dates of their vector. Only changed,
  // pending obligations are saved (venceOrigen 'vector'); paid ones are never touched.
  import type { Obligacion } from '../../data/models';
  import { yearOf } from '../../app/yearDates';
  import {
    defaultYear,
    editableRows,
    fiscalYears,
    groupEditable,
    patternByKey,
    pendingChanges,
    setEditDate,
    type EditDraft,
  } from '../../app/editDates';
  import { holidaysStore } from '../../stores/holidays.svelte';
  import { formatDate } from '../../app/format';
  import { obligationKey } from '../../domain/schedule';
  import type { ISODate } from '../../domain/types';
  import { obligaciones } from '../../i18n/obligaciones';
  import { setObligationDueDates, type SaveResult } from '../../stores/obligaciones';
  import { errorMessage } from '../../stores/perfil.svelte';
  import Icon from '../../ui/Icon.svelte';

  const t = obligaciones.editDates;

  let {
    obligaciones: all,
    today,
    onclose,
  }: {
    obligaciones: Obligacion[];
    today: ISODate;
    onclose: (result: SaveResult | null) => void;
  } = $props();

  let chosen = $state<number | null>(null);
  let draft = $state<EditDraft>({});
  let busy = $state(false);
  let failure = $state<string | null>(null);

  const years = $derived(fiscalYears(all));
  const year = $derived(chosen ?? defaultYear(years, yearOf(today)));
  const rows = $derived(editableRows(all, year));
  const groups = $derived(groupEditable(rows));
  const pattern = $derived(patternByKey(rows.map((o) => o.tributoCodigo), year, holidaysStore.value));
  const changes = $derived(pendingChanges(all, draft));

  function moveYear(delta: number): void {
    const i = years.indexOf(year) + delta;
    const next = years[i];
    if (next !== undefined) chosen = next;
  }

  async function save(): Promise<void> {
    busy = true;
    failure = null;
    try {
      onclose(await setObligationDueDates(changes));
    } catch (e) {
      failure = errorMessage(e);
    } finally {
      busy = false;
    }
  }
</script>

<section>
  <h2>{t.title}</h2>
  <p>{t.lead}</p>
  <p class="hint">{t.scope}</p>

  {#if years.length > 1}
    <div class="years">
      <button
        type="button"
        class="step"
        aria-label={t.prevYear}
        disabled={years.indexOf(year) <= 0}
        onclick={() => moveYear(-1)}>‹</button>
      <strong class="num">{t.yearLabel} {year}</strong>
      <button
        type="button"
        class="step"
        aria-label={t.nextYear}
        disabled={years.indexOf(year) >= years.length - 1}
        onclick={() => moveYear(1)}>›</button>
    </div>
  {/if}

  {#if groups.length === 0}
    <p class="hint">{t.empty}</p>
  {:else}
    {#each groups as group (group.code)}
      <fieldset>
        <legend>{group.name}</legend>
        {#each group.rows as o (o.id)}
          {@const key = obligationKey(o.tributoCodigo, o.periodoClave)}
          {@const calc = pattern[key]}
          <div class="date-row">
            <label for={'ed-' + o.id}>
              <span class="period">{o.periodoEtiqueta}</span>
              <small class="num">
                {t.now}: {formatDate(o.vence)} · {t.pattern}: {calc ? formatDate(calc) : '—'}
              </small>
            </label>
            <input
              id={'ed-' + o.id}
              type="date"
              value={draft[o.id] ?? o.vence}
              onchange={(e) => (draft = setEditDate(draft, o.id, e.currentTarget.value))}
            />
          </div>
        {/each}
      </fieldset>
    {/each}
  {/if}

  {#if holidaysStore.value.size === 0}
    <p class="hint with-icon"><Icon name="info" size={18} /><span>{t.holidaysNote}</span></p>
  {/if}
  <p class="hint with-icon"><Icon name="info" size={18} /><span>{t.estimateNotice}</span></p>

  {#if failure}
    <p class="error" role="alert">{t.saveError}: {failure}</p>
  {/if}

  <div class="footer">
    <p role="status" class="count num"><strong>{t.changes(changes.length)}</strong></p>
    <div class="actions">
      <button type="button" class="btn" onclick={() => onclose(null)} disabled={busy}>{t.cancel}</button>
      <button type="button" class="btn primary" onclick={save} disabled={busy || changes.length === 0}>{t.save}</button>
    </div>
  </div>
</section>

<style>
  section {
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
  p {
    margin: 0;
  }
  .hint {
    color: var(--muted);
    font-size: 14px;
    line-height: 20px;
  }
  .with-icon {
    display: flex;
    align-items: flex-start;
    gap: var(--sp-sm);
  }

  /* Year selector */
  .years {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sp-sm);
    padding: var(--sp-xs);
    border: 1px solid var(--line);
    border-radius: var(--r-md);
    background: var(--surface);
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
  }
  .step:active {
    background: var(--surface-2);
  }
  .step:disabled {
    opacity: 0.4;
  }

  /* One card per tax */
  fieldset {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
    margin: 0;
    padding: var(--sp-lg);
    border: 1px solid var(--line);
    border-radius: var(--r-lg);
    background: var(--surface);
  }
  legend {
    padding: 0 var(--sp-xs);
    font-size: 18px;
    line-height: 24px;
    font-weight: 600;
  }
  .date-row {
    display: flex;
    flex-direction: column;
    gap: var(--sp-xs);
    padding-top: var(--sp-md);
    border-top: 1px solid var(--line);
  }
  .date-row:first-of-type {
    padding-top: 0;
    border-top: none;
  }
  .period {
    display: block;
    font-size: 16px;
    line-height: 24px;
    font-weight: 600;
  }
  .date-row small {
    display: block;
    color: var(--muted);
    font-size: 14px;
    line-height: 20px;
  }
  input[type='date'] {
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

  .error {
    padding: var(--sp-sm) var(--sp-md);
    border-radius: var(--r-md);
    background: var(--danger-bg);
    color: var(--danger-fg);
    font-weight: 600;
  }

  /* Sticky save bar */
  .footer {
    position: sticky;
    bottom: 0;
    display: flex;
    flex-direction: column;
    gap: var(--sp-sm);
    padding: var(--sp-md) 0;
    border-top: 1px solid var(--line);
    background: var(--bg);
  }
  .count {
    color: var(--muted);
    font-size: 14px;
  }
  .actions {
    display: flex;
    gap: var(--sp-sm);
  }
  .btn {
    flex: 1;
    min-height: var(--touch-min);
    padding: 0 var(--sp-lg);
    border: 1px solid var(--line);
    border-radius: var(--r-md);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: 16px;
    font-weight: 600;
  }
  .btn.primary {
    border-color: var(--primary);
    background: var(--primary);
    color: var(--primary-text);
  }
  .btn:disabled {
    opacity: 0.5;
  }
</style>
