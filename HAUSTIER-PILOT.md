# Avanza – Haustierpilot

Dieses Paket baut auf dem existierenden anonymen Schülerkonto und der vorhandenen Lernzeiterfassung auf. Es ist **noch nicht für Schüler veröffentlicht**.

## Oberfläche

`konto.html` zeigt den Drachen vor „Meine Tests und Noten“, wenn der Kurs serverseitig freigeschaltet wurde. Die Namenswahl ist leer; erst nach Eingabe wird das Tier aufgenommen. Startzustand Tiefschlaf, eine unbewegte Grafik. Die vier anderen Zustände nutzen die bereits ausgewählten Animationen (WebP, verkleinert zur besseren Ladezeit). Es gibt keine manuell wählbaren Lernzeiten und keine künstliche Münzvergabe. Die Münzen werden aus der bereits vorhandenen, serverseitig gespeicherten aktiven Zeit ab Aufnahme vergeben.

## Pilot-Betrieb

- `supabase/pet-preview/student_pet.sql` ist ein noch nicht dauerhaft eingespielter Schemaentwurf. Standardmäßig ist kein Kurs freigeschaltet. Vor dem Ausrollen Migration mit der CLI bzw. einer freigegebenen Migration anlegen und prüfen.
- `supabase/functions/student-pet/index.ts` ist eine neue, authentifizierte Edge Function; kein bestehender Endpunkt wird ersetzt. JWT-Prüfung aktiv lassen. Die RPC ist nur für service_role ausführbar, und die Edge Function liest die Nutzer-ID ausschließlich aus dem validierten Token.
- Die neue Triggerfunktion auf den bereits vorhandenen Aktivitätssitzungen vergibt pro 300 aktiven Sekunden eine Münze, verwirft Reste bei neuer Sitzung, Ende oder Heartbeat-Lücke über 45 Sekunden. Zeit und Münzlog werden unter Zeilensperre aktualisiert; historische Lernzeit wird nicht umgewandelt. Die bisherige Schulstatistik wird nicht geändert. Bestehende Tracker müssen in realen Übungen noch auf Unterbrechung, Mehrfach-Tabs und Wechsel zwischen Übungsformen getestet werden.
- Ein separater, zunächst deaktivierter Kursschalter ermöglicht einen Pilotversuch vor einer Freigabe. Kurs-Pause ist im Schema vorbereitet, dafür fehlt noch die Lehrkraft-Bedienung.
- Wasser und Futter je 1 Münze pro Punkt bis maximal 6, sauberer Elefant 6; kein Münzbonus. Elefant bleibt im Besitz und kann gewaschen werden. Ohne Versorgung sind die Übergänge ab vollem Zustand nach 33, 66, 100 und 134 Stunden. Eine Verbesserung in die nächsthöhere Stufe startet eine neue Stufenfrist. Teilkäufe in derselben Stufe verlängern die Frist nicht. Das ist zunächst ein bewusst einfacher Verbrauchsentwurf: Die Balken sinken stufenweise; der Countdown läuft kontinuierlich. 90 aktive Minuten ermöglichen die vollständige Versorgung, nicht deren dauerhafte Aufrechterhaltung über sieben Tage.
- Bonusshop, Rückverkauf, Ablage und weitere Haustiere folgen. Es gibt noch keine automatisch berechneten Bonusmünzen.

## Geprüft

SQL-Definitionen und synthetischer Test des tatsächlichen Triggers/der RPC wurden in einer Transaktion mit anschließendem ROLLBACK erfolgreich ausgeführt: Kurs standardmäßig gesperrt, leeres Haustier, Namenswahl, 4+1 Minuten getrennt null Münzen, 90 Minuten 18 Münzen, Grundversorgung, Elefant, doppelte Aktion ohne erneuten Abzug, Zustandsgrenzen und Zugriffsbeschränkung. Die Datenbank blieb unverändert. JavaScript-Syntax wurde lokal geprüft. Browser-/Login-End-to-End-Test steht noch aus; die lokale Chromium-Installation war nicht ausführbar. Keine bisherige Schülerseite ist veröffentlicht oder verändert worden.
