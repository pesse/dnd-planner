# Analyse: Was ein offizielles Abenteuerbuch über Kampagnenvorbereitung lehrt

Quelle: *The Wild Beyond the Witchlight* (WBtW), komplette D&D-Beyond-Fassung unter
`/mnt/c/dev/privat/dnd-planner/docs/twbtw/` (15 Kapitel, ca. 150 000 Wörter). Ausgewertet wurde die
**Form** des Materials, nicht die Handlung. Verglichen mit dem Stand des DnD Planner vom 2026-12-18.

## 1. Kernbefund in drei Sätzen

1. Ein Abenteuerbuch ist **kein Text, der von vorn nach hinten läuft**. Es ist ein Netz aus *Orten mit
   Schlüssel-IDs* (P14a, L13, M20), an denen *bedingte Inhaltsblöcke* hängen.
2. Zusammengehalten wird das Netz von einem **Weltzustand**. Das Buch kennt dafür nur ein Papierformular,
   den *Story Tracker*. Den Rest muss die SL „im Kopf behalten“, und das ist laut Text selbst die größte
   Reibung.
3. Fast jedes Material hat eine **gestaffelte Sichtbarkeit**: Zu jeder Karte gibt es eine Spielerfassung,
   Handouts gehen an Einzelne oder Untergruppen, NPC-Wissen und Item-Beschreibungen werden durch
   Ereignisse freigeschaltet.

Für den Planner folgt daraus: Das Modell sollte **um Ort, Chronik und Sichtbarkeit herum** gebaut sein,
nicht um „Akt-Markdown + Encounter“. Dabei gilt: Das Buch beschreibt eine *mögliche* Kampagne, nicht die
gespielte (siehe Abschnitt 5).

## 2. Was im Buch steht: die Bausteine

### 2.1 Gerüst eines Kapitels (wiederholt sich in allen fünf Kapiteln)

| Baustein | Beispiel | Zweck |
|---|---|---|
| **„Running This Chapter“** | Kap. 1: „Poster-Map studieren, d8 + Stimmungsmarker bereitlegen“; Kap. 5: „Story Tracker auf Errungenschaften prüfen, Rules of Conduct nachlesen“ | **Vorbereitungs-Checkliste** |
| **„Lost Things in X“** | Verweis auf B19, L16, M22 | Konsequenzen aus dem Setup einspielen |
| **Navigation / Features** | Wasserstand (Hither), Feenkreise (Thither), Nebel 20 ft (Downfall) | Regeln, die im ganzen Gebiet gelten |
| **Arrival** | Vorlesetext + Pflichtbegegnung | Einstieg |
| **Zufallsbegegnungen** | je eine d8-Tabelle mit 8 ausgearbeiteten Mini-Szenen | Füllmaterial, Leben |
| **Orte** (Überland, benannt, verschiebbar) | Slanty Tower, Brigands’ Tollway | Sandbox |
| **Dungeon mit Schlüssel** | Loomlurch L1–L17, Motherhorn M1–M22, Palast P1–P51 (+ Unterbereiche ≈ 65) | Hauptinhalt |

### 2.2 Ein Schlüsselbereich hat fast immer dieselbe Anatomie

1. **Zugang**: Türzustand, Schloss, Schlüsselträger („Granny has the only key“)
2. **Vorlesetext**, oft **zweistufig/bedingt** („If Zargash is present, add:“, „If Skabatha fled, remove…“)
3. **SL-Text** mit Kreaturen (fett = „Werteblock bereitlegen“, häufig als *„X stat block with these changes“*)
4. **benannte Objekte** (Oven, Trapdoor, Cauldron…), Rätsel, Fallen mit DCs
5. **Treasure**
6. **Development**: Konsequenz, die die Welt verändert, oft mit Verweis in ein anderes Kapitel

Pro Kapitel gibt es 11–57 Vorlesekästen und 15–70 Monsterverweise. Insgesamt hat das Buch etwa 280
Vorlesetexte und etwa 20 meist d8-förmige Tabellen.

### 2.3 Weltzustand: was die SL mitführen muss

