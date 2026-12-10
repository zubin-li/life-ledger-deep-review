<div align="center">
  <img src="public/assets/app-icon-192.png" width="96" height="96" alt="Life Ledger App-Symbol" />
  <h1>Life Ledger · Deep Review</h1>
  <p><strong>Verstehe deine Vergangenheit. Gestalte deine Zukunft.</strong></p>
  <p><em>Ein persönliches Reflexionssystem, das dir hilft, deine Vergangenheit zu verstehen – nicht nur deine Zukunft zu planen.</em></p>

  <p>
    <strong><a href="README.md">English</a></strong> ·
    <strong><a href="README.zh-CN.md">简体中文</a></strong> ·
    <strong><a href="README.de-DE.md">Deutsch</a></strong>
  </p>

  <p>
    <a href="https://zubin-li.github.io/life-ledger-deep-review/?mode=local&amp;lang=de">
      <img src="https://img.shields.io/badge/Jetzt_verwenden-Nur_lokal-1f6f54?style=for-the-badge" alt="Life Ledger jetzt im lokalen Modus verwenden" />
    </a>
    <a href="https://github.com/zubin-li/life-ledger-deep-review/releases/latest">
      <img src="https://img.shields.io/badge/Download-macOS_Apple_Silicon-1d1d1f?style=for-the-badge&amp;logo=apple&amp;logoColor=white" alt="Apple-Silicon-App für macOS herunterladen" />
    </a>
    <a href="https://deploy.workers.cloudflare.com/?url=https://github.com/zubin-li/life-ledger-deep-review">
      <img src="https://deploy.workers.cloudflare.com/button" alt="Auf Cloudflare bereitstellen" />
    </a>
  </p>
</div>

<p align="center">
  <strong>Mit einem Coding-Agent bereitstellen oder aktualisieren:</strong>
  <a href="docs/deploy-with-codex.md">English</a> ·
  <a href="docs/deploy-with-codex.zh-CN.md">简体中文</a> ·
  <a href="docs/deploy-with-codex.de-DE.md">Deutsch</a>
</p>

<p align="center">
  <img src="docs/images/demo-preview/de-desktop/de-08-ledger-v21.png" width="100%" alt="Life Ledger 2.1 Finanzen: Monatsüberblick, Kategorien und Schnellerfassung" />
</p>

<p align="center">
  <strong>Sprich drei Minuten. Verwandle Kalender, Gewohnheiten, Stimmung und Erinnerungen in eine private Reflexion.</strong><br />
  <sub>Nutze Life Ledger sofort in einem Browser oder hoste es selbst für eine private Synchronisierung.</sub>
</p>

<table>
  <tr>
    <td width="33%"><strong>Mühelos festhalten</strong><br />Hake Gewohnheiten ab, lies Kalenderkontext ein oder verwandle eine kurze Sprachnotiz in eine bearbeitbare Reflexion.</td>
    <td width="33%"><strong>Den ganzen Weg sehen</strong><br />Verbinde einen Tag mit der Woche und dem Monat, ohne den menschlichen Zusammenhang hinter den Trends zu verlieren.</td>
    <td width="33%"><strong>Die Kontrolle behalten</strong><br />Bleibe lokal, hoste deine Synchronisierung selbst und exportiere deine vollständige Historie jederzeit.</td>
  </tr>
</table>

<p align="center">
  <a href="https://zubin-li.github.io/life-ledger-deep-review/?mode=local&amp;lang=de"><strong>Private Demo ausprobieren</strong></a> ·
  <a href="https://github.com/zubin-li/life-ledger-deep-review/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22"><strong>Am nächsten Release mitbauen</strong></a> ·
  <a href="https://github.com/zubin-li/life-ledger-deep-review/discussions"><strong>Mitdiskutieren</strong></a>
</p>

## Warum Life Ledger?

Die meisten Produktivitätswerkzeuge fragen, was du als Nächstes tun solltest.

Life Ledger fragt, was du bereits erlebt hast.

Es bietet einen ruhigen Ort für tägliche Gewohnheiten, Stimmung, Prioritäten und wöchentliche Reflexionen. So werden kleine Alltagserlebnisse nach und nach zu einer nachvollziehbaren Geschichte deiner persönlichen Entwicklung.

Das Ziel ist nicht, das Leben in Zahlen zu verwandeln.

Das Ziel ist, es klarer zu verstehen.

Mit der Zeit werden deine Daten wertvoller als einzelne Notizen oder erledigte Aufgaben. Sie zeigen, wie du denkst, wächst, Schwierigkeiten begegnest und dich weiterentwickelst.

Life Ledger folgt einem einfachen Grundsatz:

> **Deine Daten gehören dir. Deine Geschichte gehört dir.**

Nutze Life Ledger vollständig lokal, stelle es in deinem eigenen Cloudflare-Konto bereit oder exportiere deine Daten jederzeit.

Es gibt keine zentrale Plattform, keine Werbung und keine zentrale Datenbank.

## Deep Review

Deep Review ist die Methode hinter Life Ledger.

Statt immer mehr Informationen zu sammeln, fördert sie eine regelmäßige Reflexion.

