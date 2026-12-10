# Life Ledger Produktüberblick

Die Finanzseite zeigt einen kompakten Einnahmen-/Ausgabenverlauf über zwölf Monate; ein Monatsklick aktualisiert die Seite. Die drehbare Verteilungskarte zeigt Ausgaben oder Einnahmekategorien, wichtigste Zahler und separat gekennzeichnete Erstattungen. Leere Konten erscheinen nicht in der Auswahl. Fixkosten stehen in kompakten Zeilen, Abos in Kacheln; bestätigte Posten und Vorschläge lassen sich umgruppieren, die Auswahl wird mit dem Kontobuch gespeichert und synchronisiert. Im Rückblick stehen zwölf Monate oder der gesamte Verlauf, Kategoriebeträge des gewählten Monats mit Monatsdurchschnitt und Differenz sowie Tagesausgaben mit beschrifteten Achsen und erklärtem Fixkostenschalter.

Money zeigt integrierte Markenlogos und erkennt weitere Händlernamen aus Kontoauszügen. Eigene Gutschriften für Lebenshaltungskosten zählen als sonstige Einnahmen; frühere automatische Umbuchungszuordnungen werden korrigiert. Shopping, Lebensmittel und Gastronomie erscheinen nicht als Abo-Vorschläge. Eintrag bearbeiten → Anzeigename speichert den Händlernamen für frühere und künftige Einträge; Leeren stellt die automatische Benennung wieder her. Aktualisierte Desktop-/Mobilaufnahmen in zh/en/de stehen zur Browserprüfung durch Hermes aus; vorhandene Bilder zeigen diese Änderungen noch nicht.
Optionales KI-Aufräumen nutzt einen nur lokal gespeicherten DeepSeek-Schlüssel: Vorschläge markieren und bestätigen, kurze Anzeigenamen und Kategorien übernehmen, Originalnotizen behalten und einmal rückgängig machen. Namen lassen sich in den Finanzeinstellungen separat aufräumen. Nur bereinigte Texte gehen an DeepSeek-Server in China; Schlüssel werden weder synchronisiert noch gesichert. Screenshots und Laufzeitprüfung für Batch 3 stehen bei Hermes noch aus.

[English](SHOWCASE.md) · [简体中文](SHOWCASE.zh-CN.md) · [Deutsch](SHOWCASE.de-DE.md) · [Zurück zur README](../README.de-DE.md)

Life Ledger 2.1 ergänzt **Geld** (Finanzen) zum Karten-Arbeitsbereich von 2.0. Alle Screenshots stammen aus dem fiktiven dreimonatigen Beispiel-Arbeitsbereich der lokalen Version.

## Desktop

### Heute: deine Karten

<img src="images/demo-preview/de-desktop/de-01-today-v6.png" alt="Heute: deine Karten" />

Wetter, Stimmung, Grundlagen, Heatmap, Fokus und mehr – jeweils als Karte. Zitat und Stimmungsfrage bleiben oben fest.

### Karten bearbeiten und Bibliothek

<img src="images/demo-preview/de-desktop/de-06-card-library-v6.png" alt="Karten bearbeiten und Bibliothek" />

Im Bearbeitungsmodus lassen sich Karten ziehen, skalieren, einstellen oder entfernen; die Bibliothek fügt neue hinzu, auch eine zweite Fotowand.

### Woche

<img src="images/demo-preview/de-desktop/de-02-week-v6.png" alt="Woche" />

Wochenrückblick, Erledigtes und Ziele auf einer ruhigen Seite, mit Spracheingabe für den Rückblick.

### Horizont

<img src="images/demo-preview/de-desktop/de-03-horizon-v6.png" alt="Horizont" />

Langfristige Phasen nebeneinander: eine füllt die Seite, zwei teilen sie, mehr fließen ins Raster.

### Monatsrückblick

<img src="images/demo-preview/de-desktop/de-04-monthly-review-v6.png" alt="Monatsrückblick" />

Ein Monat auf einmal: Erfüllung je Gewohnheit, Wochenrhythmus, Fokuszeit und schriftliche Reflexion.

### Zeitleiste

<img src="images/demo-preview/de-desktop/de-07-timeline-v6.png" alt="Zeitleiste" />

Tage, Wochen und Monate von oben nach unten; in Foto- und Kalenderansicht lässt sich jeder Tag bearbeiten.

### Gewohnheiten

