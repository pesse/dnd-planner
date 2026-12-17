# Gruppenserver für „Kampagne teilen"

Ein Cloudflare Worker mit R2-Speicher, der verschlüsselte Pakete zwischen Spielleitung und
Spielern weiterreicht. Er sieht nur Chiffrat: Den Schlüssel leitet die App aus dem
Kampagnencode ab, und der Code verlässt die Rechner der Gruppe nie.

Wer den Server betreibt, ist nicht automatisch die Spielleitung. Eine Gruppe kann mehrere
Kampagnen mit wechselnder Spielleitung darauf laufen lassen.

## Einrichten

Ohne Kommandozeile, nur im Cloudflare-Dashboard: Schritt für Schritt in der App unter
Spielgruppen-Symbol (drei Abenteurer) → *Anleitung* (`src/lib/help/shareServer.md`). „Server-Code kopieren" liefert dort den
gebündelten Worker (`npm run share:worker` erzeugt ihn, `verify` prüft, ob er aktuell ist).

Mit wrangler (kostenloser Tarif reicht):

Voraussetzung: ein Cloudflare-Konto. R2 verlangt einmalig eine hinterlegte Zahlungsart, auch
im kostenlosen Kontingent (10 GB Speicher, 1 Mio. Schreib- / 10 Mio. Lesezugriffe im Monat).

```sh
cd share-server
npx wrangler login
npx wrangler r2 bucket create dnd-planner-share
npx wrangler secret put GROUP_TOKEN     # langes Zufallswort, z. B. `openssl rand -base64 24`
npx wrangler deploy
```

`deploy` nennt die Adresse, etwa `https://dnd-planner-share.<konto>.workers.dev`.

Mehrere Gruppen auf einem Server: `GROUP_TOKEN` darf mehrere Token enthalten, durch Kommas
getrennt. Wer ein Token kennt, kann allerdings alle Kampagnen-Postfächer des Servers sehen,
lesen kann er sie ohne Kampagnencode trotzdem nicht.

## In der App

Seitenleiste → Spielgruppen-Symbol: Name, Adresse und Token eintragen, „Prüfen und hinzufügen". Danach
„Einladung kopieren" und den Text an die Gruppe schicken. Die anderen fügen ihn im selben
Dialog ein und müssen Adresse und Token nicht abtippen.

Die Einladung enthält das Token, also nur an die Gruppe geben.

## Grenzen

- `MAX_BYTES` (wrangler.toml) begrenzt ein einzelnes Paket, Standard 20 MB. Große Handout-Bilder
  zählen da hinein.
- Jedes Postfach gehört dem Rechner, der es zuerst beschrieben hat. Wer den Rechner wechselt,
  tritt einfach neu bei.
- Lokal testen ohne Cloudflare: `npm run dev:vault` stellt denselben Server unter
  `http://localhost:1420/__share` bereit, Token `dev`.
