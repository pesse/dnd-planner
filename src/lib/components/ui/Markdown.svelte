<script lang="ts">
  import '../../utils/ruleText.css';
  import { renderMarkdown, renderMarkdownInline, renderUntrustedMarkdown, ruleText } from '../../utils/markdown';
  import { spellRefLinks } from './spellRefLinks.svelte';
  import { ruleRefLinks } from './ruleRefLinks.svelte';

  let {
    source = '',
    inline = false,
    untrusted = false,
  }: {
    /** Regeltext; ein Block-Array (Vault-Schemas) wird zusammengefügt. */
    source?: string | string[] | null;
    /** Kein Block-Element erzeugen — für Text, der in einer laufenden Zeile weitergeht. */
    inline?: boolean;
    /** Text aus fremder Hand: kein HTML, keine Bilder, Links nur nach http(s). */
    untrusted?: boolean;
  } = $props();

  let text = $derived(ruleText(source));
  let html = $derived(untrusted ? renderUntrustedMarkdown(text) : inline ? renderMarkdownInline(text) : renderMarkdown(text));
</script>

{#if inline}
  <span class="md md-inline" use:spellRefLinks use:ruleRefLinks>{@html html}</span>
{:else}
  <div class="md" use:spellRefLinks use:ruleRefLinks>{@html html}</div>
{/if}
