<script lang="ts">
  // V14 "Feriados": the user types the holidays; each change is saved at once. No fiscal logic here.
  import { onMount } from 'svelte';
  import {
    addFeriado,
    feriadoDateText,
    groupByYear,
    mergeFeriados,
    removeFeriado,
    validateFeriado,
    type FeriadoError,
    type FeriadoItem,
  } from '../../app/feriadosForm';
  import { feriadosFijosDe } from '../../domain/feriadosFijos';
  import { esFeriados as t } from '../../i18n/feriados';
  import { listFeriados, saveFeriados } from '../../stores/feriados';
  import { refreshHolidays } from '../../stores/holidays.svelte';
  import Card from '../../ui/Card.svelte';
  import Icon from '../../ui/Icon.svelte';

  let list = $state<FeriadoItem[]>([]);
  let fecha = $state('');
  let nombre = $state('');
  let formError = $state<FeriadoError | null>(null);
  let message = $state<{ kind: 'ok' | 'error'; text: string } | null>(null);
  let removed = $state<FeriadoItem | null>(null);
  let busy = $state(false);
  let year = $state(String(new Date().getFullYear()));

  const groups = $derived(groupByYear(list));

  function messageOf(e: unknown): string {
    return e instanceof Error ? e.message : String(e);
  }

  onMount(() => {
    listFeriados()
      .then((rows) => (list = rows.map((r) => ({ fecha: r.fecha, nombre: r.nombre }))))
      .catch((e: unknown) => (message = { kind: 'error', text: `${t.actionError}: ${messageOf(e)}` }));
  });

  // Saves `next`; on failure the list on screen stays as it was.
  async function commit(next: FeriadoItem[]): Promise<boolean> {
    busy = true;
    try {
      await saveFeriados(next);
      list = next;
      await refreshHolidays();
      return true;
    } catch (e) {
      message = { kind: 'error', text: `${t.actionError}: ${messageOf(e)}` };
      return false;
    } finally {
      busy = false;
    }
  }

  async function add(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    formError = validateFeriado({ fecha, nombre }, list);
    if (formError) return;
    message = null;
    removed = null;
    if (await commit(addFeriado(list, { fecha, nombre }))) {
      fecha = '';
      nombre = '';
      message = { kind: 'ok', text: t.added };
    }
  }

  async function addFixed(): Promise<void> {
    const y = Number(year);
    if (!Number.isInteger(y) || y < 1900 || y > 2200) {
      message = { kind: 'error', text: t.fixedYearError };
      return;
    }
    message = null;
    removed = null;
    const merged = mergeFeriados(list, feriadosFijosDe(y));
    if (merged.added === 0 || (await commit(merged.list))) {
      message = { kind: 'ok', text: t.fixedDone(merged.added) };
    }
  }

  async function remove(item: FeriadoItem): Promise<void> {
    message = null;
    if (await commit(removeFeriado(list, item.fecha))) {
      removed = item;
      message = { kind: 'ok', text: t.removed(item.nombre) };
    }
  }

  async function undo(): Promise<void> {
    if (!removed) return;
    const item = removed;
    if (validateFeriado(item, list) !== null) {
      removed = null;
      return;
    }
    if (await commit(addFeriado(list, item))) {
      removed = null;
      message = null;
    }
  }
</script>

