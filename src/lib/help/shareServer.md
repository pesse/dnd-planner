Damit Spielleitung und Spieler Kampagnen austauschen können, braucht eure Gruppe **einen
gemeinsamen Gruppenserver**. Eine Person richtet ihn einmal ein und verteilt danach eine
Einladung. Das muss nicht die Spielleitung sein, und mehrere Kampagnen können sich einen Server
teilen.

Der Server ist ein kleines Programm auf Cloudflare (ein *Worker*) mit einem Speicher (*R2*). Er
sieht nur verschlüsselte Pakete: Den Schlüssel kennt nur, wer den Kampagnencode hat.

**Kosten:** Der kostenlose Tarif reicht für eine Spielrunde bei Weitem: 100.000 Aufrufe am Tag,
10 GB Speicher, 1 Million Schreib- und 10 Millionen Lesevorgänge im Monat. Ein Spielabend
verbraucht ein paar hundert. R2 lässt sich allerdings nur mit hinterlegter Zahlungsart
einschalten (Kreditkarte oder PayPal). Belastet wird sie erst, wenn diese Grenzen überschritten werden.

Du brauchst etwa 15 Minuten. Am Ende hast du eine **Adresse** und ein **Gruppen-Token**.

## 1. Konto anlegen

Wer schon ein Cloudflare-Konto hat, etwa für die Portraits, überspringt diesen Schritt.

1. [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up) öffnen.
2. E-Mail-Adresse und Passwort eingeben, **Sign up** wählen.
3. Die Bestätigungsmail öffnen und den Link darin anklicken.

Fragt Cloudflare nach einer Domain oder einem Website-Plan: überspringen.

## 2. Speicher anlegen (R2)

1. Im [Cloudflare-Dashboard](https://dash.cloudflare.com/) links **R2 Object Storage** öffnen
   (je nach Ansicht unter **Storage & Databases**).
2. Beim ersten Mal verlangt Cloudflare eine Zahlungsart und die Bestätigung des kostenlosen
   R2-Tarifs. Beides erledigen.
3. **Create bucket** wählen, als Name `dnd-planner-share` eintragen, den Rest so lassen und
   **Create bucket** bestätigen.

## 3. Den Server anlegen (Worker)

1. Links **Workers & Pages** öffnen (je nach Ansicht unter **Compute**).
2. **Create** wählen, dann **Start with Hello World!**.
3. Als Name `dnd-planner-share` eintragen und **Deploy** wählen. Beim allerersten Worker fragt
   Cloudflare nach einer Subdomain für `workers.dev`: einen beliebigen Namen wählen, etwa den der
   Gruppe.
4. **Edit code** wählen. Im Editor den gesamten Beispielcode löschen.
5. In der App im Dialog **Spielgruppen** (Symbol mit den drei Abenteurern oben in der Seitenleiste) **Server-Code kopieren**
   drücken und den Code in den Cloudflare-Editor einfügen.
6. Oben rechts **Deploy** drücken.

## 4. Speicher und Token verbinden

Zurück auf der Seite des Workers (Pfeil oben links im Editor), dort den Reiter **Settings**:

1. Unter **Bindings** **Add** wählen. Im Fenster *Add a binding* links **R2 bucket** anklicken
   und unten rechts **Add Binding** drücken. Der Beispielcode in der Mitte spielt keine Rolle.
   Im nächsten Fenster als *Variable name* genau `BLOBS` eintragen, unter *R2 bucket*
   `dnd-planner-share` auswählen und **Deploy** drücken.
2. Unter **Variables and Secrets** **Add** wählen. *Type* auf **Secret** stellen, als
   *Variable name* genau `GROUP_TOKEN` eintragen.
3. Für den *Value*: in der App im Dialog **Spielgruppen** bei *Gruppen-Token* **Neues Token**
   drücken. Das erzeugt ein Zufallswort, setzt es ins Feld und kopiert es. Hier einfügen und
   **Deploy** bzw. **Save** wählen.

Cloudflare zeigt ein Secret danach nie wieder an. Das ist kein Problem: Das Token steht noch im
App-Feld und landet nach Schritt 5 in der Einladung.

## 5. In der App eintragen

1. Die Adresse des Workers kopieren. Sie steht auf seiner Seite unter **Domains & Routes** und
   sieht so aus: `https://dnd-planner-share.<deine-subdomain>.workers.dev`.
2. Im Dialog **Spielgruppen** einen *Namen* für die Gruppe eintragen, die Adresse in
   *Server-Adresse* einfügen. Das Token steht schon im Feld.
3. **Prüfen und hinzufügen** wählen. Die App fragt den Server einmal an und meldet Fehler sofort.
4. Bei der neuen Gruppe **Einladung kopieren** wählen und den Text an die Gruppe schicken. Die
   anderen fügen ihn bei *Einladung einfügen* ein, fertig.

Die Einladung enthält das Token: nur an die Gruppe geben, nicht öffentlich posten. Das Token
liegt in jeder App im Schlüsselbund des Betriebssystems, nicht im Vault.

## Wenn es nicht klappt

- **„Der Gruppenserver ist nicht erreichbar"**: Die Adresse stimmt nicht, oder der Worker ist
  nicht deployt. Zum Test die Adresse mit `/v1/ping` dahinter im Browser öffnen. Erscheint
  „Gruppen-Token fehlt oder ist falsch", ist der Server erreichbar, und der Fehler liegt woanders.
- **„Einrichtung unvollständig: R2-Bindung mit dem Namen BLOBS fehlt"**: Schritt 4.1 fehlt,
  oder die Variable heißt nicht genau `BLOBS` (Großbuchstaben).
- **„Einrichtung unvollständig: Secret GROUP_TOKEN fehlt"**: Schritt 4.2 fehlt oder der Name ist
  vertippt.
- **„Der Gruppenserver kennt dieses Gruppen-Token nicht"**: Das Token in der App passt nicht
  zum Secret. Im App-Feld **Neues Token** drücken und das Secret in Cloudflare damit
  überschreiben (beim Secret **Edit**).
- **„Zu groß für den Gruppenserver"**: Ein Paket überschreitet 20 MB, meist wegen großer
  Handout-Bilder. Bilder verkleinern, oder unter **Variables and Secrets** eine Variable vom
  Typ *Text* namens `MAX_BYTES` mit einer größeren Byte-Zahl anlegen (50 MB = `52428800`).
- **„Der Gruppenserver ist veraltet"**: Die App braucht nach einem Update eine neuere Fassung. Schritt 3.4–3.6
  wiederholen. Speicher, Bindung und Token bleiben erhalten.

## Mehrere Gruppen

Ein Server kann mehrere Gruppen bedienen: Im Secret `GROUP_TOKEN` mehrere Tokens durch Kommas
getrennt eintragen, eines je Gruppe. Damit lässt sich auch einer Gruppe der Zugang entziehen,
ohne die anderen auszusperren.
