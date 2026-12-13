<div align="center">

<img src="public/assets/app-icon-192.png" width="84" alt="Life Ledger">

# Life Ledger

[English](README.md) · [简体中文](README.zh-CN.md) · [Deutsch](README.de-DE.md)

**Was ist heute passiert? Wie fühlst du dich heute?**

Life Ledger ist ein persönliches Tagebuch, das du lokal nutzen oder selbst hosten kannst. Halte fest, wie es dir geht, ordne deine Ausgaben und lies nach, was du dir aufgehoben hast. Am Ende der Woche oder des Monats kannst du in Ruhe zurückblicken: Was hat sich verändert? Was möchtest du beibehalten?

*Verstehe deine Vergangenheit. Gestalte deine Zukunft.*

[**Demo ansehen ↗**](https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=de&local-preview=demo-showcase-v1)　·　[Lokal starten](https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=de)　·　[Mac](https://github.com/zubin-li/life-ledger-deep-review/releases/latest)　·　[Rundgang](docs/SHOWCASE.de-DE.md)

</div>

<a href="docs/SHOWCASE.de-DE.md"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/de-cover.png">
  <img src="docs/images/de-tour.gif" width="100%" alt="Stimmung, ein Spaziergang an der Spree und der Monatsrückblick">
</picture></a>

Lokal ohne Anmeldung. Selbsthosting und KI sind optional. [Standbild](docs/images/de-cover.png)

## Warum Life Ledger?

Viele Produktivitäts-Apps fragen, was du als Nächstes tun sollst. Life Ledger fragt: **Welchen Weg hast du schon zurückgelegt?**

> 15. November · Nach der Arbeit an der Spree entlang nach Hause; schöner Sonnenuntergang.

Du nimmst dir vor, einmal pro Woche pünktlich Feierabend zu machen. Einen Monat später liest du den Eintrag wieder. Hast du dir den Abend wirklich freigehalten?

## Heute festhalten

Wähle deine Stimmung und notiere, was dich bewegt hat. Häng ein Foto an, wenn du magst. An manchen Tagen reicht ein Satz.

<a href="docs/images/gallery/de-01-today.jpg"><img src="docs/images/gallery/de-01-today.jpg" width="100%" alt="Stimmung und Tagespläne"></a>

Verschiebe die Karten für Tagespläne, Gewohnheiten, Fotos oder Fokuszeit, ändere ihre Größe oder blende sie aus. Für den ersten Tagebucheintrag brauchst du kein Ziel.

<a href="docs/images/gallery/de-06-card-library.jpg"><img src="docs/images/gallery/de-06-card-library.jpg" width="100%" alt="Karten auswählen"></a>

## Auf die Woche zurückblicken

In der Zeitleiste findest du den Spaziergang und das Foto vom Fluss wieder. Vergleiche unter „Woche“ deine Pläne mit dem, was du geschafft hast. Im Wochenrückblick ist auch Platz für das, was auf keiner Liste stand.

<a href="docs/images/gallery/de-20-walk.jpg"><img src="docs/images/gallery/de-20-walk.jpg" width="100%" alt="15. November"></a>

<a href="docs/images/gallery/de-02-week.jpg"><img src="docs/images/gallery/de-02-week.jpg" width="100%" alt="Wochenziele und Ergebnisse"></a>

Schau nach ein paar Wochen auf deine langfristigen Ziele. Passt der Plan noch zu deinem Alltag?

## Dein Haushaltsbuch

**Nutze ich dieses Abo überhaupt noch?** Prüfe die Buchungen in der Vorschau, bevor du den Kontoauszug importierst. Verfolge die Ein- und Ausgänge eines Kontos. In der Gesamtansicht werden Umbuchungen zwischen eigenen Konten nicht doppelt gezählt.

<a href="docs/images/gallery/de-08-ledger.jpg"><img src="docs/images/gallery/de-08-ledger.jpg" width="100%" alt="Alle Konten"></a>

Sieh dir Ausgaben nach Kategorien an und prüfe einzelne Buchungen zu Fixkosten und Abos. Händlernamen lassen sich wiederverwenden. Der Import funktioniert ohne KI.

<a href="docs/images/gallery/de-22-subscriptions.jpg"><img src="docs/images/gallery/de-22-subscriptions.jpg" width="100%" alt="Abos und Verlängerungen"></a>

## Gesammelte Ideen und Einblicke · nur mit Cloudflare

Bei der nächsten Abbuchung fällt dir eine Frage wieder ein: **Lohnt sich ein Jahresabo immer?** Lies die Argumente noch einmal, bevor du verlängerst.

<a href="docs/images/gallery/de-19-detail.jpg"><img src="docs/images/gallery/de-19-detail.jpg" width="100%" alt="Lohnt sich ein Jahresabo immer?"></a>

Importiere wöchentlich Karten, die du mit einem anderen Werkzeug aufbereitet hast. Lies Quellen, Faktenchecks und Begründungen nach. Life Ledger liest weder selbstständig deine Lesezeichen noch bewertet es die Aussagen oder verknüpft Karten automatisch mit Buchungen.

## Der Monatsrückblick

**Was ist aus den freien Abenden geworden?** Lies die Einträge nach dem Spaziergang noch einmal. Wie ging es dir? Was hat sich bei deinen Gewohnheiten, Zielen und Ausgaben verändert? Diagramme zeigen dir, wo sich ein zweiter Blick lohnt. Die Gründe kennst du besser.

<a href="docs/images/gallery/de-04-monthly-review.jpg"><img src="docs/images/gallery/de-04-monthly-review.jpg" width="100%" alt="Monatsrückblick"></a>

Hinterlasse dir eine Notiz für den nächsten Monat: „Mittwochabend bleibt frei. Ich muss ihn nicht gleich verplanen.“

## KI auf Wunsch

- **Sprachaufnahme** (nur mit Cloudflare): Cloudflare Workers AI transkribiert deine Aufnahme und erstellt einen Entwurf. Du kannst ihn bearbeiten. Erst beim Speichern landet der Text im Tagebuch.
- **Einmal im Monat sortieren**: Trage in den Einstellungen deinen eigenen Schlüssel für einen beliebigen OpenAI-kompatiblen KI-Dienst ein (DeepSeek, OpenAI, Gemini, Qwen, Kimi u. a.). Importiere einmal im Monat deinen Kontoauszug: Die KI bereinigt Händlernamen und ordnet jede erkennbare Buchung einer Kategorie zu. Was sie nicht sicher weiß, bleibt offen, meist nur wenige Buchungen zum Auswählen. Kein tägliches Buchführen: Eine Sitzung pro Monat zeigt dir klar, wohin dein Geld geflossen ist. Jede KI-Änderung lässt sich rückgängig machen.
- **Was dein Gerät verlässt**: Nur bereinigte, deduplizierte Texte zu Händlern, Zahlungsempfängern und Notizen gehen an den gewählten Dienst (standardmäßig DeepSeek in China). Notizen können trotzdem Personen erkennbar machen. Der Schlüssel bleibt in diesem Browser, außerhalb von Sync und Backups.

## Wo deine Daten liegen

Im lokalen Modus bleiben die Daten in deinem Browserprofil. **Lokaler Speicher ist keine Sicherung.** Exportiere vor einem Gerätewechsel oder dem Löschen von Websitedaten den gesamten Verlauf als JSON und die Fotos monatsweise als `.llmedia`. Bewahre die lesbaren Dateien sicher auf.

Beim Selbsthosting liegen die Daten in der von dir gewählten Cloud. Die Synchronisierung über Cloudflare ist nicht Ende-zu-Ende-verschlüsselt. Wer das Konto verwaltet, kann die Daten möglicherweise lesen. [Datenschutz](PRIVACY.md) · [Sicherung und Wiederherstellung](docs/backup-and-restore.md)

## Loslegen oder selbst hosten

- [Im Browser starten](https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=de), ohne Anmeldung. Auf dem Smartphone kannst du die App zum Startbildschirm hinzufügen. Die [Mac-App](https://github.com/zubin-li/life-ledger-deep-review/releases/latest) läuft lokal oder mit Cloudflare.
- [Cloudflare einrichten](docs/self-hosting.md) für Synchronisierung, Einblicke, optionale Sprachaufnahmen und Lesezugriff auf Google Kalender. [Tencent CloudBase](docs/cloudbase-china.md) bietet eine separate Synchronisierung mit anderem Funktionsumfang.
- [Anleitung](docs/GUIDE.de-DE.md) zu Import, Kartenformaten, Kosten und Entwicklung.

## Bildergalerie

[Desktop und Smartphone im Vergleich →](docs/SHOWCASE.de-DE.md) · Dieselben Szenen in drei Sprachen, ausschließlich mit fiktiven Daten.

## Open Source

[MIT-Lizenz](LICENSE) · [Änderungen](CHANGELOG.md) · [Roadmap](docs/ROADMAP.md) · [Problem melden](https://github.com/zubin-li/life-ledger-deep-review/issues)

Verwende bitte erfundene Beispiele. Hänge keine echten Kontoauszüge, Tagebücher oder Sicherungen an.