Das Buch hat genau **ein** Werkzeug dafür, den Story Tracker. Er funktioniert als Paar aus
**Schreibstelle** („notiere auf dem Story Tracker … – nützlich in L5“) und **Lesestelle** („Falls der
Story Tracker sagt, das Horn ist hier …“). Er verfolgt:

- **Setup pro Charakter**: verlorenes Ding, welche Hexe es hat, kleiner Fluch
- **Erworbene Vorteile pro Charakter mit Zielort**: Libellenlenker → M20, Feathereen beeindruckt → P41,
  Knopf an Ernest → Rettung in Prismeer
- **globale Zufallsvariablen**: Ort des Einhornhorns, zu Beginn mit d8 aus 8 Orten quer durchs Buch
  ausgewürfelt
- **NSC-Schicksale**, Titel, Flüche mit Restdauer, Minispiel-Zähler (Theaterstück)

Was der Tracker **nicht** erfasst und das Buch nur als „if X, then Y“-Prosa liefert:

- **Uhren**: 8 Jahrmarktstunden mit festen Ereignissen (Std. 1/4/8); Tagesabläufe der Hexen; Fristen
  (Viro 1 Std., Bavlornas Pakt 8 Tage, Brottor 5 Std.); Wasserstand
- **Leisten**: die Stimmung des Jahrmarkts (≈ 20 Stellen „±1 Stufe“). Am Ende der Leiste wird ein
  Schlüsseltreffen ausgelöst.
- **Ressourcen pro Charakter**: Ticketlochungen, aktive Pakte, Wirkdauern (Süßigkeiten 1 h, Boons 24 h)
- **Wer ist wo**: Hexen fliehen über Kapitel hinweg (Hort → Motherhorn → Palast P47); elf Kinder
  „können sich bewegen“; der Begleitertross
- **Gegenstände als Schlüssel**: Schlüsselringe, Kronen (Löwe/Hirsch öffnen alle Türen mit diesem
  Symbol), Passwörter
- **Offene Verpflichtungen**: Deals mit Hexen, Gegenleistungen nach der *Rule of Reciprocity*
- **Was die Gruppe schon weiß**: Drei NSC erzählen denselben Tagesablauf, und die SL weiß nicht mehr,
  was bekannt ist.
- **Vorher/Nachher-Zustände** ganzer Gebiete (Palast vor und nach Ende der Zeitstarre)
- **Alarmketten mit Reichweite und Verzögerung** (Kampf bei D1 → Wachturm D19 → 6 Bullywugs nach 1 Minute)

Auch die **Enden** sind bedingte Blöcke über Zustände: welcher Hook, welcher Befreiungsweg, wie viele
Hexen leben, wie viele Dretches in P37 getötet wurden, ob Strongheart gerettet ist.

**Stufenaufstieg** läuft über *Meilensteine*, die an Story-Zuständen hängen („erstes Betreten jedes
Reichs“, „erste Begegnung mit jeder Hexe“), nicht an Kämpfen.

### 2.4 NPCs

- **Hauptfiguren** (Anhang B, Fraktionen): Aussehen, Merkmal/Ideal/Bindung/Makel als Ich-Zitat,
  **Schwäche** bzw. **Combat Notes** (Taktik, Flucht), Reittier, Ausrüstung, Werteblock
- **Rollenspielkarten** (Anhang D, 31 Stück): Name + Art, **Kapitel-Tag**, Kurzprofil mit Geheimnis,
  Gesinnung, vier Ich-Zitate, Porträt. Keine Werte. Gedacht zum Ausschneiden und Stapeln hinter dem
  SL-Schirm, sortiert nach Kapitel.
- **im Fließtext**: „was er weiß“ als Liste, **an Bedingungen geknüpft** (Rätsel, Überzeugen DC 9,
  Bezauberung, Gewalt); **Haltung + Kippbedingung** (feindselig → gleichgültig mit Persuasion DC 12);
  **Optionsmenüs** für gewaltfreie Lösungen (Duell / Täuschung / Liebeserklärung / „clever players
  find others“); Verhandlungsmenüs mit je drei Preisen
