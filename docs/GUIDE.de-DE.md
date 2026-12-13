# Life Ledger · Anleitung und Referenz

[← Zurück zur Übersicht](../README.de-DE.md) · [Rundgang](SHOWCASE.de-DE.md) · [Datenschutz](../PRIVACY.md)

## Nutzungsarten

| Variante | Geeignet für | Eigene Domain nötig | Einstiegskosten |
|---|---|---:|---:|
| Nur lokale PWA | Ein Gerät, keine Einrichtung | Nein | Kostenlos |
| Vollständige Cloudflare-Version | Internationales Self-Hosting mit Sync, KI-Spracheingabe, Fotos und optionalem Kalender | Nein | 0 $ innerhalb der Freikontingente; Zahlungsmittel für R2 erforderlich |
| Tencent CloudBase | Zugriff und private Synchronisierung in Festlandchina | Für persönliche Tests nicht nötig | Kostenlose Umgebung |
| macOS (Apple Silicon) | Lokal oder mit Cloudflare | Nein | Kostenlos |

### 1. Jetzt verwenden – ohne Einrichtung

Öffne **[Life Ledger – nur lokal](https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=de)** in einem aktuellen Browser. Du brauchst weder Konto noch Download, Terminal, Node.js oder Cloud-Konfiguration.

Sie startet leer. Hast du die lokale Version vor 2.0 genutzt, wurden deine früheren Einträge nicht gelöscht: Sie liegen als Sicherung in diesem Browser, und **Einstellungen → Frühere Einträge wiederherstellen** setzt sie wieder ein.

Deine Einträge werden automatisch in diesem Browser auf diesem Gerät gespeichert. Auf dem Smartphone kannst du im Browsermenü **Zum Home-Bildschirm** oder **App installieren** wählen. Dadurch erhältst du eine bildschirmfüllende PWA, deren App-Grundgerüst auch offline verfügbar bleibt.

Bevor du Gerät, Browser oder Browserprofil wechselst, öffne **Sicherung und Wiederherstellung**, exportiere **Gesamter Verlauf**, übertrage die JSON-Datei privat und stelle sie auf dem neuen Gerät wieder her. Dieselbe URL synchronisiert nicht automatisch mehrere Geräte. Für Live-Synchronisierung nutzt du Cloudflare oder CloudBase. Weitere Hinweise stehen unter [Sicherung und Wiederherstellung](backup-and-restore.md).

Exportiere zusätzlich zur JSON-Sicherung die Fotos für jeden Monat als `.llmedia`. Bewahre das Quellenmaterial für Einblicke separat auf.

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

