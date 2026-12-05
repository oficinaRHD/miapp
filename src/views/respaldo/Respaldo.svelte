<script lang="ts">
  // V15: export, import and wipe. No fiscal logic here; decisions live in src/app/respaldo.ts.
  import { onMount } from 'svelte';
  import { db } from '../../data';
  import { wipeAllData } from '../../data/backup';
  import { ensureSeed } from '../../data/seed';
  import { nowISO } from '../../data/util';
  import { createAndShareBackup, restoreBackupFromPicker } from '../../services/backupService';
  import { rescheduleNotices } from '../../stores/avisos';
  import { refreshHolidays } from '../../stores/holidays.svelte';
  import { loadPerfil } from '../../stores/perfil.svelte';
  import {
    loadBackupReminder,
    loadIncludePersonal,
    loadLastBackup,
    saveBackupReminder,
    saveIncludePersonal,
    saveLastBackup,
  } from '../../stores/respaldo';
  import {
    backupState,
    isWipeConfirmed,
    parseLastBackup,
    shouldRecordBackup,
  } from '../../app/respaldo';
  import { todayLocal } from '../../app/today';
  import { esRespaldo as t } from '../../i18n/respaldo';
  import Card from '../../ui/Card.svelte';
  import Icon from '../../ui/Icon.svelte';

  type Message = { kind: 'ok' | 'error'; text: string };

  let lastBackup = $state<string | undefined>(undefined);
  let includePersonal = $state(false);
  let reminder = $state(true);
  let busy = $state(false);
  let message = $state<Message | null>(null);
  let confirmImport = $state(false);
  let confirmWipe = $state(false);
  let wipeText = $state('');

  const status = $derived(backupState(lastBackup, todayLocal()));
  const lastDate = $derived(lastBackup ? lastBackup.slice(0, 10) : '');
  const wipeReady = $derived(isWipeConfirmed(wipeText));

  function messageOf(e: unknown): string {
    return e instanceof Error ? e.message : String(e);
  }

  async function loadSettings(): Promise<void> {
    lastBackup = await loadLastBackup();
    includePersonal = await loadIncludePersonal();
    reminder = await loadBackupReminder();
  }

  onMount(() => {
    loadSettings().catch((e: unknown) => {
      message = { kind: 'error', text: `${t.loadError}: ${messageOf(e)}` };
    });
  });

  async function run(action: () => Promise<Message | null>): Promise<void> {
    busy = true;
    message = null;
    try {
      message = await action();
    } catch (e) {
      message = { kind: 'error', text: `${t.actionError}: ${messageOf(e)}` };
    } finally {
      busy = false;
    }
  }

  async function onIncludePersonal(): Promise<void> {
    try {
      await saveIncludePersonal(includePersonal);
    } catch (e) {
      message = { kind: 'error', text: `${t.actionError}: ${messageOf(e)}` };
    }
  }

  async function onReminder(): Promise<void> {
    try {
      await saveBackupReminder(reminder);
      void rescheduleNotices();
    } catch (e) {
      message = { kind: 'error', text: `${t.actionError}: ${messageOf(e)}` };
    }
  }

  function doExport(): Promise<void> {
    return run(async () => {
      const r = await createAndShareBackup(db, { includePersonal });
      if (shouldRecordBackup(r.outcome)) {
        const iso = nowISO();
        await saveLastBackup(iso);
        lastBackup = iso;
      }
      return {
        kind: 'ok',
        text: t.exportDone(r.outcome, r.fileName, r.counts.movimientos, r.counts.obligaciones),
      };
    });
  }

  function doImport(): Promise<void> {
    return run(async () => {
      confirmImport = false;
      const r = await restoreBackupFromPicker(db);
      if (r === null) return { kind: 'ok', text: t.importCancelled };
      await loadPerfil();
      await loadSettings();
      // The most recent backup we know of is the one just restored.
      const iso = parseLastBackup(r.exportadoEn);
      if (iso) {
        await saveLastBackup(iso);
        lastBackup = iso;
      }
      // The restored obligations replace the old ones, so the notices must follow.
      void rescheduleNotices();
      void refreshHolidays();
      return {
        kind: 'ok',
        text: t.importDone(r.counts.movimientos, r.counts.obligaciones, r.preBackupName),
      };
    });
  }

  function doWipe(): Promise<void> {
    return run(async () => {
      confirmWipe = false;
      wipeText = '';
      await wipeAllData(db);
      await ensureSeed(db);
      await loadPerfil();
      await loadSettings();
      // No obligations left: this cancels the pending notices.
      void rescheduleNotices();
      void refreshHolidays();
      return { kind: 'ok', text: t.wipeDone };
    });
  }