- Das Buch erkennt die Überlast selbst an („If you feel burdened by all these NPCs …“).

### 2.5 Karten

- **Jede Karte gibt es in zwei Fassungen**, SL und Spieler (`map-2.2-hither.jpg` /
  `map-2.2-hither-player.jpg`). Für Spieler sind Geheimtüren weggelassen, bis sie entdeckt werden.
- **Schlüssel-IDs auf der Karte = Abschnitte im Text.** Die Kartensymbolik trägt Mechanik
  (Kronenschlösser, Golem-Türme mit X).
- **Überlandkarten** haben benannte, ausdrücklich verschiebbare Orte, aber **keine Distanzen und
  Reisezeiten**.
- **Aufdeckung durch Ereignis**: Die Poster-Karte von Prismeer wird erst in Kap. 5 gezeigt. Ein NSC
  zeichnet eine Teilkarte von Loomlurch in den Staub.
- Kap. 1 nutzt die Karte als **Spielbrett**: Zeitleiste und Stimmungsleiste liegen auf dem öffentlichen
  Poster, und für das Schneckenrennen empfiehlt das Buch ein Whiteboard.
- Kartenbezogenes steht im Text: Licht, Deckenhöhe, Türen, Verstecktes mit DC, Alarmradien, bewegliche
  Elemente (Cradlefall teleportiert zwischen L3/L6/L7).

### 2.6 Spielerseitiges Material

| Art | Beispiele | Sichtbarkeit |
|---|---|---|
| Vorlesetext | ~280 Kästen, viele bedingt | live, an alle |
| Handouts | Briefe (L17, M20), Inschriften, Steckbriefe (d8), Shons Bücherliste | ab Fund |
| Rätseltexte | Kessel-Gedicht, Kronen-Rätsel, Mobile ZYBILNA | ab Fund. **Die Lösung NATASHA steht auf dem Handout aus Kap. 1** |
| Porträts | „Printable Images“ in Anhang D/E | ab Begegnung |
| Spielerkarten | Player-Versionen, Poster | gestaffelt |
| **pro Spieler / Untergruppe** | eigener Verlust + Fluch; eigener Vorlesetext für Witchlight Hands; Kindheitserinnerungen | einzeln |
| **geheime Spieler-Eingaben** | Wunschzettel, Angstzettel, SL verwahrt sie | Rückkanal |
| Zufallsmaterial für Spieler | Stagefright-Zeilen (~80) zum Ziehen aus dem Beutel, Spieler würfeln Rollen | live |
| Monsterwissen | RK nach Treffer, TP nur narrativ, Fähigkeiten nach Beobachtung oder INT-Wurf | gestaffelt |
| Items | Beschreibung nach Identifikation, Plot-Bezug geheim | gestaffelt |
| Charakteroptionen | Hintergründe, Völker, Trinket- und Startwurf-Tabellen | ab Start |

### 2.7 Wo die SL am Tisch leidet (zusammengefasst)

1. **Blättern**: Ein Kampf in Motherhorn braucht Bereichstext + Anhang B + Anhang C + MM + Story Tracker
   + Querverweis in ein anderes Kapitel. Pro Seite gibt es 3–6 Querverweise auf Bereichs-IDs ohne Vorschau.
2. **Werteblock-Abwandlungen** („wie X, aber Fey, 27 TP“) setzt die SL im Kopf zusammen.
3. **Bedingte Vorlesetexte** muss sie im Kopf umschreiben.
4. **Viele parallele Uhren** (Kap. 1: Stunde, Stimmung, Tickets, Pakte, zwei Fristen, Positionen bei
   getrennter Gruppe).
5. **Rückwärtssuche**: Ob eine Szene existiert, hängt an Einträgen aus früheren Kapiteln.
6. **Pläne der Gegner** laufen parallel (Charms Raub, Illigs Putsch) und brauchen eine Erinnerung.
7. **Spielergeheimnisse und Handouts** müssen von Hand getrennt und zum richtigen Zeitpunkt aufgedeckt
   werden.

## 3. Verallgemeinert: was gute Kampagnenvorbereitung braucht

