<script lang="ts">
  // V14 "Acerca de": versions and the notice. Read-only.
  import { aboutRows } from '../../app/acerca';
  import { APP_VERSION } from '../../app/version';
  import { RULES_VERSION } from '../../domain/tributos.catalog';
  import { esAcerca as t } from '../../i18n/acerca';
  import Card from '../../ui/Card.svelte';
  import Icon from '../../ui/Icon.svelte';

  const rows = aboutRows({ appVersion: APP_VERSION, rulesVersion: RULES_VERSION });
</script>

<section class="page">
  <a class="back" href="#/ajustes">{t.back}</a>
  <h1>{t.title}</h1>
  <p class="app">{t.appName}</p>

  <Card>
    <dl>
      {#each rows as row (row.key)}
        <div>
          <dt>{t.rows[row.key]}</dt>
          <dd class="num">{row.value}</dd>
        </div>
      {/each}
    </dl>
  </Card>

  <p class="hint">{t.rulesNote}</p>
  <p>{t.offline}</p>

  <Card>
    <h2><Icon name="info" size={20} /> {t.disclaimerTitle}</h2>
    <p>{t.disclaimer}</p>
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
    display: flex;
    align-items: center;
    gap: var(--sp-sm);
    margin: 0;
    font-size: 18px;
    line-height: 24px;
    font-weight: 600;
  }
  p {
    margin: 0;
  }
  .app {
    font-size: 18px;
    font-weight: 600;
    color: var(--primary);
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
    padding-top: 0;
    border-top: none;
  }
  dt {
    color: var(--muted);
  }
  dd {
    margin: 0;
    font-weight: 600;
    text-align: right;
  }
  .hint {
    color: var(--muted);
    font-size: 14px;
    line-height: 20px;
  }
</style>
