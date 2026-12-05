<script lang="ts">
  // V05: obligation detail, payment sheet (copy buttons), estimate (late surcharge and 3 % discount),
  // and the actions: mark as paid, omit, back to pending.
  import type { Obligacion, OrigenFecha } from '../../data/models';
  import { statusOf, type DayStatus } from '../../app/calendario';
  import { checkBarcode, checkDueDate, checkOfficialAmount, type EditError } from '../../app/detalleEdit';
  import { buildSheetText } from '../../app/ficha';
  import { formatDate } from '../../app/format';
  import {
    plainAmount,
    quotePayment,
    ratePercent,
    setCanal,
    setDescuento,
    setPagadaEn,
    suggestedForm,
    toPagoInput,
    validatePayment,
    type PaymentForm,
  } from '../../app/pago';
  import { formatRc05 } from '../../app/perfilForm';
  import { router } from '../../app/router.svelte';
  import { localISODate } from '../../domain/dates';
  import { formatCup } from '../../domain/money';
  import { findTributo } from '../../domain/tributos.catalog';
  import { holidaysStore } from '../../stores/holidays.svelte';
  import { detalle as t } from '../../i18n/detalle';
  import { copyText } from '../../services/clipboard';
  import { shareText } from '../../services/share';
  import {
    getObligation,
    markObligationPaid,
    omitObligation,
    reopenObligation,
    setObligationDate,
    updateObligation,
  } from '../../stores/obligaciones';
  import { errorMessage, perfilStore } from '../../stores/perfil.svelte';
  import type { CanalPago } from '../../data/models';
  import Card from '../../ui/Card.svelte';
  import Chip from '../../ui/Chip.svelte';
  import type { IconName, Tone } from '../../ui/types';

  const today = localISODate(new Date());
  const CHANNELS: readonly CanalPago[] = ['electronico', 'ventanilla', 'otro'];

  // Visual look of each status. Colors never carry the meaning alone: the chip has text and icon.
  const statusLook: Record<DayStatus, { tone: Tone; icon: IconName }> = {
    vencida: { tone: 'danger', icon: 'error' },
    urgente: { tone: 'danger', icon: 'error' },
    pronto: { tone: 'warn', icon: 'warning' },
    tranquila: { tone: 'ok', icon: 'clock' },
    pagada: { tone: 'paid', icon: 'check' },
    omitida: { tone: 'omitted', icon: 'omit' },
  };

  let o = $state<Obligacion | undefined>(undefined);
  let loading = $state(true);
  let error = $state<string | null>(null);
  let electronic = $state(false);
  let mode = $state<'ver' | 'pagar' | 'omitir'>('ver');
  let form = $state<PaymentForm>({
    pagadaEn: today,
    importe: '',
    canal: 'ventanilla',
    descuento3: false,
    recargo: '',
    notas: '',
  });
  let reason = $state('');
  let showErrors = $state(false);
  let busy = $state(false);
  let failure = $state<string | null>(null);
  let copied = $state<string | null>(null);
  let copyFailed = $state(false);
  let includeRc05 = $state(false);
  let shareNotice = $state<string | null>(null);
  // Inline edits (date, barcode, official amount).
  let editDue = $state('');
  let editOrigin = $state<OrigenFecha>('vector');
  let editBarcode = $state('');
  let editOfficial = $state('');
  let editError = $state<string | null>(null);
  let editNotice = $state<string | null>(null);

  const id = $derived(router.route.params['id']);
  const tributo = $derived(o ? findTributo(o.tributoCodigo) : undefined);
  const quote = $derived(o ? quotePayment(o, today, electronic, holidaysStore.value) : null);
  const errors = $derived(validatePayment(form, today));
  const rc05 = $derived(perfilStore.perfil?.rc05);

  /** Fills the edit fields with the stored values. */
  function syncEdits(): void {
    editDue = o?.vence ?? '';
    editOrigin = o?.venceOrigen === 'manual' ? 'manual' : 'vector';
    editBarcode = o?.codigoBarras ?? '';
    editOfficial = o?.importeOficial !== undefined ? formatCup(o.importeOficial, false) : '';
  }

  async function load(current: string): Promise<void> {
    loading = true;
    try {
      o = await getObligation(current);
      error = null;
      mode = 'ver';
      editError = null;
      editNotice = null;
      shareNotice = null;
      syncEdits();
    } catch (e) {
      error = errorMessage(e);
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    const current = id;
    if (current) void load(current);
  });

  async function copy(key: string, value: string): Promise<void> {
    const ok = await copyText(value);
    copyFailed = !ok;
    copied = ok ? key : null;
    if (ok) setTimeout(() => (copied === key ? (copied = null) : undefined), 2000);
  }

  async function shareSheet(): Promise<void> {
    const cur = o;
    if (!cur) return;
    const text = buildSheetText({
      tributoName: tributo?.name ?? cur.tributoCodigo,
      tributoCodigo: cur.tributoCodigo,
      periodoEtiqueta: cur.periodoEtiqueta,
      vence: cur.vence,
      codigoBarras: cur.codigoBarras,
      importe: quote?.toPay ?? null,
      rc05: includeRc05 && rc05 ? formatRc05(rc05, false) : undefined,
    });
    const result = await shareText(t.share.title, text);
    shareNotice =
      result === 'copied' ? t.share.copied : result === 'failed' ? t.share.failed : null;
  }

  /** Runs one inline edit: shows the notice or the error, and refreshes the fields. */
  async function runEdit(action: () => Promise<Obligacion>, okMessage: string): Promise<void> {
    busy = true;
    failure = null;
    editError = null;
    editNotice = null;
    try {
      o = await action();
      syncEdits();
      editNotice = okMessage;
    } catch (e) {
      failure = errorMessage(e);
    } finally {
      busy = false;
    }
  }

  function showEditError(error: EditError): void {
    editNotice = null;
    editError = t.edit.errors[error];
  }

  async function saveDue(): Promise<void> {
    const cur = o;
    if (!cur) return;
    const checked = checkDueDate(editDue, cur, editOrigin);
    if (!checked.ok) return showEditError(checked.error);
    await runEdit(() => setObligationDate(cur.id, checked.value, editOrigin), t.edit.savedDue);
  }

  async function saveBarcode(): Promise<void> {
    const cur = o;
    if (!cur) return;
    const checked = checkBarcode(editBarcode);
    if (!checked.ok) return showEditError(checked.error);
    await runEdit(() => updateObligation(cur.id, { codigoBarras: checked.value }), t.edit.savedBarcode);
  }

  async function saveOfficial(): Promise<void> {
    const cur = o;
    if (!cur) return;
    const checked = checkOfficialAmount(editOfficial);
    if (!checked.ok) return showEditError(checked.error);
    await runEdit(() => updateObligation(cur.id, { importeOficial: checked.value }), t.edit.savedOfficial);
  }

  function startPay(): void {
    if (!o) return;
    const base = suggestedForm(o, today, holidaysStore.value);
    form = electronic ? setCanal(base, o, 'electronico', holidaysStore.value) : base;
    showErrors = false;
    failure = null;
    mode = 'pagar';
  }

  async function run(action: () => Promise<Obligacion>): Promise<void> {
    busy = true;
    failure = null;
    try {
      o = await action();
      mode = 'ver';
    } catch (e) {
      failure = errorMessage(e);
    } finally {
      busy = false;
    }
  }

  async function confirmPay(): Promise<void> {
    const cur = o;
    showErrors = true;
    if (!cur || errors.length > 0) return;
    await run(() => markObligationPaid(cur.id, toPagoInput(form)));
  }

  async function confirmOmit(): Promise<void> {
    const cur = o;
    if (!cur) return;
    const motivo = reason.trim();
    await run(() => omitObligation(cur.id, motivo === '' ? undefined : motivo));
  }

  async function reopen(): Promise<void> {
    const cur = o;
    if (cur) await run(() => reopenObligation(cur.id));
  }

  function cup(centavos: number | undefined): string {
    return centavos === undefined ? t.undefinedValue : formatCup(centavos);
  }