1. **Überblick**: Prämisse, Antagonisten und ihre Ziele, Struktur, Stufenplan über Meilensteine,
   Ton/Motive, Sonderregeln des Schauplatzes. *Geheim*, davon abgeleitet ein *Player Primer*.
2. **Einstieg**: alternative Hooks, Setup-Würfe pro Charakter, Auftraggeber mit „was weiß er“.
3. **Orte mit Schlüssel**, Bereiche mit der Anatomie aus 2.2, verknüpft mit einer Karte
   (SL- und Spielerfassung).
4. **Ereignisse**, die nicht an einem Ort hängen: durch eine Uhr ausgelöst (Std. 4: Big Top), durch einen
   Zustand (Stimmung am Ende der Leiste) oder durch Gegnerpläne.
5. **NPCs** in zwei Tiefen (Profil + Spickkarte), mit Wissen, Haltung, Standort und Werten.
6. **Fraktionen**: Ziel, Mitglieder, Beziehungen (veränderlich), Ressourcen, gemeinsame Mechanik.
7. **Werteblöcke** inklusive Abwandlung, direkt dort, wo sie gebraucht werden.
8. **Zufallstabellen**, deren Ergebnis zu einem festen Zustand werden kann.
9. **Gedächtnis der Welt**: was passiert ist, was offen ist (Fristen, Versprechen, Pläne), wer wo ist, was die Gruppe weiß.
10. **Handouts** mit gezieltem Empfänger und Zeitpunkt, dazu ein Rückkanal für geheime Spieler-Eingaben.
11. **Enden** als bedingte Blöcke, plus Fortsetzungs-Haken.
12. **Session-Gedächtnis**: Was ist passiert, was weiß die Gruppe, was ist offen.

Sichtbarkeit in **vier Stufen**:
- **öffentlich ab Start**
- **freigeschaltet durch Ereignis**
- **pro Spieler oder Untergruppe**
- **immer geheim**

Die Sichtbarkeit gilt **pro Feld**, nicht pro Datei: Name und Porträt eines NPC sind öffentlich, sein
Geheimnis nie. Ein bekanntes Geheimnis ist freigeschaltet.

## 4. Abgleich mit dem DnD Planner heute

| Bedarf | Heute | Lücke |
|---|---|---|
| Orte/Bereiche mit Schlüssel | nur Freitext im Akt; Marker-Token mit SL-Notiz | **kein Typ „Bereich“**, kein Link Marker ↔ Text |
| bedingte Inhalte | `{spieler}`/`{sl}` an Überschriften | keine Buch-Hinweise am Ort, kein Bezug zum Gespielten |
| Gedächtnis / Story Tracker | `progress.json` (Kapitel abgehakt), Encounter-Status, Freitext „Offene Fäden“ | **keine Chronik, keine Fäden** |
| Uhren, Leisten, Fristen, Ingame-Zeit | – | fehlt |
| Ereignisse (zeit-/zustandsgesteuert) | – | fehlt |
| NPCs | gutes Schema (Rolle, Status, Aussehen, Persönlichkeit, Motivation, Geheimnis, Mini-Statblock) | kein Wissen mit Bedingung/„bekannt“, keine Haltung, kein Standort, keine Spickkarte, kein Kapitel-Tag |
| Fraktionen | nur Prompttext | fehlt |
| Werteblock-Abwandlung | Monster per Slug | keine „Basis + Änderungen“ |
| Zufallstabellen | – | fehlt |
| Karten SL/Spieler | Nebel, Licht, Ebenen, Spieler-Ausschnitt, versteckte Tokens | kein zweites Kartenbild (Spielerfassung), keine Bereichsmarker mit Inhalt |
| Live-Durchführung | Spielerfenster lokal (Beamer), Initiative, TP, Würfel, Handouts/Monsterbilder einblenden | kein Bereichs-Panel, kein Session-Log, **nur lokal** |
| Teilen | E2E-verschlüsselter Briefkasten, manuelles Veröffentlichen; Dokumente, NPC-Grunddaten, Handouts | keine Freigabe pro Spieler, kein Push, keine Karte remote, kein Rückkanal, kein Journal |
| Session | Markdown-Protokoll | kein Plan, kein automatisches Log, keine Verknüpfung |
| Abenteuer-Import | Kampagnen-Vorlage + Spieler-Ausgabe (Hellfire Club von Hand) | kein Importer |

