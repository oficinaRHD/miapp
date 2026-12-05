<script lang="ts">
  // V14 "Apariencia": automatic, light or dark. Saves and applies on each choice.
  import { onMount } from 'svelte';
  import { DEFAULT_TEMA, TEMA_CHOICES, type Tema } from '../../app/apariencia';
  import { esApariencia as t } from '../../i18n/apariencia';
  import { applyTema, loadTema, saveTema } from '../../stores/tema';
  import Card from '../../ui/Card.svelte';

  let tema = $state<Tema>(DEFAULT_TEMA);
  let message = $state<{ kind: 'ok' | 'error'; text: string } | null>(null);

  onMount(() => {
    loadTema()
      .then((v) => (tema = v))
      .catch(() => {});
  });

  async function choose(next: Tema): Promise<void> {
    tema = next;
    applyTema(next);
    try {
      await saveTema(next);
      message = { kind: 'ok', text: t.saved };
    } catch (e) {
      message = { kind: 'error', text: `${t.actionError}: ${e instanceof Error ? e.message : String(e)}` };
    }
  }
</script>

<section class="page">
  <a class="back" href="#/ajustes">{t.back}</a>
  <h1>{t.title}</h1>
  <p class="hint">{t.body}</p>

  {#if message}
    <p class="msg {message.kind}" role={message.kind === 'error' ? 'alert' : 'status'}>{message.text}</p>
  {/if}

  <div class="options" role="radiogroup" aria-label={t.title}>
    {#each TEMA_CHOICES as choice (choice)}
      <Card highlight={tema === choice}>
        <label class="option">
          <input
            type="radio"
            name="tema"
            value={choice}
            checked={tema === choice}
            onchange={() => choose(choice)}
          />
          <span class="text">
            <strong>{t.choices[choice].label}</strong>
            <span class="hint">{t.choices[choice].hint}</span>
          </span>
        </label>
      </Card>
    {/each}
  </div>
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
  .options {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
  }
  .option {
    display: flex;
    align-items: center;
    gap: var(--sp-md);
    min-height: var(--touch-min);
  }
  .option input {
    flex: none;
    width: 22px;
    height: 22px;
    accent-color: var(--primary);
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: var(--sp-xs);
  }
  .text strong {
    font-size: 16px;
    line-height: 24px;
    font-weight: 600;
  }
</style>
