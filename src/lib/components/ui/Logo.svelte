<script lang="ts">
  let { width }: { width: string } = $props();
</script>

<span class="logo" style:width><img src="/branding/logo.png" alt="DnD Planner" /></span>

<style>
  /* Festes Seitenverhältnis des Bildes: die Einfärbung darüber muss deckungsgleich liegen. */
  .logo {
    display: block;
    position: relative;
    max-width: 100%;
    aspect-ratio: 880 / 160;
  }
  img { display: block; width: 100%; height: 100%; }

  /* Der Schriftzug ist für Pergament gemalt; das Bild dient als Maske, um ihn im dunklen
     Theme heller nachzuziehen. Das Emblem links bleibt frei. */
  .logo::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(to right,
      transparent 17.5%,
      light-dark(transparent, var(--red)) 17.5% 49%,
      light-dark(transparent, var(--ink)) 49%);
    mask: url('/branding/logo.png') 0 0 / 100% 100% no-repeat;
  }
</style>
