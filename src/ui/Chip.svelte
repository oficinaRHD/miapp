<script lang="ts">
  import Icon from './Icon.svelte';
  import type { IconName, Tone } from './types';

  let { tone = 'neutral', label, icon }: { tone?: Tone; label: string; icon?: IconName } = $props();
</script>

<span class="chip tone-{tone}">
  {#if icon}<Icon name={icon} size={16} />{/if}
  <span>{label}</span>
</span>

<style>
  .chip {
    display: inline-flex;
    align-items: center;
    gap: var(--sp-xs);
    padding: var(--sp-xs) var(--sp-md);
    border-radius: var(--r-full);
    font-size: 12px;
    line-height: 16px;
    font-weight: 600;
    letter-spacing: 0.25px;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .tone-ok { background: var(--ok-bg); color: var(--ok-fg); }
  .tone-warn { background: var(--warn-bg); color: var(--warn-fg); }
  .tone-danger { background: var(--danger-bg); color: var(--danger-fg); }
  .tone-paid { background: var(--paid-bg); color: var(--paid-fg); }
  .tone-omitted { background: var(--omitted-bg); color: var(--omitted-fg); }
  .tone-neutral { background: var(--surface-2); color: var(--muted); }
</style>