Die Grundlagen sind gut: Spielerfenster mit gefiltertem Zustand, Nebel, Ebenen, Sichtbarkeit pro
Abschnitt, verschlüsseltes Teilen, Vorlagen mit Spieler-Ausgabe. Es fehlt die **mittlere Schicht**
zwischen Bibliothek und Freitext: Ort, Zustand und Ereignis.

## 5. Leitprinzipien

### 5.1 Vorlage ist nicht Durchführung

Das Buch ist eine **Vorhersage** der Autoren: „wenn die Gruppe X tut, passiert Y“. Am Tisch passiert
regelmäßig Z. Die Gruppe verbündet sich mit der Hexe, statt sie zu bekämpfen, ein Nebencharakter wird
zur Hauptfigur, die Gruppe verlässt Prismeer für drei Sessions. Daraus folgt:

- **Was passiert ist, ist die Wahrheit, nicht das Buch.** Die Kampagne hat ihre eigene Geschichte,
  das Buch bleibt Nachschlagewerk und Materiallager.
- **Keine Zustandsmaschine.** Flags, Zähler und ausgewertete Bedingungen bilden nur ab, was die Autoren
  vorhergesehen haben. Für alles andere sind sie blind oder sogar falsch. Die „wenn …“-Stellen des Buchs
  werden deshalb als **Hinweis angezeigt**, nie automatisch ausgewertet.
- **Der Zustand der Welt ist Erzählung**, keine Variable. Er steht in einer Chronik in Sätzen, an den
  Dingen, die er betrifft.
- **Improvisation ist gleichrangig mit Vorbereitung.** Alles, was die Vorbereitung anlegen kann, muss
  sich auch live in Sekunden anlegen lassen: Ort, Figur, Marker, Faden, Handout. Unvollständige
  Einträge sind erlaubt und werden später nachgepflegt.
- **Abweichen kostet nichts.** Vorlageninhalte lassen sich übernehmen, ändern, verwerfen oder ignorieren.

### 5.2 Am Tisch wird analog gespielt

- Nur die SL hat den Planner offen. Die Spieler spielen **ohne Geräte**, mit gedruckten
  Charakterbögen.
- Die Live-Karte läuft als **zweites Fenster auf dem Beamer** (gibt es heute schon). Kein Online-Spiel,
  keine entfernten Spieler.
- Spielerseitiges Material geht also auf zwei Wegen hinaus:
  1. **am Tisch**: Beamer (Karte, Bilder, Handouts, Vorlesetext) und **Druck** (Handouts, Karten in der
     Spielerfassung, Porträts)
  2. **zwischen den Sessions**: das vorhandene verschlüsselte Teilen (Journal, Handouts, Karten zum
     Nachlesen)
- Kein Rückkanal von Spielern in den Planner. Geheime Spielerzettel bleiben Papier.

### 5.3 Erst ohne KI

Die Grundfunktionen müssen ohne KI vollständig tragen. KI-Hilfen (Abgleich, Improvisation,
Zusammenfassung) kommen, wenn überhaupt, später obendrauf.

## 6. Vorschlag: Zielbild für den Planner

### 6.1 Zwei Schichten

```
Vorlage (Buch, Pack)                       Kampagne (die eigene, frei)
├─ Kapitel, Schauplätze, Bereiche   ──►     ├─ Orte (übernommen, geändert oder neu)
├─ NPCs, Fraktionen, Werteblöcke    ──►     ├─ Figuren, Gruppen (übernommen, geändert oder neu)
├─ Handouts, Tabellen, Karten       ──►     ├─ Handouts, Karten (mit eigenem Aufdeckungsstand)
└─ „wenn …“-Hinweise, Enden                 ├─ Chronik: was passiert ist (Sätze, je Session)
                                            ├─ Fäden: was offen ist (Versprechen, Pläne, Fristen, Rätsel)
                                            └─ Sessions: Plan + Log + Journal
```