</script>

<section class="page">
  <a class="back" href="#/">{t.back}</a>
  <h1>{t.title}</h1>
  <p class="hint">{t.intro}</p>

  {#if message}
    <p role={message.kind === 'error' ? 'alert' : 'status'} class="msg {message.kind}">{message.text}</p>
  {/if}

  <Card tone={status.status === 'due' ? 'danger' : undefined}>
    <h2>{t.lastTitle}</h2>
    {#if status.status === 'never'}
      <p class="warn"><Icon name="warning" size={20} /><span>{t.never}</span></p>
    {:else if status.status === 'due' && status.days !== null}
      <p class="warn"><Icon name="warning" size={20} /><span>{t.lastDue(lastDate, status.days)}</span></p>
    {:else if status.days !== null}
      <p class="okline"><Icon name="check" size={20} /><span>{t.lastOk(lastDate, status.days)}</span></p>
    {/if}
  </Card>

  <Card>
    <h2>{t.exportTitle}</h2>
    <p>{t.exportBody}</p>
    <label class="check">
      <input type="checkbox" bind:checked={includePersonal} onchange={onIncludePersonal} />
      <span>{t.includePersonal}</span>
    </label>
    {#if includePersonal}
      <p class="warn"><Icon name="warning" size={20} /><span>{t.includePersonalWarn}</span></p>
    {/if}
    <label class="check">
      <input type="checkbox" bind:checked={reminder} onchange={onReminder} />
      <span>{t.reminder}</span>
    </label>
    <p class="hint">{t.reminderNote}</p>
    <button type="button" class="btn primary" onclick={doExport} disabled={busy}>
      {busy ? t.exporting : t.exportButton}
    </button>
  </Card>

  <Card>
    <h2>{t.importTitle}</h2>
    <p>{t.importBody}</p>
    {#if confirmImport}
      <p class="warn"><Icon name="warning" size={20} /><span>{t.importWarn}</span></p>
      <p class="hint">{t.importNote}</p>
      <div class="row">
        <button type="button" class="btn primary" onclick={doImport} disabled={busy}>
          {busy ? t.importing : t.importPick}
        </button>
        <button type="button" class="btn" onclick={() => (confirmImport = false)} disabled={busy}>
          {t.cancel}
        </button>
      </div>
    {:else}
      <button type="button" class="btn" onclick={() => (confirmImport = true)} disabled={busy}>
        {t.importButton}
      </button>
    {/if}
  </Card>

  <Card tone="danger">
    <h2>{t.wipeTitle}</h2>
    <p>{t.wipeBody}</p>
    {#if confirmWipe}
      <label class="field">
        <span>{t.wipePrompt}</span>
        <input type="text" bind:value={wipeText} autocomplete="off" autocapitalize="characters" />
      </label>
      <div class="row">
        <button type="button" class="btn danger solid" onclick={doWipe} disabled={busy || !wipeReady}>
          {busy ? t.wiping : t.wipeConfirm}
        </button>
        <button
          type="button"
          class="btn"
          onclick={() => {
            confirmWipe = false;
            wipeText = '';
          }}
          disabled={busy}
        >
          {t.cancel}
        </button>
      </div>
    {:else}
      <button type="button" class="btn danger" onclick={() => (confirmWipe = true)} disabled={busy}>
        {t.wipeButton}
      </button>
    {/if}
  </Card>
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
  .warn,
  .okline {
    display: flex;
    align-items: flex-start;
    gap: var(--sp-sm);
    padding: var(--sp-sm) var(--sp-md);
    border-radius: var(--r-md);
    font-weight: 600;
  }
  .warn {
    background: var(--warn-bg);
    color: var(--warn-fg);
  }
  .okline {
    background: var(--ok-bg);
    color: var(--ok-fg);
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--sp-sm);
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
  .btn.danger {
    border-color: var(--danger);
    color: var(--danger);
  }
  .btn.danger.solid {
    background: var(--danger);
    color: #fff;
  }
  .btn:disabled {
    opacity: 0.5;
  }
</style>
