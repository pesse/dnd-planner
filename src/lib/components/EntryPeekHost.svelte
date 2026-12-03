<script lang="ts">
  import { peekedEntry } from '../services/entryPeek';
  import { navigateTo } from '../app/navigation';
  import type { FileEntry } from '../schemas/types';
  import EntryPeekModal from './libraryView/EntryPeekModal.svelte';

  // Erst schließen: die Ungespeichert-Rückfrage des Guards läge sonst unter dem Popup.
  function leave(entry: FileEntry) {
    peekedEntry.set(null);
    void navigateTo(entry);
  }
</script>

{#if $peekedEntry}
  {@const entry = $peekedEntry}
  <EntryPeekModal {entry} onclose={() => peekedEntry.set(null)} onleave={() => leave(entry)} />
{/if}
