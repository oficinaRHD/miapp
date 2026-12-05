<script lang="ts">
  // V01 Onboarding, 5 steps: welcome, profile, tributos, notifications, year dates.
  // Nothing is stored until the last step; then the permission state, the year's
  // obligations and the completed profile are saved, in that order. The profile goes
  // last so a failure leaves onboarding unfinished and the user can retry (idempotent).
  import {
    NAME_MAX,
    ONBOARDING_TOTAL_STEPS,
    canAdvance,
    draftFromPerfil,
    emptyDraft,
    nextStep,
    onboardingTributos,
    prevStep,
    resetTributos,
    setNotificationPermission,
    setTieneEmpleados,
    setVectorDate,
    setYearMode,
    stepNumber,
    toPerfilInput,
    toggleTributo,
    validateStep,
    type OnboardingStep,
  } from '../../app/onboarding';
  import { buildPlan, groupPlan, patternDates, planSummary, yearOf } from '../../app/yearDates';
  import { holidaysStore } from '../../stores/holidays.svelte';
  import { localISODate } from '../../domain/dates';
  import { obligationKey } from '../../domain/schedule';
  import { esOnboarding as t } from '../../i18n/onboarding';
  import {
    checkNotificationPermission,
    requestNotificationPermission,
  } from '../../services/notifications';
  import { saveNotificationPermission } from '../../stores/ajustes';
  import { addObligationDrafts } from '../../stores/obligaciones';
  import { errorMessage, perfilStore, savePerfil } from '../../stores/perfil.svelte';
  import Card from '../../ui/Card.svelte';

  const tributos = onboardingTributos();
  const today = localISODate(new Date());

  let draft = $state(perfilStore.perfil ? draftFromPerfil(perfilStore.perfil) : emptyDraft());
  let step = $state<OnboardingStep>('bienvenida');
  let showErrors = $state(false);
  let busy = $state(false);
  let failure = $state<string | null>(null);

  const errors = $derived(validateStep(step, draft));

  // Year dates (step 5). Vector dates only count in vector mode.
  const plan = $derived(
    buildPlan({
      holidays: holidaysStore.value,
      activeTributos: draft.tributosActivos,
      today,
      ...(draft.fechasModo === 'vector' ? { vectorDates: draft.fechasVector } : {}),
    }),
  );
  const pattern = $derived(patternDates({ holidays: holidaysStore.value, activeTributos: draft.tributosActivos, today }));
  const groups = $derived(groupPlan(plan));
  const summary = $derived(planSummary(plan));

  async function refreshPermission(): Promise<void> {
    draft = setNotificationPermission(draft, await checkNotificationPermission());
  }

  async function askPermission(): Promise<void> {
    busy = true;
    try {
      draft = setNotificationPermission(draft, await requestNotificationPermission());
    } finally {
      busy = false;
    }
  }

  async function advance(): Promise<void> {
    showErrors = true;
    if (!canAdvance(step, draft)) return;
    const next = nextStep(step);
    if (next) {
      step = next;
      showErrors = false;
      if (next === 'notificaciones') void refreshPermission();
      return;
    }
    busy = true;
    failure = null;
    try {
      await saveNotificationPermission(draft.notificationPermission);
      await addObligationDrafts(plan);
      // Last: once the profile is complete the guard leaves this view.
      await savePerfil(toPerfilInput(draft, true));
    } catch (e) {
      failure = errorMessage(e);
    } finally {
      busy = false;
    }
  }

  function back(): void {
    const previous = prevStep(step);
    if (!previous) return;
    step = previous;
    showErrors = false;
    failure = null;
  }
</script>