<section class="page">
  <a class="back" href="#/ajustes">{t.back}</a>
  <h1>{t.title}</h1>
  <p>{t.intro}</p>

  {#if list.length === 0}
    <p class="warn"><Icon name="warning" size={20} /><span>{t.emptyWarning}</span></p>
  {/if}

  {#if message}
    <p class="msg {message.kind}" role={message.kind === 'error' ? 'alert' : 'status'}>
      <span>{message.text}</span>
      {#if removed && message.kind === 'ok'}
        <button type="button" class="undo" onclick={undo} disabled={busy}>{t.undo}</button>
      {/if}
    </p>
  {/if}

  <Card>
    <h2>{t.fixedTitle}</h2>
    <p class="hint">{t.fixedBody}</p>
    <label class="field">
      <span>{t.fixedYear}</span>
      <input type="number" inputmode="numeric" bind:value={year} min="1900" max="2200" />
    </label>
    <button type="button" class="btn tonal" onclick={addFixed} disabled={busy}>{t.fixedButton}</button>
  </Card>

  <Card>
    <form onsubmit={add} novalidate>
      <h2>{t.addTitle}</h2>
      <label class="field">
        <span>{t.dateLabel}</span>
        <input type="date" bind:value={fecha} />
      </label>
      <label class="field">
        <span>{t.nameLabel}</span>
        <input type="text" bind:value={nombre} maxlength="80" placeholder={t.namePlaceholder} />
      </label>
      {#if formError}
        <p role="alert" class="msg error">{t.errors[formError]}</p>
      {/if}
      <button type="submit" class="btn primary" disabled={busy}>{t.add}</button>
    </form>
  </Card>

  <h2>{t.listTitle}</h2>
  {#if list.length === 0}
    <p class="hint">{t.empty}</p>
  {:else}
    <p class="hint num">{t.count(list.length)}</p>
    {#each groups as group (group.year)}
      <div class="block">
        <div class="block-head"><h3 class="num">{group.year}</h3></div>
        <ul>
          {#each group.items as item (item.fecha)}
            <li>
              <Card>
                <div class="row">
                  <span class="info">
                    <strong class="num">{feriadoDateText(item.fecha)}</strong>
                    <span class="hint">{item.nombre}</span>
                  </span>
                  <button type="button" class="btn danger small" onclick={() => remove(item)} disabled={busy}>{t.remove}</button>
                </div>
              </Card>
            </li>
          {/each}
        </ul>
      </div>
    {/each}
  {/if}
</section>

<style>
  .page,
  form {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
  }
  h1 {
    margin: 0;
    font-size: 24px;
    line-height: 32px;
    font-weight: 700;
    letter-spacing: -0.25px;
  }
  h2 {
    margin: 0;
    font-size: 18px;
    line-height: 24px;
    font-weight: 600;
  }
  h3 {
    margin: 0;
    font-size: 16px;
    line-height: 24px;
    font-weight: 600;
  }
  p {
    margin: 0;
  }
  .back {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    min-height: var(--touch-min);
    color: var(--primary);
    font-weight: 600;
    text-decoration: none;
  }
  .hint {
    color: var(--muted);
    font-size: 14px;
    line-height: 20px;
  }

  /* Messages */
  .warn {
    display: flex;
    align-items: flex-start;
    gap: var(--sp-sm);
    padding: var(--sp-sm) var(--sp-md);
    border-radius: var(--r-md);
    background: var(--warn-bg);
    color: var(--warn-fg);
    font-weight: 600;
  }
  .msg {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sp-sm);
    padding: var(--sp-sm) var(--sp-md);
    border-radius: var(--r-md);
    font-weight: 600;
  }
  .msg.ok {
    background: var(--ok-bg);
    color: var(--ok-fg);
  }
  .msg.error {
    background: var(--danger-bg);
    color: var(--danger-fg);
  }
  .undo {
    min-height: 40px;
    padding: 0 var(--sp-md);
    border: 1px solid currentColor;
    border-radius: var(--r-md);
    background: transparent;
    color: inherit;
    font: inherit;
    font-weight: 600;
  }

  /* Fields */
  .field {
    display: flex;
    flex-direction: column;
    gap: var(--sp-xs);
  }
  .field span {
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
  }
  input[type='number'],
  input[type='date'],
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
  .btn.primary {
    border-color: var(--primary);
    background: var(--primary);
    color: var(--primary-text);
  }
  .btn.danger {
    border-color: var(--danger);
    color: var(--danger);
  }
  .btn.small {
    min-height: 44px;
    padding: 0 var(--sp-md);
    font-size: 14px;
  }
  .btn:disabled {
    opacity: 0.5;
  }

  /* Holiday list */
  .block {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
  }
  .block-head {
    padding-bottom: var(--sp-xs);
    border-bottom: 1px solid var(--line);
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sp-md);
  }
  .info {
    display: flex;
    flex-direction: column;
    gap: var(--sp-xs);
    min-width: 0;
  }
</style>