Wähle [**Deploy to Cloudflare**](https://deploy.workers.cloudflare.com/?url=https://github.com/zubin-li/life-ledger-deep-review). Cloudflare kopiert das öffentliche Repository und führt dich durch das Erstellen oder Verbinden des Workers, der D1-Datenbank und des privaten R2-Fotobuckets der vollständigen Version, bevor Migration und Bereitstellung erfolgen. Bereits vorhandene Ressourcen sollen wiederverwendet werden. Beim ersten R2-Setup wird ein nutzungsabhängiges Abonnement aktiviert: Der Checkout beginnt derzeit bei 0 $, und normale persönliche Nutzung sollte im Freikontingent bleiben; Mehrverbrauch ist jedoch kostenpflichtig. Die Schutzgrenzen der App sind kein hartes Ausgabenlimit des Cloudflare-Kontos.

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

Die vollständige Cloudflare-Ausgabe speichert komprimierte Fotoerinnerungen in einem privaten R2-Bucket und kann Google Calendar optional schreibgeschützt einbinden. Dafür werden ein eigener Google-OAuth-Webclient und vier Cloudflare-Secrets benötigt; das Repository enthält keine gemeinsamen Google-Zugangsdaten. Schritte, R2-Kostengrenzen und Datenschutzdetails stehen unter [Self-Hosting](self-hosting.md).

Die vollständige Anleitung findest du unter [Self-Hosting](self-hosting.md) und [Cloudflare Access einrichten](cloudflare-access.md). Soll ein Coding-Agent die Bereitstellung oder Aktualisierung übernehmen, kopiere den [deutschen Codex-Bereitstellungsprompt](deploy-with-codex.de-DE.md); er inventarisiert und verwendet bestehende Ressourcen, hält bei der R2-Abrechnungsentscheidung an und prüft alle Dienste vor der Erfolgsmeldung.

### 5. Mit Tencent CloudBase in Festlandchina bereitstellen

CloudBase ist die empfohlene Variante für Festlandchina. Statische Dateien, E-Mail-OTP-Anmeldung und eine nur für den Ersteller zugängliche Dokumentensammlung laufen in deiner eigenen CloudBase-Umgebung.

Für persönliche Tests reicht die zugewiesene Adresse `*.tcloudbaseapp.com`; zu Beginn sind weder Domainkauf noch ICP-Registrierung nötig. Die aktuelle kostenlose Umgebung arbeitet mit einem monatlichen Ressourcenkontingent und muss regelmäßig manuell verlängert werden. Da sich Bedingungen ändern können, prüfe bitte die verlinkten offiziellen Preisangaben.

Das Repository enthält:

- die CloudBase-CLI-Konfiguration in `cloudbaserc.json`;
- einen Synchronisierungsadapter für das CloudBase Web SDK v3;
- einen Build für Git-basierte Bereitstellung mit `npm run build:cloudbase`;
- eine lokale Ein-Befehl-Bereitstellung mit `npm run deploy:cloudbase`.

Einmalig sind drei Sicherheitseinstellungen in der Konsole erforderlich: eine kostenlose Dokumentdatenbank-Umgebung anlegen, E-Mail-OTP aktivieren und `life_ledger_states` mit der Berechtigung **Nur der Ersteller darf lesen und schreiben** erstellen. Diese Schritte dürfen nicht durch Browsercode automatisiert werden, weil dafür Administrator-Zugangsdaten offengelegt werden müssten.

Die vollständige Anleitung steht im [CloudBase-Leitfaden für Festlandchina](cloudbase-china.md); eine ausführliche chinesische Fassung gibt es [hier](cloudbase-china.zh-CN.md).

### 6. macOS

[Die Version für Apple Silicon findest du im neuesten Release.](https://github.com/zubin-li/life-ledger-deep-review/releases/latest) · [Mac + Cloudflare](macos-cloud.md)

## Kontoauszüge

Wähle unter **Finanzen → Kontoauszug importieren** eine unterstützte Bank-CSV oder eine deutsche Amex-XLSX aus. Prüfe vor dem Speichern Konto, Zeitraum, doppelte Buchungen und Umbuchungen. Öffne bei unerwarteten Beträgen die Kategorie, um die einzelnen Buchungen zu sehen. Für den Import brauchst du keinen KI-Schlüssel.

**Optionale KI-Sortierung:** Der Import braucht keine KI. Trage deinen eigenen Schlüssel für einen OpenAI-kompatiblen Dienst ein (OpenAI, Gemini, DeepSeek, Qwen, Kimi, Mistral, OpenRouter sind voreingestellt: Anbieter wählen, Modell wählen, Schlüssel einfügen; andere Dienste über ihre Adresse). Nach dem monatlichen Import benennt die KI Händler und füllt die Kategorien, bei denen sie sicher ist; der Rest bleibt für dich offen. Maskierte, deduplizierte Händler-, Empfänger- und Notiztexte gehen an den gewählten Dienst. Notizen können Personen erkennbar machen. Jede KI-Änderung lässt sich rückgängig machen. Der Schlüssel bleibt im Browser und wird weder synchronisiert noch exportiert.

## Einblicke importieren

Wähle im **Cloudflare-Arbeitsbereich → Einblicke → Importieren** eine extern erzeugte JSON-Datei. Die App zeigt Quellen und Einschätzungen an, sie bewertet Screenshots nicht selbst. Ein erneuter Import ersetzt die Karten dieser Woche. Bis zu drei mit `top` markierte Einträge erscheinen in der Wochenansicht.

```json
{
  "format": "life-ledger-insights",
  "version": 1,
  "week": "2026-W48",
  "items": [
    {
      "id": "reading",
      "title": "Buch zuklappen",
      "core": "Drei Gedanken notieren.",
      "category": "Einblicke",
      "top": true
    }
  ]
}
```

Jede Karte braucht `id` und `title`. Die ID muss innerhalb der Woche eindeutig sein. Optionale Bilder werden im privaten R2-Bucket gespeichert.

`"images": [{"name":"note.jpg","data":"data:image/jpeg;base64,…"}]` · `capturedAt` (YYYY-MM-DD) · `quote` · `review` (`verdict`, `flaws`, `boundary`, `meaning`) · `fact_check` (`status`, `note`, `url`)

## Datenhoheit

Synchronisierung ersetzt keine Sicherung. Cloudflare Access bietet keine Ende-zu-Ende-Verschlüsselung. Administratoren können Daten möglicherweise lesen. Optionale Aufnahmen verarbeitet Workers AI. Nur gespeicherte Entwürfe gelangen ins Tagebuch. Google Kalender ist nur mit Cloudflare und deiner Zustimmung lesbar; Schreibzugriff gibt es nicht.

Lokale Einträge bleiben in diesem Browserprofil. Sichere sie vor einem Gerätewechsel oder dem Löschen von Websitedaten. Für die Synchronisierung kannst du eine eigene Instanz betreiben. [IndexedDB](../public/state-store.js) · [Sicherung](backup-and-restore.md) · [Cloudflare](self-hosting.md) · [CloudBase](cloudbase-china.md)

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

Prüfe vor der Einrichtung die aktuellen Kontingente und Verlängerungsbedingungen. [CloudBase: Kosten und Domains](cloudbase-china.md#what-it-costs).