<section class="wizard">
  <div class="progress">
    <p class="hint num">{t.stepLabel(stepNumber(step), ONBOARDING_TOTAL_STEPS)}</p>
    <div class="bar" aria-hidden="true">
      <div class="fill" style:width={(stepNumber(step) / ONBOARDING_TOTAL_STEPS) * 100 + '%'}></div>
    </div>
  </div>

  <form
    novalidate
    onsubmit={(e) => {
      e.preventDefault();
      void advance();
    }}
  >
    {#if step === 'bienvenida'}
      <h2>{t.welcomeTitle}</h2>
      <p>{t.welcomeLead}</p>
      <Card>
        <ul class="points">
          {#each t.welcomePoints as point}
            <li>{point}</li>
          {/each}
        </ul>
      </Card>
    {:else if step === 'perfil'}
      <h2>{t.profileTitle}</h2>

      <Card>
        <label for="ob-name">{t.nameLabel}</label>
        <input
          id="ob-name"
          type="text"
          autocomplete="off"
          aria-invalid={showErrors && errors.length > 0}
          bind:value={draft.nombreVisible}
        />
        <p class="hint">{t.nameHint}</p>
        {#if showErrors && errors.includes('name-required')}
          <p class="error" role="alert">{t.nameRequired}</p>
        {/if}
        {#if showErrors && errors.includes('name-too-long')}
          <p class="error" role="alert">{t.nameTooLong(NAME_MAX)}</p>
        {/if}

        <label for="ob-activity-code">{t.activityCodeLabel}</label>
        <input
          id="ob-activity-code"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          bind:value={draft.actividadCodigo}
        />

        <label for="ob-activity-name">{t.activityNameLabel}</label>
        <input
          id="ob-activity-name"
          type="text"
          autocomplete="off"
          bind:value={draft.actividadNombre}
        />

        <label class="check">
          <input
            type="checkbox"
            checked={draft.tieneEmpleados}
            onchange={(e) => (draft = setTieneEmpleados(draft, e.currentTarget.checked))}
          />
          <span>{t.employeesLabel}</span>
        </label>
        <p class="hint">{t.employeesHint}</p>
      </Card>
    {:else if step === 'tributos'}
      <h2>{t.tributosTitle}</h2>
      <p>{t.tributosLead}</p>
      <p class="hint">{t.tributosEventualHint}</p>

      <Card>
        <ul class="tributos">
          {#each tributos as tr (tr.code)}
            <li>
              <label class="check">
                <input
                  type="checkbox"
                  checked={draft.tributosActivos.includes(tr.code)}
                  onchange={() => (draft = toggleTributo(draft, tr.code))}
                />
                <span>
                  <strong>{tr.shortName}</strong>
                  <small>
                    {tr.code} · {t.periodicity[tr.periodicity]}{tr.requiresEmployees
                      ? ` · ${t.withEmployeesTag}`
                      : ''}
                  </small>
                </span>
              </label>
            </li>
          {/each}
        </ul>
      </Card>

      {#if showErrors && errors.includes('tributos-required')}
        <p class="error" role="alert">{t.tributosRequired}</p>
      {/if}
      {#if draft.tributosEditados}
        <button type="button" class="btn" onclick={() => (draft = resetTributos(draft))}>
          {t.resetSuggestion}
        </button>
      {/if}
    {:else if step === 'notificaciones'}
      <h2>{t.notifTitle}</h2>
      <p>{t.notifLead}</p>

      <p role="status" class="status" class:granted={draft.notificationPermission === 'granted'}>
        {#if draft.notificationPermission === 'granted'}
          {t.notifStatusGranted}
        {:else if draft.notificationPermission === 'denied'}
          {t.notifStatusDenied}
        {:else}
          {t.notifStatusUnknown}
        {/if}
      </p>

      {#if draft.notificationPermission !== 'granted'}
        <button type="button" class="btn tonal" onclick={askPermission} disabled={busy}>{t.notifAllow}</button>
      {/if}
    {:else}
      <h2>{t.datesTitle}</h2>
      <p>{t.datesLead(yearOf(today))}</p>

      <Card>
        <label class="check">
          <input
            type="radio"
            name="ob-mode"
            checked={draft.fechasModo === 'patron'}
            onchange={() => (draft = setYearMode(draft, 'patron'))}
          />
          <span>
            <strong>{t.modePattern}</strong>
            <small>{t.modePatternHint}</small>
          </span>
        </label>
        <label class="check">
          <input
            type="radio"
            name="ob-mode"
            checked={draft.fechasModo === 'vector'}
            onchange={() => (draft = setYearMode(draft, 'vector'))}
          />
          <span>
            <strong>{t.modeVector}</strong>
            <small>{t.modeVectorHint}</small>
          </span>
        </label>
      </Card>

      {#if summary.first && summary.last}
        <p class="num">{t.summary(summary.count, summary.first, summary.last)}</p>
      {:else}
        <p>{t.summaryNone}</p>
      {/if}

      {#if draft.fechasModo === 'vector'}
        {#each groups as group (group.code)}
          <fieldset>
            <legend>{group.name}</legend>
            {#each group.rows as row (row.periodoClave)}
              {@const key = obligationKey(row.tributoCodigo, row.periodoClave)}
              <div class="date-row">
                <label for={'ob-date-' + key}>
                  {row.periodoEtiqueta}
                  <small class="num">{t.patternPrefix}: {pattern[key]}</small>
                </label>
                <input
                  id={'ob-date-' + key}
                  type="date"
                  value={draft.fechasVector[key] ?? ''}
                  onchange={(e) => (draft = setVectorDate(draft, key, e.currentTarget.value))}
                />
              </div>
            {/each}
          </fieldset>
        {/each}
      {/if}

      {#if holidaysStore.value.size === 0}<p class="hint">{t.holidaysNote}</p>{/if}
      <p class="hint">{t.estimateNotice}</p>
    {/if}

    {#if failure}
      <p class="error" role="alert">{t.saveError}: {failure}</p>
    {/if}

    <div class="actions">
      {#if prevStep(step)}
        <button type="button" class="btn" onclick={back} disabled={busy}>{t.back}</button>
      {/if}
      <button type="submit" class="btn primary" disabled={busy}>
        {step === 'bienvenida' ? t.start : nextStep(step) === null ? t.finish : t.next}
      </button>
    </div>
  </form>
</section>

<style>
  .wizard,
  form {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
  }
  h2,
  p {
    margin: 0;
  }
  h2 {
    font-size: 24px;
    line-height: 32px;
    font-weight: 700;
    letter-spacing: -0.25px;
  }
  .progress {
    display: flex;
    flex-direction: column;
    gap: var(--sp-xs);
  }
  .bar {
    height: 6px;
    border-radius: var(--r-full);
    background: var(--surface-2);
    overflow: hidden;
  }
  .fill {
    height: 100%;
    background: var(--primary);
    transition: width var(--t-state);
  }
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
  input[aria-invalid='true'] {
    border-color: var(--danger);
    border-width: 2px;
  }
  .check {
    display: flex;
    align-items: center;
    gap: var(--sp-md);
    min-height: var(--touch-min);
  }
  .check input {
    flex: none;
    width: 24px;
    height: 24px;
    accent-color: var(--primary);
  }
  .check small,
  .date-row small {
    display: block;
    color: var(--muted);
    font-weight: 400;
  }
  .points {
    display: flex;
    flex-direction: column;
    gap: var(--sp-sm);
    margin: 0;
    padding-left: var(--sp-xl);
  }
  .tributos {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .tributos li + li {
    border-top: 1px solid var(--line);
  }
  fieldset {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
    margin: 0;
    padding: var(--sp-md);
    border: 1px solid var(--line);
    border-radius: var(--r-lg);
    background: var(--surface);
  }
  legend {
    padding: 0 var(--sp-xs);
    font-weight: 600;
  }
  .date-row {
    display: flex;
    flex-direction: column;
    gap: var(--sp-xs);
  }
  .hint {
    color: var(--muted);
    font-size: 14px;
    line-height: 20px;
  }
  .status {
    padding: var(--sp-sm) var(--sp-md);
    border-radius: var(--r-md);
    background: var(--warn-bg);
    color: var(--warn-fg);
    font-weight: 600;
  }
  .status.granted {
    background: var(--ok-bg);
    color: var(--ok-fg);
  }
  .error {
    padding: var(--sp-sm) var(--sp-md);
    border-radius: var(--r-md);
    background: var(--danger-bg);
    color: var(--danger-fg);
    font-weight: 600;
  }
  .actions {
    display: flex;
    gap: var(--sp-sm);
  }
  .actions .btn {
    flex: 1;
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
    font: inherit;
    font-size: 16px;
    font-weight: 600;
    transition: background var(--t-state);
  }
  .btn.primary {
    border-color: var(--primary);
    background: var(--primary);
    color: var(--primary-text);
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