- Pro Inhalt ist sichtbar, ob er **unberührt, gespielt, verändert oder verworfen** ist. Das ersetzt das
  heutige Abhaken von Kapiteln.
- Eine selbst erfundene Kampagne hat nur die rechte Seite und ist gleichwertig nutzbar.
- Wie „übernommen“ technisch aussieht (Verweis oder Kopie), steht in Abschnitt 7.

### 6.2 Orte und Bereiche

- Ein **Ort** (Bereich, Raum, Siedlung, Landmarke) ist ein Notizblatt mit optionalen Abschnitten:
  Vorlesetext, SL-Notizen, Kreaturen, Objekte/Rätsel/Fallen, Schatz. Er kann aus dem Buch kommen oder in
  zehn Sekunden live entstehen („Die Gruppe geht in die Taverne, die es nicht gibt“).
- **Ort ↔ Kartenmarker**: Ein Marker auf der Karte kann einen Ort tragen; ein Klick öffnet dessen Blatt.
  Ein Marker lässt sich während der Session setzen und erst danach mit Inhalt füllen.
- Die **„wenn …“-Stellen des Buchs** stehen als markierte Hinweise im Blatt („Buch: Falls Skabatha
  geflohen ist, entfällt das Pferd“). Die SL liest und entscheidet selbst.
- **Encounter** bleiben Bausteine, die an einem Ort, an einem Ereignis oder frei hängen können.
  Werteblock-Abwandlungen („wie X, aber Fey, 27 TP“) werden fertig zusammengesetzt angezeigt.

### 6.3 Chronik statt Weltzustand

- Die **Chronik** ist eine Liste freier Einträge (Satz oder Absatz) mit Session und Zeitpunkt, optional verknüpft mit Figuren,
  Orten oder Charakteren: „Bavlorna ist nach Loomlurch geflohen.“ „Mira hat Ernest einen Knopf gegeben.“
- **Erfassen geht schnell**: freie Eingabe im Live-Modus, ein Klick auf einen Abschnitt des Ortsblatts
  („ist passiert“ übernimmt dessen Text als Vorschlag), Ergebnis eines Kampfes. Alles landet als
  editierbarer Satz in der Chronik.
- **An den Dingen sichtbar**: Das Blatt einer Figur zeigt ihre Chronik-Einträge („tot seit Session 7“).
  Ein Ort zeigt, was dort geschehen ist.
- **Story Tracker, aber lebendig**: Hinweise des Buchs wie „nützlich in L5“ stehen am Zielort als
  Buch-Hinweis. Ein Chronik-Eintrag kann von Hand mit einem Ort verknüpft werden und erscheint dann
  dort, wenn die SL ihn öffnet.

### 6.4 Fäden statt Flags

Ein **Faden** ist alles, was offen ist und nicht vergessen werden darf: ein Versprechen der Gruppe, ein
Plan eines Gegners, eine Frist, eine unbeantwortete Frage, ein Fluch mit Restdauer, eine Rivalität.

- Er besteht aus einem Satz, optional einer Frist oder **Fortschrittsuhr** (Segmente, die die SL
  füllt), und optional Verknüpfungen zu Figuren, Orten und Charakteren.
- Die SL legt ihn jederzeit an: aus der Vorlage („Bavlornas Pakt: 8 Tage“), aus der Chronik („daraus
  wird ein Faden“) oder spontan („der Wirt schuldet der Gruppe einen Gefallen“).
- Er endet so, wie es am Tisch passiert: erfüllt, gebrochen, vergessen oder umgedeutet.
- Die **Jahrmarktstunden und die Stimmungsleiste** aus Kap. 1 sind einfach Uhren. Die SL bedient sie
  nach Gefühl und kann sie auf dem Beamer einblenden, wie das Poster im Buch.

### 6.5 Figuren und Gruppen

