<script lang="ts">
  // Dropdown menu [☰]: replaces the temporary row of links. Closes on navigation, Escape or outside tap.
  import { NAV_ITEMS, activeNav } from '../../app/nav';
  import { router } from '../../app/router.svelte';
  import { esNav as t } from '../../i18n/nav';

  let open = $state(false);
  const active = $derived(activeNav(router.route.path));

  // Any route change closes the menu.
  $effect(() => {
    void router.route.path;
    open = false;
  });
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (open = false)} />

<div class="menu">
  <button
    type="button"
    class="toggle"
    aria-label={open ? t.closeMenu : t.openMenu}
    aria-expanded={open}
    aria-controls="main-menu"
    onclick={() => (open = !open)}
  >
    {open ? '✕' : '☰'}
  </button>

  {#if open}
    <button type="button" class="backdrop" aria-label={t.closeMenu} onclick={() => (open = false)}></button>
    <nav id="main-menu" class="panel" aria-label={t.appName}>
      <ul>
        {#each NAV_ITEMS as item (item.id)}
          <li>
            <a
              href={'#' + item.ruta}
              class:current={active === item.id}
              aria-current={active === item.id ? 'page' : undefined}
            >
              {t.items[item.id]}
            </a>
          </li>
        {/each}
      </ul>
    </nav>
  {/if}
</div>

<style>
  .menu {
    position: relative;
  }
  .toggle {
    width: var(--touch-min);
    min-height: var(--touch-min);
    padding: 0;
    font-size: 1.4rem;
    line-height: 1;
    background: transparent;
    color: inherit;
    border: 1px solid var(--line);
    border-radius: var(--r-md);
    transition: background var(--t-state);
  }
  .toggle:active {
    background: var(--surface-2);
  }
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 10;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: rgba(0, 0, 0, 0.4);
  }
  .panel {
    position: absolute;
    top: calc(100% + var(--sp-sm));
    right: 0;
    z-index: 11;
    width: min(280px, calc(100vw - 32px));
    padding: var(--sp-sm);
    box-sizing: border-box;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--r-lg);
    box-shadow: var(--shadow-lg);
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: 2px;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  a {
    display: flex;
    align-items: center;
    min-height: 48px;
    padding: 0 var(--sp-md);
    border-radius: var(--r-md);
    color: var(--text);
    text-decoration: none;
    font-weight: 500;
    transition: background var(--t-state);
  }
  a:active {
    background: var(--surface-2);
  }
  a.current {
    background: var(--primary-soft);
    color: var(--primary-soft-text);
    font-weight: 700;
  }
</style>