Aus kleinen täglichen Einträgen entstehen Wochenrückblicke. Aus Wochenrückblicken entsteht ein besseres Verständnis für den Monat. Mit der Zeit werden Monate zu einer persönlichen Geschichte, in der Entwicklung sichtbar bleibt, statt in Vergessenheit zu geraten.

Es geht nicht um Produktivität.

Es geht um Perspektive.

## KI-gestützte Reflexion

Life Ledger hält deinen Weg fest. KI hilft dir, ihn zu verstehen.

In einer selbst bereitgestellten Cloudflare-Version verwandelt **Schnell aufnehmen** einen gesprochenen Check-in in eine klare, bearbeitbare Tagesreflexion. Eine Live-Pegelanzeige warnt vor einem zu leisen Mikrofon; aktuelle Gewohnheiten, Fokusthemen und Ziele dienen als privater Wortschatzkontext. Cloudflare Workers AI entfernt sprachliche Wiederholungen, korrigiert wahrscheinliche Erkennungsfehler nur bei eindeutigem Kontext und ordnet ausschließlich das, was du tatsächlich gesagt hast. Erst nach deiner Bestätigung wird der Entwurf zum heutigen Journal hinzugefügt.

Ein zusätzlicher AI-API-Schlüssel ist nicht erforderlich. Die Aufnahme wird nur vorübergehend verarbeitet und weder in Life Ledger noch in D1, Synchronisierungsdaten oder Sicherungen gespeichert. Nur der von dir bestätigte Text wird Teil deiner Historie.

KI soll Reflexion nicht ersetzen, sondern sie bedeutungsvoller machen.

> **Hinweis zur Bereitstellung:** Die KI-Sprachreflexion ist bewusst nur in der selbst bereitgestellten Cloudflare-Version verfügbar. Die lokale und die CloudBase-Version bleiben ohne KI vollständig nutzbar.

## Funktionen

- Money zeigt integrierte Markenlogos und erkennt weitere Händlernamen aus Kontoauszügen. Eigene Gutschriften für Lebenshaltungskosten zählen als sonstige Einnahmen; frühere automatische Umbuchungszuordnungen werden korrigiert. Shopping, Lebensmittel und Gastronomie erscheinen nicht als Abo-Vorschläge. Eintrag bearbeiten → Anzeigename speichert den Händlernamen für frühere und künftige Einträge; Leeren stellt die automatische Benennung wieder her.