- **Schnell-Figur live**: Name + ein Satz + optional Werteblock-Vorlage („Wache“). Ausbauen geht später.
- **Wissen der Figur** als freie Liste. Ein Eintrag lässt sich als „der Gruppe erzählt“ abhaken; das
  landet in der Chronik. So weiß die SL, was die Gruppe schon kennt.
- Haltung zur Gruppe, Standort und Geheimnisse sind Notizen, keine Felder mit fester Logik.
- **Spickkarte** (Rollenspielkarte des Buchs) im Live-Modus beim passenden Ort, auch druckbar.
- **Gruppen/Fraktionen** als lose Sammlung von Figuren mit Ziel und eigenen Fäden.

### 6.6 Vorbereitung

- **Session-Plan als Notizblatt**: Was könnte heute passieren? Die SL zieht Orte, Figuren, Handouts,
  Encounter und Fäden in den Plan.
- Daraus bündelt die App eine **Spielmappe**: Ortsblätter, Spickkarten, Werteblöcke, offene Fäden, die
  den Plan betreffen. Am Bildschirm und als Druck.
- **Druck für die Spieler**: Handouts, Porträts und Karten in der Spielerfassung, gesammelt für die
  Session.
- Kapitel-Checkliste (wie „Running This Chapter“): Werteblöcke, Gebietsregeln, Handouts und Buch-Hinweise
  eines Kapitels auf einen Blick.

### 6.7 Durchführung: Karte als Cockpit

- **Klick auf einen Marker** öffnet das Ortsblatt neben der Karte: Vorlesetext, Buch-Hinweise,
  Kreaturen, Spickkarten, Würfe.
- **Auf den Beamer legen**: Kartenausschnitt mit Nebel, Bild, Handout, Porträt, optional Vorlesetext
  oder eine Uhr.
- **Freie Leinwand**: Marker, Notizen und Zeichnungen lassen sich spontan setzen. Eine leere Karte
  genügt, wenn die Gruppe ins Unvorbereitete geht.
- **Live-Leiste**: Schnelleingabe für die Chronik, laufende Uhren, offene Fäden der Szene, Schnell-Figur,
  Zufallstabelle würfeln.
- **Session-Log entsteht nebenbei** aus Chronik-Einträgen, Kämpfen, gezeigten Handouts und betretenen
  Orten. Nach der Session kürzt die SL es und gibt einen Teil als Journal frei.

### 6.8 Mit Spielern teilen (zwischen den Sessions)

- **Spieler-Journal**, das mitwächst: freigegebene Chronik, bekannte Figuren (Porträt, Name, bekannte
  Fakten), besuchte Orte, Handouts, offene Fäden, die die Gruppe kennt (Quest-Log).
- **Freigabe pro Inhalt**, optional an einzelne Spieler (eigener Fluch, eigene Erinnerung).
- **Karten in der Spielerfassung** mit dem Aufdeckungsstand der letzten Session.
- Technik: der vorhandene verschlüsselte Briefkasten, keine Echtzeit nötig.

### 6.9 Abenteuer-Import

Die D&D-Beyond-HTML ist gut maschinenlesbar:
- Vorlesetexte sind als `text--quote-box` markiert, Regel-Sidebars als `text--rules-sidebar`.
- Monster stehen als `monster-tooltip`-Links, Tabellen als `table-compendium`.
- Bereichsüberschriften tragen die Schlüssel-IDs.
- Karten liegen jeweils als SL- und Spielerbild vor.

Ein Importer füllt nur die **Vorlagenschicht**: Kapitel → Schauplatz → Ort mit Abschnitten,
„wenn …“-Stellen als Hinweise, Figuren aus Anhang B/D, Werteblöcke, Tabellen, Karten. Die Bilder liegen
nicht im Ordner, nur als Links. Buchinhalte bleiben ein lokaler Import bzw. ein Entwicklungs-Pack.

## 7. Entscheidung: Vorlage verweisen oder kopieren?

**Heute** kopiert `buildCampaign` die Vorlage beim Anlegen. Ändert ein Pack die Vorlage, meldet
`TemplateUpdateNotice` das per Fingerabdruck, und `rebuildFromTemplate` baut die Kampagne neu. Dabei
gehen alle eigenen Änderungen verloren, nur Charaktere und abgehakte Kapitel bleiben.

