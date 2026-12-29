<script lang="ts">
  import { serializeOverrides, serializeThemeDocument } from '../../../src/lib/theme-css';
  import { session } from '@/lib/live';

  /** Shown above the page's own theme until something changes. */
  let { intro }: { intro: string } = $props();

  const { theme, overrides } = session;

  let own = $derived(serializeThemeDocument($theme, $theme.activeModeId).split('\n').slice(0, 11).join('\n'));
  let changes = $derived(serializeOverrides($theme, $overrides));
</script>

<pre class="whitespace-pre-wrap"><code>{changes || `/* ${intro} */\n${own}\n  …\n}`}</code></pre>