- Tägliche Gewohnheiten mit anpassbaren Zielen und Gültigkeitsdatum
- Schreibgeschützter Tageskalender, Stimmung, Journal und Ereignisnotizen; in der **Tages**-Ansicht der Zeitleiste erscheint ein **Reflexions-Streak**, wenn an aufeinanderfolgenden Tagen Tagebuch oder Stimmungsgründe erfasst wurden; bei Finanz- und Stimmungsdaten optional ein **30-Tage Stimmung vs. Ausgaben**-Chip mit Link zum Stimmungs-Streudiagramm im **Rückblick**; leerer Feed mit Hairline-Leerzustand und **Heutige Reflexion schreiben** (Monatsfilter ohne Treffer: horizontale search-empty-Karte); **Kalender**-Modus bei leerem Monat mit gleichem Button, Seitenleistenliste mit Quiet-Karte bei Filter ohne Treffer
- **Heute-Quer-Einblicke (Demo-Showcase):** Unter **Grundlagen** optional ein rollierender **30-Tage**-Vergleich der Ausgaben an Tagen mit hoher vs. niedriger Gewohnheits-Erfüllung plus Link zum Gewohnheits-vs.-Ausgaben-Streudiagramm im **Rückblick**; unter **Stimmung** bessere vs. niedrigere Stimmungstage mit Link zum Stimmung-vs.-Ausgaben-Streudiagramm (gleiche Datenbasis wie im Rückblick)
- Sprachtranskription und KI-gestützte Überarbeitung mit bearbeitbarer Vorschau
- Wochenziele, Checklisten, Wochenrückblicke und archivierte Notizen; leere Wochenziele, leerer Wochenrückblick und leere Langfristziele zeigen Hairline-Leerzustände mit **Erstes Wochenziel hinzufügen**, **Wochenrückblick beginnen** bzw. **Langfristziel hinzufügen**; nur in der **aktuellen Woche** kann der Seitenkopf denselben rollierenden **30-Tage Gewohnheit × Ausgaben**-Chip wie auf **Heute** zeigen (Link zum Gewohnheits-Streudiagramm im **Rückblick**); **Diese Woche · Einblicke** zeigt als fünfte Kachel **Ausgaben diese Woche** (Mo–heute, öffnet Finanzen) mit Hinweis **gg. Vorwoche (gleicher Zeitraum)**; die **Fokuszeit**-Kachel nennt Tage mit Tagebuch oder Ereignissen und den Vergleich **gg. Vorwoche (gleicher Zeitraum)** in Tagen; die **Abschlussrate**-Kachel vergleicht Gewohnheits-Abschluss in Prozentpunkten **gg. Vorwoche (gleicher Zeitraum)**
- Monatsrückblick mit Gewohnheitsvergleich sowie Linien- und Balkendiagrammen; leere Gewohnheitswerte, Metrikvergleich, Detailtabelle und leerer Monatsrückblick nutzen Hairline-Leerzustände mit **Gewohnheiten anlegen**, **Heute einchecken** bzw. **Rückblick beginnen**; unter **Monatsausgaben** zeigt die Ausgaben-Zahl einen Hinweis **gg. Vormonat (gleicher Zeitraum)**; **Ausgaben**, **Einnahmen** oder **Saldo** (oder **Finanzen öffnen**) antippen öffnet **Finanzen** im gleichen Rückblick-Monat; bei Ausgaben, aber noch zu wenig Tagen für Streudiagramme, ein leiser Leerzustand mit drei antippbaren Pills (**Stimmung notieren** / **Gewohnheiten abhaken** / **Ausgabe erfassen**) plus **Auf Heute erfassen**
- **Finanzen:** **Heute → Ausgaben heute** — Betrag antippen öffnet **Schnellbuchung** (Notiz + Kategorie-Chip, letzte Zeilen, Link zur vollen Statistik); die **Finanzseite** zeigt Monatsübersicht, Einnahmen-/Ausgabenverteilung, Fixkosten, Abos und eine schlanke Liste (**FLIP** beim Aufklappen eines anderen Tages); **Seitenwechsel** in der Sidebar nutzt die **View Transitions API** (Richtungs-Crossfade, Fallback bei reduced motion); **Kategorien aus Notiz** (zh/en/de, lernt aus Korrekturen), **gruppiert** (Essen, Wohnen, Gesundheit & Versicherung, Freizeit & Abos, Finanzen) mit einem Auswahlfeld und einer Kategorieverwaltung; Navigation **Heute → … → Finanzen → Rückblick** (**⌘5**); **M** fokussiert Schnellerfassung — `state.ledger` mit Backup/Cloud-Sync
- Die Finanzseite zeigt einen kompakten Einnahmen-/Ausgabenverlauf über zwölf Monate; ein Monatsklick aktualisiert die Seite. Die drehbare Verteilungskarte zeigt Ausgaben oder Einnahmekategorien, wichtigste Zahler; Erstattungen mindern die Ausgaben und erscheinen auf der Einnahmenseite nur als Hinweis. Leere Konten erscheinen nicht in der Auswahl. Fixkosten stehen in kompakten Zeilen, Abos in Kacheln; bestätigte Posten und Vorschläge lassen sich umgruppieren, die Auswahl wird mit dem Kontobuch gespeichert und synchronisiert. Im Rückblick stehen zwölf Monate oder der gesamte Verlauf, Kategoriebeträge des gewählten Monats mit Monatsdurchschnitt und Differenz sowie Tagesausgaben mit beschrifteten Achsen und erklärtem Fixkostenschalter.
- Fixkosten und Abos zeigen tatsächliche Abbuchungen des gewählten Monats, abweichende vereinbarte Beträge sowie Monatssumme und monatliche Schätzung. Fehlende Kreditkartenauszüge werden mit Zeitraum und Importzugang gemeldet; bis zum Import zählen Rückzahlungen als Ausgaben. Das Händlersymbol in Buchungsdetails oder Fixkosten-/Abozeilen öffnet die Auswahl von Marke, Kategoriesymbol oder Initialen samt Standardwiederherstellung. Die Wahl gilt für alle Buchungen dieses Händlers und bleibt beim Neuladen und bei Sicherung/Import erhalten (Sicherungsformat 4).
- Oberhalb der Finanzseite ein, mehrere oder alle Konten auswählen; die Auswahl bleibt auf diesem Gerät und gilt für Monatssummen, Kategorien, Verlauf und Buchungen. Interne Umbuchungen werden ausgeblendet, Geld über die Auswahlgrenze als Zu- oder Abfluss gezeigt. Bei einem importierten Kreditkartenkonto sind Rückzahlungen Umbuchungen; Einkäufe zählen einmal. Bestätigte Inhabernamen bleiben über Importe erhalten. Buchungsdetails zeigen den Grund der automatischen Kategorie; manuelle Änderungen löschen ihn.
- Nach dem monatlichen Auszugsimport zeigt **Zu prüfen** für die gewählten Konten Montag–Sonntag-Wochen aus den letzten zwei Monaten mit Buchungen. Ältere Buchungen stehen unter einer eingeklappten Zeile **Früher · N** und zählen nicht zur Zahl am Einstieg. Eine Kategorie wählen (auch Sonstiges) entfernt die Buchung und merkt sich den Händler; die gemeinsame Zuordnung gilt nur für weitere Ausgaben bzw. Einnahmen desselben Händlers. **Feste Einnahmen** und **Sonstige Einnahmen** ergeben zusammen die Gesamteinnahmen. Jede historische Gutschrift gilt als fest, wenn derselbe Zahler in derselben Währung in zwei weiteren Monaten innerhalb von je zwei Monaten davor oder danach ähnliche Beträge (±10 %) überweist. **Einstellungen → Feste Einnahmen & Abos** zeigt in den letzten vier Auszugsmonaten aktive Quellen und eigene Ergänzungen, mit Schaltern, Händlerauswahl und Entfernen/Ignorieren. Bankabos werden nach Währung und Betrag getrennt in den Einstellungen gespeichert und erzeugen keine Buchungsvorlagen; vorhandene manuelle Vorlagen behalten ihren Buchungsablauf.
- **Optionales KI-Aufräumen (Web und Mac):** Finanzen → Einstellungen speichert den eigenen DeepSeek-Schlüssel (standardmäßig aus), mit Verbindung testen, Schlüssel vergessen und Namen aufräumen. Nur bereinigte, deduplizierte Händler-/Empfänger- und Notiztexte gehen in Paketen mit höchstens 200 Texten an DeepSeek-Server in China; Beträge, Daten, Kontonummern, IBANs und bekannte Kontoinhabernamen werden nicht gesendet. Der Schlüssel bleibt im localStorage dieses Geräts, außerhalb von Kontobuch, Synchronisierung und Sicherung/Export. Zu prüfen → Mit KI vorschlagen zeigt kurze Namen und Kategorien vorab; nur markierte Zeilen anwenden, einmal rückgängig machen. Originalnotizen bleiben beim Bearbeiten sichtbar. Namen aufräumen ändert keine Kategorien; keine Hintergrundanfragen. Eigene Kategorienamen bleiben lokal und sind in der Vorschau auswählbar.
- Validierte JSON-Sicherung und geführte Wiederherstellung, einschließlich früherer Exportformate
- Benutzeroberfläche auf Englisch, vereinfachtem Chinesisch und Deutsch
- Helles, dunkles und systemabhängiges Erscheinungsbild
- Installierbare PWA mit offline verfügbarem App-Grundgerüst
- Optionale Apple-Silicon-App für macOS mit lokalem und verbundenem Cloud-Modus
- Optionale geräteübergreifende Synchronisierung über Cloudflare Access und D1
- Optionaler schreibgeschützter Google-Kalender aus bis zu zwei Konten
- Stimmungsfarbiger Kalender und optionale Erledigungs-Heatmap
- Private Fotoerinnerungen mit JPEG-, PNG-, WebP-, HEIC- und HEIF-Unterstützung, Zeitleiste und monatliche `.llmedia`-Sicherung in der Cloudflare-Version
- Kompakte langfristige Einträge in der Desktop-Seitenleiste
- Optionale Tencent-CloudBase-Synchronisierung für Festlandchina
- Responsive, von Apple inspirierte Oberfläche für Desktop und Mobilgeräte

