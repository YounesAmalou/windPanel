<script lang="ts">
  import { DEFAULT_MODE_ID } from '../../../src/lib/theme';
  import { session } from '@/lib/live';

  let { label }: { label: string } = $props();

  const { theme } = session;

  let base = $derived($theme.modes.find((mode) => mode.id === DEFAULT_MODE_ID)?.values ?? {});

  function tokens(values: Record<string, string>): string {
    return Object.entries({ ...base, ...values })
      .map(([name, value]) => `--${name}: ${value}`)
      .join('; ');
  }
</script>

<ul aria-label={label} class="grid grid-cols-2 gap-3 sm:grid-cols-6">
  {#each $theme.modes as mode, index (mode.id)}
    <li class={index < 2 ? 'sm:col-span-3' : 'col-span-1 last:col-span-2 sm:col-span-2 sm:last:col-span-2'}>
      <button
        type="button"
        data-ui
        class="group bg-background text-foreground aria-pressed:outline-primary flex w-full flex-col gap-5 rounded-xl p-5 text-left font-sans outline-offset-2 aria-pressed:outline-3"
        style={tokens(mode.values)}
        aria-pressed={$theme.activeModeId === mode.id}
        onclick={() => session.setMode(mode.id)}
      >
        <span class="flex items-baseline justify-between gap-3">
          <b class="font-heading text-xl font-semibold">{mode.label}</b>
        </span>
        <span class="flex items-end gap-1.5" aria-hidden="true">
          {#each [46, 30, 62, 38, 74, 54] as height, bar (bar)}
            <i
              class={[
                'flex-1 rounded-sm transition-transform duration-300 group-hover:-translate-y-1',
                ['bg-chart-1', 'bg-chart-2', 'bg-chart-3'][bar % 3],
              ]}
              style:height="{height}px"
              style:transition-delay="{bar * 25}ms"
            ></i>
          {/each}
        </span>
        <code class="text-muted-foreground truncate font-mono text-sm">{mode.selector}</code>
      </button>
    </li>
  {/each}
</ul>
