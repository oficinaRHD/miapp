<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    href,
    highlight = false,
    tone,
    children,
  }: { href?: string; highlight?: boolean; tone?: 'danger'; children: Snippet } = $props();
</script>

<svelte:element
  this={href ? 'a' : 'article'}
  {href}
  class="card"
  class:highlight
  class:interactive={!!href}
  class:danger={tone === 'danger'}
>
  {@render children()}
</svelte:element>

<style>
  .card {
    display: flex;
    flex-direction: column;
    gap: var(--sp-md);
    padding: var(--sp-lg);
    border: 1px solid var(--line);
    border-radius: var(--r-lg);
    background: var(--surface);
    color: var(--text);
    text-decoration: none;
    box-shadow: var(--shadow);
  }
  .highlight { border: 2px solid var(--primary); }
  .danger { border-color: var(--danger); }
  .interactive { transition: background var(--t-state); }
  .interactive:active { background: var(--surface-2); }
</style>