<details open>
<summary><strong>Neu in Life Ledger 2.0</strong></summary>

- **Heute wird zum Karten-Arbeitsbereich.** Wetter mit Stundenkurve, Stimmung, Grundlagen, Gewohnheits-Heatmap, Fokus, letzte Tage, Monat, Fotowand und Tageskalender sind Karten, die du unter **Karten bearbeiten** hinzufügen, entfernen, ziehen und in der Größe ändern kannst. Das Layout bleibt gespeichert; beim ersten Besuch erscheint ein ausblendbarer Hinweis über **Karten bearbeiten** mit Shortcut zur Widget-Bibliothek. **Fertig** nach dem Bearbeiten löst einen kurzen Erfolgsimpuls an Leiste und **Karten bearbeiten** aus.
- **Alle Seiten neu gestaltet.** Woche (Rückblick, Erledigtes, Ziele), Horizont (Phasen nebeneinander), Zeitleiste (Tag/Woche/Monat, Fotos, Kalender – jeder Tag lässt sich bearbeiten), Monatsrückblick und Gewohnheiten folgen einer Designfamilie mit passender Bewegung.
- **Eine lokale Version, die leer startet.** Die rein lokale Web-App, die Mac-App und die Android-App starten leer: Beispieldaten werden nie mit deinen Einträgen vermischt. Ein Gerät, das noch die alten fiktiven Beispieldaten enthält, entfernt sie beim nächsten Start. Lokale Version schon vor den Beispieldaten genutzt? Deine früheren Einträge liegen als Sicherung in diesem Browser – **Einstellungen → Frühere Einträge wiederherstellen** holt sie zurück.
- **Vollständiger Sprachwechsel.** Oberfläche, Dialoge, Bedienhilfen-Beschriftungen und Beispieldaten wechseln sofort zwischen Englisch, vereinfachtem Chinesisch und Deutsch.
- **Einstellungen an einem Ort.** Erscheinungsbild (hell/dunkel/System) und Schrift liegen in den Einstellungen; standardmäßig Apple-Systemschriften.
- **Cloud-Version darunter unverändert.** Cloudflare Access, D1-Synchronisierung, Fotos und schreibgeschützter Google Kalender bleiben gleich; keine Migration nötig.