### A. Verweisen (Kampagne speichert nur Abweichungen)

Pro:
- Korrekturen und Nachlieferungen im Pack kommen bei unveränderten Inhalten von selbst an.
- „Unberührt/verändert“ ist ohne Zusatzaufwand bekannt.
- Die Kampagne bleibt klein; mehrere Kampagnen aus demselben Buch teilen sich den Inhalt.

Contra:
- Jede Ansicht muss zwei Quellen zusammenführen: Editoren, Live-Karte, Druck, Teilen. Das ist
  Komplexität an jeder Stelle, für immer.
- Granularität des Überschreibens ist schwer: ganzer Ort oder einzelner Abschnitt? Ändert das Pack einen
  Abschnitt, den die SL schon überschrieben hat, entsteht ein Konflikt.
- Die Kampagne hängt am Pack. Wird es entfernt, umbenannt oder ändern sich IDs, fehlen Inhalte.
- Die Dateien im Vault sind allein nicht mehr lesbar (nur Teilstücke), was Git und das Lesen von Hand
  erschwert.
- Steht quer zum Prinzip „Abweichen kostet nichts“: Abweichungen werden zum Sonderfall.

### B. Kopieren (wie heute)

Pro:
- Eine Quelle, normale Dateien, alles frei editierbar, robust gegen Pack-Änderungen.
- Passt zu voller Freiheit: Die Kampagne gehört vollständig der SL.
- Kein neuer Mechanismus nötig.

Contra:
- Korrekturen im Pack kommen nicht an; heute hilft nur der Neubau, der eigene Änderungen verwirft.
- „Unberührt/verändert“ braucht einen Vergleich mit der Vorlage.
- Ein ganzes Buch (≈ 300 Orte, Bilder) bläht jede Kampagne auf.

### C. Mittelweg: Kopie mit Herkunftsvermerk

- Kopiert wird wie heute, aber **jede Datei vermerkt ihre Herkunft** (Vorlagen-ID + Fingerabdruck beim
  Kopieren).
- „Unberührt/verändert“ ergibt sich aus dem Vergleich mit dem Fingerabdruck.
- Bei einem Pack-Update werden **unberührte Dateien still aktualisiert**. Nur veränderte Dateien melden
  „Die Vorlage hat sich geändert“ und bieten einen Vergleich an. Der Neubau der ganzen Kampagne entfällt.
- Große Binärdaten (Kartenbilder, Porträts) bleiben Verweise ins Pack, weil sie selten geändert werden.

**Entschieden: C.** Die Kampagne bleibt so frei und robust wie bei B, und man bekommt den Hauptvorteil
von A (Pack-Korrekturen) ohne dessen dauerhafte Komplexität.

## 8. Reihenfolge (Vorschlag)

1. **Ort + Kartenmarker** samt Ortsblatt neben der Live-Karte; Spielerfassung der Karte als zweites Bild.
2. **Chronik** mit Schnelleingabe im Live-Modus, sichtbar an Figuren und Orten; Session-Log daraus.
3. **Fäden + Uhren**, live anlegbar, in der Live-Leiste und auf dem Beamer.
4. **Session-Plan + Spielmappe + Druck für Spieler.**
5. **Figuren-Ausbau**: Schnell-Figur, Wissen + „erzählt“, Spickkarte.
6. **Kopie mit Herkunftsvermerk** (Abschnitt 7) und Übernahmestatus.
7. **Spieler-Journal** über das vorhandene Teilen.
8. **Importer** (WBtW, danach Hellfire Club ins neue Modell).

## 9. Entscheidungen

- **Vorlage**: Kopie mit Herkunftsvermerk (Abschnitt 7, Variante C).
- **Chronik**: frei. Ein Eintrag darf ein Satz oder ein ganzer Absatz sein, Verknüpfungen sind optional.
- **Migration**: keine automatische Migration. Bestehende Kampagnen bleiben im alten Format lesbar; einzelne
  Kampagnen werden bei Bedarf später auf Wunsch umgestellt.
