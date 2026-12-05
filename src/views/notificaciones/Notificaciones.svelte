<script lang="ts">
  // V16: permission, preferences (days before and hour), pending notices, test and battery guide.
  import { onMount } from 'svelte';
  import { DEFAULT_AVISOS, type AvisosSettings } from '../../app/avisos';
  import {
    OFFSET_CHOICES,
    draftFromSettings,
    hasChanges,
    setTime,
    toSettings,
    toggleOffset,
    validateDraft,
    type AvisosDraft,
  } from '../../app/avisosForm';
  import { DEFAULT_REMINDERS, setReminder, type ReminderSettings } from '../../app/recordatorios';
  import type { NotificationPermissionState } from '../../app/notificationPermission';
  import {
    checkNotificationPermission,
    countPendingNotices,
    countPendingReminders,
    isNotificationsSupported,
    requestNotificationPermission,
    sendTestNotice,
  } from '../../services/notifications';
  import { saveNotificationPermission } from '../../stores/ajustes';
  import {
    loadAvisosSettings,
    loadReminderSettings,
    rescheduleNotices,
    saveAvisosSettings,
    saveReminderSettings,
  } from '../../stores/avisos';
  import { esNotificaciones as t, offsetLabel, resultText, testText } from '../../i18n/notificaciones';
  import Card from '../../ui/Card.svelte';

  type Message = { kind: 'ok' | 'error'; text: string };

  const supported = isNotificationsSupported();
  let permiso = $state<NotificationPermissionState>('unknown');
  let pending = $state(0);
  let pendingReminders = $state(0);
  let reminders = $state<ReminderSettings>(DEFAULT_REMINDERS);
  let saved = $state<AvisosSettings>(DEFAULT_AVISOS);
  let draft = $state<AvisosDraft>(draftFromSettings(DEFAULT_AVISOS));
  let busy = $state(false);
  let message = $state<Message | null>(null);

  const formError = $derived(validateDraft(draft));
  const dirty = $derived(hasChanges(draft, saved));

  function messageOf(e: unknown): string {
    return e instanceof Error ? e.message : String(e);
  }

  // The real permission is read every time (it can change in Android's settings).
  async function refresh(): Promise<void> {
    permiso = await checkNotificationPermission();
    if (supported) await saveNotificationPermission(permiso);
    pending = await countPendingNotices();
    pendingReminders = await countPendingReminders();
  }

  async function loadPrefs(): Promise<void> {
    saved = await loadAvisosSettings();
    draft = draftFromSettings(saved);
    reminders = await loadReminderSettings();
  }

  onMount(() => {
    Promise.all([refresh(), loadPrefs()]).catch((e: unknown) => {
      message = { kind: 'error', text: `${t.actionError}: ${messageOf(e)}` };
    });
  });

  async function run(action: () => Promise<Message>): Promise<void> {
    busy = true;
    message = null;
    try {
      message = await action();
      await refresh();
    } catch (e) {
      message = { kind: 'error', text: `${t.actionError}: ${messageOf(e)}` };
    } finally {
      busy = false;
    }
  }

  function ask(): Promise<void> {
    return run(async () => {
      const state = await requestNotificationPermission();
      await saveNotificationPermission(state);
      if (state !== 'granted') return { kind: 'ok', text: t.permission[state] };
      return { kind: 'ok', text: resultText(await rescheduleNotices()) };
    });
  }

  function savePrefs(): Promise<void> {
    return run(async () => {
      const settings = toSettings(draft);
      await saveAvisosSettings(settings);
      saved = settings;
      const r = await rescheduleNotices();
      return { kind: r.status === 'error' ? 'error' : 'ok', text: `${t.saved} ${resultText(r)}` };
    });
  }

  function toggleReminderSetting(kind: keyof ReminderSettings, on: boolean): Promise<void> {
    return run(async () => {
      const next = setReminder(reminders, kind, on);
      await saveReminderSettings(next);
      reminders = next;
      const r = await rescheduleNotices();
      return { kind: r.status === 'error' ? 'error' : 'ok', text: t.remindersSaved };
    });
  }

  function reschedule(): Promise<void> {
    return run(async () => {
      const r = await rescheduleNotices();
      return { kind: r.status === 'error' ? 'error' : 'ok', text: resultText(r) };
    });
  }

  function test(): Promise<void> {
    return run(async () => ({ kind: 'ok', text: testText(await sendTestNotice()) }));
  }
</script>