Vorherige Version nötig? Der Tag `v1.3.0` bleibt erhalten – siehe [Zurück zu 1.3](.github/releases/v2.0.0.md#roll-back-to-13).

[Vollständige Hinweise zu 2.0 lesen →](https://github.com/zubin-li/life-ledger-deep-review/releases/tag/v2.0.0)

</details>

## Produkt-Tour

<table>
  <tr>
    <td width="50%"><img src="docs/images/demo-preview/de-desktop/de-02-week-v6.png" alt="Woche: Rückblick, Erledigtes und Ziele" /></td>
    <td width="50%"><img src="docs/images/demo-preview/de-desktop/de-03-horizon-v6.png" alt="Horizont: langfristige Phasen nebeneinander" /></td>
  </tr>
  <tr>
    <td><strong>Wochenrichtung</strong><br />Der Wochenrückblick steht neben dem, was wirklich erledigt wurde; Ziele bleiben eine ruhige Liste.</td>
    <td><strong>Langfristiger Horizont</strong><br />Phasen stehen nebeneinander, jede mit Plänen und Schritten – die Richtung bleibt sichtbar.</td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/demo-preview/de-desktop/de-07-timeline-v6.png" width="78%" alt="Private Zeitleiste für Stimmung, Reflexion und Fotos" />
</p>
<p align="center"><strong>Eine private Erinnerungslinie.</strong> Tage, Wochen und Monate von oben nach unten lesen; jeder Tag lässt sich öffnen und bearbeiten.</p>

<p align="center">
  <img src="docs/images/demo-preview/de-desktop/de-08-ledger-v21.png" width="78%" alt="Finanzen: Monatsüberblick, Kategorien und Schnellerfassung" />
</p>
<p align="center"><strong>Integrierte Finanzübersicht.</strong> Schnellerfassung, CSV-Import mehrerer Banken und Amex-XLSX, Budgets – verbunden mit Heute und Monatsrückblick. Konto je Datei bestätigen, Überschneidungen und Umbuchungen prüfen und alles gemeinsam importieren oder rückgängig machen.</p>

<p align="center">
  <img src="docs/images/demo-preview/de-mobile/de-01-today-v6.png" width="22%" alt="Heute-Karten auf dem Smartphone" />
  <img src="docs/images/demo-preview/de-mobile/de-08-ledger-v21.png" width="22%" alt="Geld auf dem Smartphone" />
  <img src="docs/images/demo-preview/de-mobile/de-07-timeline-v6.png" width="22%" alt="Zeitleiste auf dem Smartphone" />
  <img src="docs/images/demo-preview/de-mobile/de-04-monthly-review-v6.png" width="22%" alt="Monatsrückblick auf dem Smartphone" />
</p>

<p align="center"><strong>Für jede Bildschirmgröße.</strong> Karten ordnen sich einspaltig, die untere Leiste übernimmt die Navigation, der Bearbeitungsmodus funktioniert mit Touch.</p>

<p align="center"><a href="docs/SHOWCASE.de-DE.md"><strong>Den vollständigen Produktüberblick für Desktop und Smartphone ansehen →</strong></a></p>

<sub>Die Screenshots zeigen einen fiktiven dreimonatigen Beispiel-Arbeitsbereich – keine echten persönlichen Daten.</sub>

## Nutzungsarten

| Variante | Geeignet für | Eigene Domain nötig | Einstiegskosten |
|---|---|---:|---:|
| Nur lokale PWA | Ein Gerät, keine Einrichtung | Nein | Kostenlos |
| Vollständige Cloudflare-Version | Internationales Self-Hosting mit Sync, KI-Spracheingabe, Fotos und optionalem Kalender | Nein | 0 $ innerhalb der Freikontingente; Zahlungsmittel für R2 erforderlich |
| Tencent CloudBase | Zugriff und private Synchronisierung in Festlandchina | Für persönliche Tests nicht nötig | Kostenlose Umgebung |
| macOS-Desktop-MVP (Tauri) | Native Mac-Hülle mit Lokal/Cloud-Auswahl | Nein | Lokaler Build |

### 1. Jetzt verwenden – ohne Einrichtung

Öffne **[Life Ledger – nur lokal](https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=de)** in einem aktuellen Browser. Du brauchst weder Konto noch Download, Terminal, Node.js oder Cloud-Konfiguration.

Sie startet leer. Hast du die lokale Version vor 2.0 genutzt, wurden deine früheren Einträge nicht gelöscht: Sie liegen als Sicherung in diesem Browser, und **Einstellungen → Frühere Einträge wiederherstellen** setzt sie wieder ein.

Deine Einträge werden automatisch in diesem Browser auf diesem Gerät gespeichert. Auf dem Smartphone kannst du im Browsermenü **Zum Home-Bildschirm** oder **App installieren** wählen. Dadurch erhältst du eine bildschirmfüllende PWA, deren App-Grundgerüst auch offline verfügbar bleibt.

Bevor du Gerät, Browser oder Browserprofil wechselst, öffne **Sicherung und Wiederherstellung**, exportiere **Gesamter Verlauf**, übertrage die JSON-Datei privat und stelle sie auf dem neuen Gerät wieder her. Dieselbe URL synchronisiert nicht automatisch mehrere Geräte. Für Live-Synchronisierung nutzt du Cloudflare oder CloudBase. Weitere Hinweise stehen unter [Sicherung und Wiederherstellung](docs/backup-and-restore.md).

#### Offline-Vorschau auf dem Desktop

Das GitHub-ZIP bleibt für Quellcode und Desktop-Vorschau verfügbar: **Code → Download ZIP** auswählen, entpacken und `OPEN-LIFE-LEDGER.html` öffnen. Im direkten Dateimodus sind PWA-Installation, Service Worker und Cloud-Synchronisierung absichtlich deaktiviert. Für die langfristige Nutzung auf iPhone oder Android ist dieser Weg nicht empfohlen.

Für eine zuverlässigere lokale Browser-Adresse ohne Projektabhängigkeiten kannst du im Repository-Verzeichnis einen kleinen Server starten:

```bash
python3 -m http.server 4173 --directory public
```

Öffne anschließend `http://localhost:4173`.

### 2. Entwicklungsmodus

```bash
git clone https://github.com/zubin-li/life-ledger-deep-review.git
cd life-ledger-deep-review
npm install
npm run dev
```

Öffne die von Wrangler angezeigte lokale Adresse. Beim ersten Start wird das lokale D1-Schema angelegt. Dieser Modus ist für Änderungen an der Worker-API oder Tests der D1-Integration gedacht.

### 3. Eigene Kopie erstellen

Nutze auf GitHub **Use this template**. Das neue Repository besitzt einen unabhängigen Verlauf und kann angepasst werden, ohne Daten mit diesem Projekt zu teilen.

### 4. Mit Cloudflare bereitstellen

Wähle oben **Deploy to Cloudflare**. Cloudflare kopiert das öffentliche Repository und führt dich durch das Erstellen oder Verbinden des Workers, der D1-Datenbank und des privaten R2-Fotobuckets der vollständigen Version, bevor Migration und Bereitstellung erfolgen. Bereits vorhandene Ressourcen sollen wiederverwendet werden. Beim ersten R2-Setup wird ein nutzungsabhängiges Abonnement aktiviert: Der Checkout beginnt derzeit bei 0 $, und normale persönliche Nutzung sollte im Freikontingent bleiben; Mehrverbrauch ist jedoch kostenpflichtig. Die Schutzgrenzen der App sind kein hartes Ausgabenlimit des Cloudflare-Kontos.

Aktiviere nach der Bereitstellung Cloudflare Access:

1. Öffne in Cloudflare **Workers & Pages**.
2. Wähle den neuen Worker `life-ledger-deep-review`.
3. Öffne **Settings → Domains & Routes**.
4. Wähle neben der `workers.dev`-Route **Enable Cloudflare Access**.
5. Erlaube nur deine E-Mail-Adresse oder vertrauenswürdige Haushaltsmitglieder.
6. Kopiere den **Application Audience (AUD) Tag** der Access-Anwendung.
7. Hinterlege unter **Settings → Variables and Secrets**: `TEAM_DOMAIN` als `https://<dein-team>.cloudflareaccess.com` und `POLICY_AUD` als kopierten AUD-Tag.
8. Öffne die App und authentifiziere dich einmal. Anschließend verwendet die Cloud-Synchronisierung die verifizierte Access-Identität.

Dieselbe Bereitstellung enthält automatisch die Workers-AI-Bindung für **Schnell aufnehmen**. Pro Konto gelten drei Aufnahmen und insgesamt 20 Aufnahmeminuten pro UTC-Tag, bei höchstens 10 Minuten pro Aufnahme. Dadurch bleibt die persönliche Nutzung vorhersehbar. Cloudflare kann Freikontingente und Preise ändern; prüfe vor einer Nutzung mit vielen Personen das eigene Dashboard.

Die vollständige Cloudflare-Ausgabe speichert komprimierte Fotoerinnerungen in einem privaten R2-Bucket und kann Google Calendar optional schreibgeschützt einbinden. Dafür werden ein eigener Google-OAuth-Webclient und vier Cloudflare-Secrets benötigt; das Repository enthält keine gemeinsamen Google-Zugangsdaten. Schritte, R2-Kostengrenzen und Datenschutzdetails stehen unter [Self-Hosting](docs/self-hosting.md).

Die vollständige Anleitung findest du unter [Self-Hosting](docs/self-hosting.md) und [Cloudflare Access einrichten](docs/cloudflare-access.md). Soll ein Coding-Agent die Bereitstellung oder Aktualisierung übernehmen, kopiere den [deutschen Codex-Bereitstellungsprompt](docs/deploy-with-codex.de-DE.md); er inventarisiert und verwendet bestehende Ressourcen, hält bei der R2-Abrechnungsentscheidung an und prüft alle Dienste vor der Erfolgsmeldung.

### 5. Mit Tencent CloudBase in Festlandchina bereitstellen

CloudBase ist die empfohlene Variante für Festlandchina. Statische Dateien, E-Mail-OTP-Anmeldung und eine nur für den Ersteller zugängliche Dokumentensammlung laufen in deiner eigenen CloudBase-Umgebung.

Für persönliche Tests reicht die zugewiesene Adresse `*.tcloudbaseapp.com`; zu Beginn sind weder Domainkauf noch ICP-Registrierung nötig. Die aktuelle kostenlose Umgebung arbeitet mit einem monatlichen Ressourcenkontingent und muss regelmäßig manuell verlängert werden. Da sich Bedingungen ändern können, prüfe bitte die verlinkten offiziellen Preisangaben.

Das Repository enthält:

- die CloudBase-CLI-Konfiguration in `cloudbaserc.json`;
- einen Synchronisierungsadapter für das CloudBase Web SDK v3;
- einen Build für Git-basierte Bereitstellung mit `npm run build:cloudbase`;
- eine lokale Ein-Befehl-Bereitstellung mit `npm run deploy:cloudbase`.

Einmalig sind drei Sicherheitseinstellungen in der Konsole erforderlich: eine kostenlose Dokumentdatenbank-Umgebung anlegen, E-Mail-OTP aktivieren und `life_ledger_states` mit der Berechtigung **Nur der Ersteller darf lesen und schreiben** erstellen. Diese Schritte dürfen nicht durch Browsercode automatisiert werden, weil dafür Administrator-Zugangsdaten offengelegt werden müssten.

Die vollständige Anleitung steht im [CloudBase-Leitfaden für Festlandchina](docs/cloudbase-china.md); eine ausführliche chinesische Fassung gibt es [hier](docs/cloudbase-china.zh-CN.md).

### 6. macOS-Desktop-MVP (optionale Hülle)

Das Repository enthält jetzt eine erste Tauri-v2-macOS-Hülle mit zwei klaren Optionen:

- **Lokal auf diesem Mac**: gebündeltes Frontend, kein Konto, lokale Speicherung.
- **Mit Cloud verbinden**: öffnet nur deine eigene validierte Life-Ledger-Deployment-URL.

Im lokalen Desktop-Fenster nutzt JSON-Export/Import native macOS-Dateidialoge, inklusive iCloud-Drive-Ordnern.

**Life Ledger für Mac 3.1:** `Life-Ledger-3.1.0-mac-arm64.zip` aus dem **[Mac-3.1.0-Release](https://github.com/zubin-li/life-ledger-deep-review/releases/tag/mac-v3.1.0)** laden (Apple Silicon), entpacken und **Life Ledger** in „Programme“ ziehen. Die App ist nicht notarisiert: beim ersten Start **Systemeinstellungen → Datenschutz & Sicherheit → Trotzdem öffnen**. Lokal auf diesem Mac ohne Konto, oder mit deiner eigenen Cloud verbunden (Anmeldung per E-Mail-Code): Einträge, Fotos, Name und Profilbild sind dann auf Mac, Browser und Handy gleich. Moduswechsel jederzeit unter **Einstellungen → Daten → Zum Sync-Modus / Zum lokalen Modus wechseln**. Anleitung: [docs/macos-cloud.md](docs/macos-cloud.md). Build-Hinweise: [docs/macos-desktop.md](docs/macos-desktop.md).

**Tastatur:** In der Menüleiste **Darstellung → Geld** (**⌘5**) und **Darstellung → Einblicke** (**⌘8**); von jeder Seite **M** für **Geld** mit Fokus auf die Schnellerfassung (wie in der lokalen Web-Edition).

## Einblicke importieren

Die Seite **Einblicke** gibt es nur im Cloud-Arbeitsbereich. Die lokale Seite und das lokale Fenster der Mac-App zeigen sie nicht. Sie hält Wochenkarten, die ein externes Werkzeug erzeugt (zum Beispiel ein Skript über gespeicherte Screenshots oder Notizen). Über **Importieren** eine JSON-Datei laden; sie synchronisiert sich wie die übrigen Daten. Jede Karte kann *Zustimmen*, *Zweifel* oder *Umgesetzt* sein; ein erneuter Import derselben Woche ersetzt die Karten und behält die Markierungen. Bis zu drei Karten mit `"top": true` erscheinen im Wochenbereich unter den Wochen-Einblicken.

```json
{"format": "life-ledger-insights", "version": 1, "week": "2026-W46",
 "items": [{"id": "w46-01", "title": "…", "core": "…", "category": "Career", "credibility": "Research-backed", "top": true,
   "quote": "…", "review": {"verdict": "部分成立", "flaws": ["孤例外推"], "generalisation": "…", "boundary": "…"},
   "fact_check": {"status": "verified", "note": "…", "url": "https://…"}}]}
```

Nur `id` und `title` sind nötig. Jeder Eintrag darf `"images": [{"name": "…", "data": "data:image/jpeg;base64,…"}]` tragen; die Bilder liegen beim Foto-Wand-Speicher (Cloud: dein privater Speicher; lokal und Mac: dieses Gerät). Dateien über 1 MB werden beim Import auf ein paar hundert KB verkleinert. Die Seite gruppiert nach Woche (neueste zuerst, mit Datum); ein Schalter zeigt sie ohne Wochen.

## Datenhoheit

```text
Browser / installierte PWA
   ├── localStorage     sofortige lokale Speicherung
   ├── JSON-Sicherung   validierter Export + geführte Wiederherstellung
   └── optionale authentifizierte Synchronisierung
            ├── Cloudflare Worker → deine D1-Datenbank
            └── CloudBase Web SDK → deine Dokumentensammlung
```

Cloud-Synchronisierung ist optional. Eine rein lokale Installation speichert getrennte Daten pro Gerät und Browserprofil. Das Löschen von Website-Daten kann Einträge entfernen; bewahre deshalb datierte Komplettsicherungen auf. Cloudflare prüft ein Access-JWT vor dem Schreiben in D1. CloudBase nutzt eine angemeldete Sitzung und eine nur für den Ersteller zugängliche Sammlung. Journalinhalte sind nicht auf Anwendungsebene Ende-zu-Ende verschlüsselt; der Eigentümer des jeweiligen Cloud-Kontos kann seine eigene Datenbank einsehen. Lies vor dem Speichern sensibler Inhalte [PRIVACY.md](PRIVACY.md).

## Befehle

| Befehl | Zweck |
|---|---|
| `npm run dev` | Lokale Migrationen anwenden und Wrangler im Entwicklungsmodus starten |
| `npm test` | Syntax-, Datenschutzmarker-, Struktur- und Worker-Tests ausführen (ohne Playwright) |
| `npm run test:browser` | Playwright-Checks für Finanzen, Today und Review |
| `npm run check` | Schnelle Repository-Prüfungen ausführen |
| `npm run build:cloudbase` | CloudBase-Artefakt mit `TCB_ENV_ID` und `TCB_ACCESS_KEY` bauen |
| `npm run deploy:cloudbase` | Bauen und zu Tencent CloudBase Static Hosting bereitstellen |
| `npm run db:migrations:apply` | D1-Migrationen auf die konfigurierte entfernte Datenbank anwenden |
| `npm run deploy` | Migrieren und zu Cloudflare bereitstellen |

Entwicklung und Bereitstellung benötigen Node.js 20 oder neuer. Für die direkte lokale Nutzung ist Node.js nicht erforderlich.

## Projektstruktur

```text
public/       Browser-App, PWA-Grundgerüst, Sync-Adapter und visuelle Assets
src/          Cloudflare-Worker-API und Routing statischer Dateien
migrations/   D1-Datenbankschema
scripts/      Validierung sowie CloudBase-Build- und Deployment-Helfer
tests/        leichtgewichtige Worker-Tests
docs/         Self-Hosting- und Datenanleitungen
.github/      CI- und Issue-Vorlagen
```

## Kosten

Life Ledger ist für eine Person oder einen kleinen Haushalt ausgelegt. Beide Cloud-Varianten laufen im eigenen Konto der bereitstellenden Person. Ein normal genutzter persönlicher Tracker sollte innerhalb der kostenlosen Kontingente bleiben; Grenzen und Preise können sich jedoch ändern.

Für Festlandchina bietet CloudBase derzeit eine kostenlose Umgebung mit monatlichem Ressourcenkontingent. Sie kann keine nutzungsabhängige Abrechnung aktivieren und muss regelmäßig manuell verlängert werden. Die zugewiesene Domain ist für Entwicklung und Tests vorgesehen; eine öffentliche Produktionsseite benötigt eine eigene Domain und die erforderliche ICP-Konfiguration. Siehe die [Kosten- und Domainübersicht](docs/cloudbase-china.md#what-it-costs).

## Roadmap

- [Druckfertige Wochen- und Monatsberichte als PDF](https://github.com/zubin-li/life-ledger-deep-review/issues/2)
- [Datenschutzfreundliche KI-Architektur](https://github.com/zubin-li/life-ledger-deep-review/issues/3) und [bearbeitbare Zeitraum-Entwürfe](https://github.com/zubin-li/life-ledger-deep-review/issues/4)
- [Ein nachhaltig wartbarer Weg zur plattformübergreifenden App](https://github.com/zubin-li/life-ledger-deep-review/issues/1)
- Sicherere Konfliktbehandlung, Skalierung langer Verläufe, Barrierefreiheitstests und Community-Übersetzungen

Prioritäten, Datenschutzleitplanken und ausdrückliche Nicht-Ziele stehen in der [Produkt-Roadmap](docs/ROADMAP.md). Die Roadmap beschreibt eine Richtung und kein zugesagtes Veröffentlichungsdatum.

## Mitwirken

Life Ledger sucht Mitwirkende mit Interesse an Local-first-Software, verantwortungsvoller KI, plattformübergreifender UX, Datenvisualisierung, Barrierefreiheit und mehrsprachigem Design.

- Wähle eine klar abgegrenzte Aufgabe mit dem Label [`help wanted`](https://github.com/zubin-li/life-ledger-deep-review/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22).
- Für den ersten Beitrag eignen sich Aufgaben unter [`good first issue`](https://github.com/zubin-li/life-ledger-deep-review/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22).
- Nutze [Discussions](https://github.com/zubin-li/life-ledger-deep-review/discussions) für offene Produktideen und Issues für klar definierte Arbeiten.

Bitte lies vor einem Beitrag [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) und das [Changelog](CHANGELOG.md). Lade niemals private Journalexporte in öffentliche Issues hoch.

## Lizenz

Life Ledger steht unter der [MIT-Lizenz](LICENSE). Angepasste Lucide-Pfade sind in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) dokumentiert.