<img src="images/demo-preview/de-desktop/de-05-habits-v6.png" alt="Gewohnheiten" />

Ziele, Farben, Symbole und Häufigkeit (täglich, wöchentlich, monatlich) für jede Gewohnheit.

### Geld (Finanzen)

<img src="images/demo-preview/de-desktop/de-08-ledger-v21.png" alt="Geld: Schnellerfassung, Diagramme und Budgets" />

In der Seitenleiste **Geld** wählen (zwischen Rückblick und Gewohnheiten): Schnellerfassung, Kategoriediagramme, Budgets sowie CSV-Import/-Export; die lokale Vorschau lädt fiktive Beispielbuchungen.

Oberhalb der Finanzseite ein, mehrere oder alle Konten auswählen; die Auswahl bleibt auf diesem Gerät und gilt für Monatssummen, Kategorien, Verlauf und Buchungen. Interne Umbuchungen werden ausgeblendet, Geld über die Auswahlgrenze als Zu- oder Abfluss gezeigt. Bei einem importierten Kreditkartenkonto sind Rückzahlungen Umbuchungen; Einkäufe zählen einmal. Bestätigte Inhabernamen bleiben über Importe erhalten. Buchungsdetails zeigen den Grund der automatischen Kategorie; manuelle Änderungen löschen ihn.

Nach dem monatlichen Auszugsimport zeigt **Zu prüfen** für die gewählten Konten Montag–Sonntag-Wochen aus den letzten zwei Monaten mit Buchungen. Ältere Buchungen stehen unter einer eingeklappten Zeile **Früher · N** und zählen nicht zur Zahl am Einstieg. Eine Kategorie wählen (auch Sonstiges) entfernt die Buchung und merkt sich den Händler; die gemeinsame Zuordnung gilt nur für weitere Ausgaben bzw. Einnahmen desselben Händlers. **Feste Einnahmen** und **Sonstige Einnahmen** ergeben zusammen die Gesamteinnahmen. Jede historische Gutschrift gilt als fest, wenn derselbe Zahler in derselben Währung in zwei weiteren Monaten innerhalb von je zwei Monaten davor oder danach ähnliche Beträge (±10 %) überweist. **Einstellungen → Feste Einnahmen & Abos** zeigt in den letzten vier Auszugsmonaten aktive Quellen und eigene Ergänzungen, mit Schaltern, Händlerauswahl und Entfernen/Ignorieren. Bankabos werden nach Währung und Betrag getrennt in den Einstellungen gespeichert und erzeugen keine Buchungsvorlagen; vorhandene manuelle Vorlagen behalten ihren Buchungsablauf.

## Smartphone

<table>
  <tr>
    <td width="33%"><img src="images/demo-preview/de-mobile/de-01-today-v6.png" alt="Heute: deine Karten" /></td>
    <td width="33%"><img src="images/demo-preview/de-mobile/de-06-card-library-v6.png" alt="Karten bearbeiten und Bibliothek" /></td>
    <td width="33%"><img src="images/demo-preview/de-mobile/de-02-week-v6.png" alt="Woche" /></td>
  </tr>
  <tr>
    <td><strong>Heute: deine Karten</strong></td>
    <td><strong>Karten bearbeiten und Bibliothek</strong></td>
    <td><strong>Woche</strong></td>
  </tr>
  <tr>
    <td width="33%"><img src="images/demo-preview/de-mobile/de-03-horizon-v6.png" alt="Horizont" /></td>
    <td width="33%"><img src="images/demo-preview/de-mobile/de-04-monthly-review-v6.png" alt="Monatsrückblick" /></td>
    <td width="33%"><img src="images/demo-preview/de-mobile/de-07-timeline-v6.png" alt="Zeitleiste" /></td>
  </tr>
  <tr>
    <td><strong>Horizont</strong></td>
    <td><strong>Monatsrückblick</strong></td>
    <td><strong>Zeitleiste</strong></td>
  </tr>
  <tr>
    <td width="33%"><img src="images/demo-preview/de-mobile/de-05-habits-v6.png" alt="Gewohnheiten" /></td>
    <td width="33%"><img src="images/demo-preview/de-mobile/de-08-ledger-v21.png" alt="Geld" /></td>
  </tr>
  <tr>
    <td><strong>Gewohnheiten</strong></td>
    <td><strong>Geld</strong></td>
  </tr>
</table>
