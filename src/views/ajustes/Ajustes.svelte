<script lang="ts">
  // V14: hub of settings. Only links; no data and no fiscal logic.
  import { AJUSTES_MENU } from '../../app/ajustesMenu';
  import { esAjustes as t } from '../../i18n/ajustes';
  import Card from '../../ui/Card.svelte';
</script>

<section class="page">
  <a class="back" href="#/">{t.back}</a>
  <h1>{t.title}</h1>

  <ul>
    {#each AJUSTES_MENU as entry (entry.id)}
      {@const text = t.entries[entry.id]}
      <li>
        {#if entry.ruta}
          <Card href={'#' + entry.ruta}>
            <div class="item">
              <span class="txt">
                <strong>{text.label}</strong>
                <span class="hint">{text.hint}</span>
              </span>
              <span class="chev" aria-hidden="true">›</span>
            </div>
          </Card>
        {:else}
          <div class="disabled" aria-disabled="true">
            <Card>
              <div class="item">
                <span class="txt">
                  <strong>{text.label}</strong>
                  <span class="hint">{text.hint} {t.soon}.</span>
                </span>
              </div>
            </Card>
          </div>
        {/if}
      </li>
    {/each}
  </ul>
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
  .back {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    min-height: var(--touch-min);
    color: var(--primary);
    font-weight: 600;
    text-decoration: none;
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sp-md);
    min-height: 32px;
  }
  .txt {
    display: flex;
    flex-direction: column;
    gap: var(--sp-xs);
    min-width: 0;
  }
  .txt strong {
    font-size: 16px;
    line-height: 24px;
    font-weight: 600;
  }
  .hint {
    color: var(--muted);
    font-size: 14px;
    line-height: 20px;
  }
  .chev {
    color: var(--muted);
    font-size: 28px;
    line-height: 1;
  }
  .disabled {
    opacity: 0.55;
  }
</style>