<section class="page">
  <a class="back" href="#/">{t.back}</a>
  <h1>{t.title}</h1>

  {#if message}
    <p role={message.kind === 'error' ? 'alert' : 'status'} class="msg {message.kind}">{message.text}</p>
  {/if}

  <Card>
    <h2>{t.permissionTitle}</h2>
    <p class:granted={permiso === 'granted'}>{t.permission[permiso]}</p>
    {#if supported && permiso !== 'granted'}
      <button type="button" class="btn primary" onclick={ask} disabled={busy}>{busy ? t.working : t.ask}</button>
    {/if}
  </Card>

  <Card>
    <h2>{t.prefsTitle}</h2>
    <p class="hint">{t.prefsBody}</p>
    {#each OFFSET_CHOICES as offset (offset)}
      <label class="check">
        <input
          type="checkbox"
          checked={draft.offsets.includes(offset)}
          onchange={() => (draft = toggleOffset(draft, offset))}
        />
        <span>{offsetLabel(offset)}</span>
      </label>
    {/each}
    <label class="field">
      <span>{t.timeLabel}</span>
      <input
        type="time"
        class="num"
        value={draft.time}
        oninput={(e) => (draft = setTime(draft, e.currentTarget.value))}
      />
    </label>
    {#if formError}
      <p role="alert" class="msg error">{t.formError[formError]}</p>
    {/if}
    <button type="button" class="btn primary" onclick={savePrefs} disabled={busy || !dirty || formError !== null}>
      {busy ? t.working : t.save}
    </button>
  </Card>

  <Card>
    <h2>{t.remindersTitle}</h2>
    <p class="hint">{t.remindersBody}</p>
    <label class="check">
      <input
        type="checkbox"
        checked={reminders.registro}
        disabled={busy}
        onchange={(e) => toggleReminderSetting('registro', e.currentTarget.checked)}
      />
      <span>{t.reminderRegistro}</span>
    </label>
    <label class="check">
      <input
        type="checkbox"
        checked={reminders.calculadora}
        disabled={busy}
        onchange={(e) => toggleReminderSetting('calculadora', e.currentTarget.checked)}
      />
      <span>{t.reminderCalculadora}</span>
    </label>
    <p>{t.reminderRespaldo} <a href="#/ajustes/respaldo">{t.reminderBackupLink}</a></p>
    <p class="hint">{t.remindersPending(pendingReminders)}</p>
  </Card>

  <Card>
    <h2>{t.pendingTitle}</h2>
    <p class="num">{t.pendingCount(pending)}</p>
    <p class="hint">{t.pendingNote}</p>
    <button type="button" class="btn" onclick={reschedule} disabled={busy}>{busy ? t.working : t.reschedule}</button>
  </Card>

  <Card>
    <h2>{t.testTitle}</h2>
    <button type="button" class="btn" onclick={test} disabled={busy}>{busy ? t.working : t.test}</button>
  </Card>

  <details class="battery">
    <summary>{t.battery.title}</summary>
    <div class="body">
      <p>{t.battery.intro}</p>
      <ol>
        {#each t.battery.steps as step (step)}
          <li>{step}</li>
        {/each}
      </ol>
      <p class="hint">{t.battery.tip}</p>
    </div>
  </details>
</section>

<style>
  .page {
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
  p {
    margin: 0;
  }
  a {
    color: var(--primary);
    font-weight: 600;
  }
  .back {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    min-height: var(--touch-min);
    text-decoration: none;
  }
  .hint {
    color: var(--muted);
    font-size: 14px;
    line-height: 20px;
  }
  .granted {
    color: var(--ok-fg);
    font-weight: 600;
  }
  .msg {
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
  .field input {
    min-height: var(--touch-min);
    padding: 0 var(--sp-md);
    border: 1px solid var(--line);
    border-radius: var(--r-md);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: 16px;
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
  .btn:disabled {
    opacity: 0.5;
  }
  .battery {
    border: 1px solid var(--line);
    border-radius: var(--r-lg);
    background: var(--surface);
  }
  summary {
    display: flex;
    align-items: center;
    min-height: var(--touch-min);
    padding: 0 var(--sp-lg);
    font-weight: 600;
    cursor: pointer;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
    padding: 0 var(--sp-lg) var(--sp-lg);
  }
  ol {
    margin: 0;
    padding-left: var(--sp-xl);
    display: flex;
    flex-direction: column;
    gap: var(--sp-sm);
  }
</style>