</script>

{#snippet copyRow(key: string, label: string, value: string)}
  <div class="copy-row">
    <span class="grow">
      <small>{label}</small>
      <strong class="num">{value}</strong>
    </span>
    <button type="button" class="btn small" class:done={copied === key} onclick={() => copy(key, value)}>
      {copied === key ? t.copied : t.copy}
    </button>
  </div>
{/snippet}

{#snippet kv(label: string, value: string)}
  <div class="kv"><span>{label}</span><strong class="num">{value}</strong></div>
{/snippet}

<section class="page">
  <a class="back" href="#/obligaciones">‹ {t.back}</a>

  {#if loading}
    <p>{t.loading}</p>
  {:else if error}
    <p role="alert">{t.loadError}: {error}</p>
  {:else if !o}
    <p>{t.notFound}</p>
  {:else}
    {@const status = statusOf(o, today)}
    {@const look = statusLook[status]}
    <header>
      <h2>{tributo?.shortName ?? o.tributoCodigo}</h2>
      <Chip tone={look.tone} icon={look.icon} label={t.status[status]} />
    </header>

    <Card>
      <h3>{t.dataTitle}</h3>
      <div class="kvs">
        {@render kv(t.tributo, tributo?.name ?? o.tributoCodigo)}
        {@render kv(t.code, o.tributoCodigo)}
        {@render kv(t.period, o.periodoEtiqueta)}
        {@render kv(t.due, `${formatDate(o.vence)} (${t.origin[o.venceOrigen]})`)}
        {@render kv(t.barcode, o.codigoBarras ?? t.undefinedValue)}
        {@render kv(t.estimated, cup(o.importeEstimado))}
        {@render kv(t.official, cup(o.importeOficial))}
      </div>
    </Card>

    {#if o.estado === 'pendiente'}
      <Card>
        <h3>{t.sheetTitle}</h3>
        <p class="hint">{t.sheetHint}</p>
        {#if rc05}
          {@render copyRow('rc05', t.fields.rc05, formatRc05(rc05, false))}
          {@render copyRow('rc05h', t.fields.rc05Hyphens, formatRc05(rc05, true))}
        {:else}
          <p class="hint">{t.rc05Missing}</p>
        {/if}
        {@render copyRow('tributo', t.fields.tributo, o.tributoCodigo)}
        {#if o.codigoBarras}
          {@render copyRow('barras', t.fields.barras, o.codigoBarras)}
        {:else}
          <p class="hint">{t.barcodeMissing}</p>
        {/if}
        {#if quote?.toPay != null}
          {@render copyRow('importe', t.fields.importe, plainAmount(quote.toPay))}
        {:else}
          <p class="hint">{t.amountMissing}</p>
        {/if}
        {#if copyFailed}
          <p class="error" role="alert">{t.copyFailed}</p>
        {/if}
        <button type="button" class="btn" onclick={shareSheet}>{t.share.button}</button>
        {#if rc05}
          <label class="check">
            <input type="checkbox" bind:checked={includeRc05} />
            <span>{t.share.includeRc05}</span>
          </label>
          <p class="hint">{t.share.includeRc05Hint}</p>
        {/if}
        {#if shareNotice}
          <p class="notice" role="status">{shareNotice}</p>
        {/if}
      </Card>

      <Card>
        <h3>{t.estimateTitle}</h3>
        {#if quote}
          {#if quote.principal === null}
            <p>{t.noAmount}</p>
          {:else}
            {@render kv(t.principal, formatCup(quote.principal))}
          {/if}
          <p class:late={quote.lateDays > 0}>
            {#if quote.lateDays === 0}
              {t.onTime}
            {:else}
              {t.lateDays(quote.lateDays)}
            {/if}
          </p>
          {#if quote.late && quote.late.surcharge > 0}
            <p class="late num">{t.surcharge(formatCup(quote.late.surcharge), ratePercent(quote.late.rateBp))}</p>
          {/if}
          <label class="check">
            <input type="checkbox" bind:checked={electronic} />
            <span>{t.electronic}</span>
          </label>
          {#if electronic && quote.principal !== null}
            <p class="num">{t.discount(formatCup(quote.discount))}</p>
            <p class="total num"><strong>{t.total(formatCup(quote.principal - quote.discount))}</strong></p>
          {/if}
          {#if holidaysStore.value.size === 0}<p class="hint">{t.notes.holidays}</p>{/if}
          {#if quote.late?.tier === 'over60'}
            <p class="hint">{t.notes.over60}</p>
          {/if}
          {#if electronic && quote.late && quote.late.surcharge > 0}
            <p class="hint">{t.notes.discountOnSurcharge}</p>
          {/if}
          <p class="hint">{t.notes.estimate}</p>
        {/if}
      </Card>

      <details class="edit">
        <summary>{t.edit.title}</summary>

        <label for="ed-due">{t.edit.due}</label>
        <input id="ed-due" type="date" bind:value={editDue} />
        <label class="check">
          <input
            type="radio"
            name="ed-origin"
            checked={editOrigin === 'vector'}
            onchange={() => (editOrigin = 'vector')}
          />
          <span>{t.edit.originVector}</span>
        </label>
        <label class="check">
          <input
            type="radio"
            name="ed-origin"
            checked={editOrigin === 'manual'}
            onchange={() => (editOrigin = 'manual')}
          />
          <span>{t.edit.originManual}</span>
        </label>
        <button type="button" class="btn" onclick={saveDue} disabled={busy}>{t.edit.save}</button>

        <label for="ed-barcode">{t.edit.barcode}</label>
        <input id="ed-barcode" type="text" autocomplete="off" bind:value={editBarcode} />
        <p class="hint">{t.edit.barcodeHint}</p>
        <button type="button" class="btn" onclick={saveBarcode} disabled={busy}>{t.edit.save}</button>

        <label for="ed-official">{t.edit.official}</label>
        <input id="ed-official" type="text" inputmode="decimal" autocomplete="off" bind:value={editOfficial} />
        <p class="hint">{t.edit.officialHint}</p>
        <button type="button" class="btn" onclick={saveOfficial} disabled={busy}>{t.edit.save}</button>

        {#if editError}
          <p class="error" role="alert">{editError}</p>
        {/if}
        {#if editNotice}
          <p class="notice" role="status">{editNotice}</p>
        {/if}
        {#if failure && mode === 'ver'}
          <p class="error" role="alert">{t.saveError}: {failure}</p>
        {/if}
      </details>

      {#if mode === 'ver'}
        <div class="actions">
          <button type="button" class="btn primary" onclick={startPay}>{t.pay}</button>
          <button
            type="button"
            class="btn"
            onclick={() => {
              reason = '';
              failure = null;
              mode = 'omitir';
            }}>{t.omit}</button>
        </div>
      {:else if mode === 'pagar'}
        <Card>
          <form
            novalidate
            onsubmit={(e) => {
              e.preventDefault();
              void confirmPay();
            }}>
            <h3>{t.payTitle}</h3>

            <label for="pay-date">{t.paidOn}</label>
            <input
              id="pay-date"
              type="date"
              max={today}
              value={form.pagadaEn}
              onchange={(e) => o && (form = setPagadaEn(form, o, e.currentTarget.value, holidaysStore.value))}
            />

            <fieldset>
              <legend>{t.channel}</legend>
              {#each CHANNELS as c (c)}
                <label class="check">
                  <input
                    type="radio"
                    name="pay-channel"
                    checked={form.canal === c}
                    onchange={() => o && (form = setCanal(form, o, c, holidaysStore.value))}
                  />
                  <span>{t.channels[c]}</span>
                </label>
              {/each}
            </fieldset>
            {#if form.canal === 'electronico'}
              <label class="check">
                <input
                  type="checkbox"
                  checked={form.descuento3}
                  onchange={(e) => o && (form = setDescuento(form, o, e.currentTarget.checked, holidaysStore.value))}
                />
                <span>{t.applyDiscount}</span>
              </label>
            {/if}

            <label for="pay-amount">{t.paidAmount}</label>
            <input id="pay-amount" type="text" inputmode="decimal" autocomplete="off" bind:value={form.importe} />
            <p class="hint">{t.paidAmountHint}</p>

            <label for="pay-surcharge">{t.lateSurcharge}</label>
            <input
              id="pay-surcharge"
              type="text"
              inputmode="decimal"
              autocomplete="off"
              bind:value={form.recargo}
            />
            <p class="hint">{t.surchargeHint}</p>

            <label for="pay-notes">{t.notesLabel}</label>
            <input id="pay-notes" type="text" autocomplete="off" bind:value={form.notas} />

            {#if showErrors}
              {#each errors as err (err)}
                <p class="error" role="alert">{t.errors[err]}</p>
              {/each}
            {/if}
            {#if failure}
              <p class="error" role="alert">{t.saveError}: {failure}</p>
            {/if}

            <div class="actions">
              <button type="button" class="btn" onclick={() => (mode = 'ver')} disabled={busy}>{t.cancel}</button>
              <button type="submit" class="btn primary" disabled={busy}>{t.confirmPay}</button>
            </div>
          </form>
        </Card>
      {:else}
        <Card>
          <h3>{t.omitTitle}</h3>
          <p>{t.omitLead}</p>
          <label for="omit-reason">{t.omitReason}</label>
          <input id="omit-reason" type="text" autocomplete="off" bind:value={reason} />
          {#if failure}
            <p class="error" role="alert">{t.saveError}: {failure}</p>
          {/if}
          <div class="actions">
            <button type="button" class="btn" onclick={() => (mode = 'ver')} disabled={busy}>{t.cancel}</button>
            <button type="button" class="btn primary" onclick={confirmOmit} disabled={busy}>{t.confirmOmit}</button>
          </div>
        </Card>
      {/if}
    {:else if o.estado === 'pagada'}
      <Card>
        <h3>{t.paidTitle}</h3>
        <div class="kvs">
          {#if o.pagadaEn}{@render kv(t.paidOnLine, formatDate(o.pagadaEn))}{/if}
          {@render kv(t.paidAmountLine, cup(o.importePagado))}
          {#if o.canalPago}{@render kv(t.channelLine, t.channels[o.canalPago])}{/if}
          {#if o.descuento3Aplicado}{@render kv(t.discountLine, t.yes)}{/if}
          {#if o.recargoMora !== undefined}{@render kv(t.surchargeLine, formatCup(o.recargoMora))}{/if}
          {#if o.notas}{@render kv(t.notesLine, o.notas)}{/if}
        </div>
        {#if failure}<p class="error" role="alert">{t.saveError}: {failure}</p>{/if}
        <div class="actions">
          <button type="button" class="btn" onclick={reopen} disabled={busy}>{t.reopen}</button>
        </div>
      </Card>
    {:else}
      <Card>
        <h3>{t.omittedTitle}</h3>
        <div class="kvs">
          {#if o.motivoOmision}{@render kv(t.reasonLine, o.motivoOmision)}{/if}
        </div>
        {#if failure}<p class="error" role="alert">{t.saveError}: {failure}</p>{/if}
        <div class="actions">
          <button type="button" class="btn" onclick={reopen} disabled={busy}>{t.reopen}</button>
        </div>
      </Card>
    {/if}
  {/if}
</section>

<style>
  .page,
  form {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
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
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sp-sm);
  }
  .back {
    display: inline-flex;
    align-items: center;
    min-height: var(--touch-min);
    color: var(--primary);
    font-weight: 600;
    text-decoration: none;
  }

  /* Key / value rows */
  .kvs {
    display: flex;
    flex-direction: column;
    gap: var(--sp-sm);
  }
  .kv {
    display: flex;
    justify-content: space-between;
    gap: var(--sp-md);
  }
  .kvs .kv + .kv {
    padding-top: var(--sp-sm);
    border-top: 1px solid var(--line);
  }
  .kv span {
    color: var(--muted);
  }
  .kv strong {
    text-align: right;
    word-break: break-word;
  }

  /* Payment sheet: copy rows */
  .copy-row {
    display: flex;
    align-items: center;
    gap: var(--sp-sm);
    padding: var(--sp-sm) var(--sp-md);
    border-radius: var(--r-md);
    background: var(--surface-2);
  }
  .copy-row .grow {
    flex: 1;
    min-width: 0;
    word-break: break-all;
  }
  .copy-row small {
    display: block;
    color: var(--muted);
    font-size: 12px;
    line-height: 16px;
    font-weight: 600;
    letter-spacing: 0.25px;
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
  .btn.small {
    min-width: 88px;
    padding: 0 var(--sp-md);
    font-size: 14px;
  }
  .btn.done {
    border-color: var(--ok);
    color: var(--ok);
  }
  .btn.primary {
    border-color: var(--primary);
    background: var(--primary);
    color: var(--primary-text);
  }
  .btn:disabled {
    opacity: 0.5;
  }
  .actions {
    display: flex;
    gap: var(--sp-sm);
  }
  .actions .btn {
    flex: 1;
  }

  /* Form fields */
  label:not(.check) {
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
  }
  input[type='text'],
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
  fieldset {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: var(--sp-sm) var(--sp-md);
    border: 1px solid var(--line);
    border-radius: var(--r-md);
  }
  legend {
    padding: 0 var(--sp-xs);
    font-size: 14px;
    font-weight: 600;
  }
  .check {
    display: flex;
    align-items: center;
    gap: var(--sp-md);
    min-height: var(--touch-min);
  }
  .check input {
    flex: none;
    width: 22px;
    height: 22px;
    accent-color: var(--primary);
  }

  /* Messages */
  .hint {
    color: var(--muted);
    font-size: 14px;
    line-height: 20px;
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
  .late {
    padding: var(--sp-sm) var(--sp-md);
    border-radius: var(--r-md);
    background: var(--danger-bg);
    color: var(--danger-fg);
    font-weight: 600;
  }
  .total {
    font-size: 20px;
    line-height: 28px;
    color: var(--primary);
  }

  /* Inline edit block */
  .edit {
    display: flex;
    flex-direction: column;
    gap: var(--sp-sm);
    padding: var(--sp-sm) var(--sp-lg) var(--sp-lg);
    border: 1px solid var(--line);
    border-radius: var(--r-lg);
    background: var(--surface);
  }
  .edit[open] {
    gap: var(--sp-sm);
  }
  .edit summary {
    display: flex;
    align-items: center;
    min-height: var(--touch-min);
    color: var(--primary);
    font-weight: 600;
    cursor: pointer;
  }
</style>
