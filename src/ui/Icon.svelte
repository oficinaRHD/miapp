<script lang="ts">
  import type { IconName } from './types';

  let { name, size = 20 }: { name: IconName; size?: number } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
  focusable="false"
>
  {#if name === 'clock'}
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  {:else if name === 'warning'}
    <path d="M12 3 2 21h20z" />
    <path d="M12 10v5M12 18v.01" />
  {:else if name === 'error'}
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v6M12 16.5v.01" />
  {:else if name === 'check'}
    <circle cx="12" cy="12" r="9" />
    <path d="m8 12.5 3 3 5-6" />
  {:else if name === 'omit'}
    <circle cx="12" cy="12" r="9" />
    <path d="M8 12h8" />
  {:else if name === 'info'}
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8v.01" />
  {/if}
</svg>

<style>
  svg {
    flex-shrink: 0;
    vertical-align: middle;
  }
</style>