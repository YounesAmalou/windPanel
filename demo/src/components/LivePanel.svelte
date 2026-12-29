<script lang="ts">
  import { writable } from 'svelte/store';
  import ThemePanel from '../../../src/components/ThemePanel.svelte';
  import { session, tab } from '@/lib/live';
</script>

<ThemePanel {session} open={writable(true)} inline expanded="primary" bind:tab={$tab} />
