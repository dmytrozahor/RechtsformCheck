# RechtsformCheck - Fachliche Dokumentation für Prof. Dr. Gerd Gutekunst

Karlsruher Institut für Technologie, Lehrstuhl für Finanzwissenschaft und Public Management
Veranstaltung: *Grundlagen der Unternehmensbesteuerung*, WS 2026/27
Stand: Version 0.1 (Steuerjahr 2026), 08.12.2026
Technische Spezifikation: [`SPEC.md`](../SPEC.md) | Architektur: [ARCHITECTURE](ARCHITECTURE.md) | Planung: [ROADMAP](ROADMAP.md)

> Simulation zu Lernzwecken. Keine Steuerberatung im Sinne des StBerG. Vereinfachte Berechnung - vor Entscheidungen Steuerberater:in konsultieren.

## 1. Motivation und Zielsetzung

Die Vorlesung stellt in Kapitel 1.1 (Folie 13, "Kickoff: Eine Geschäftsidee") die Frage, ob eine webbasierte Tax-Simulationssoftware, die "die steuerlichen Konsequenzen ihrer wirtschaftlichen Entscheidungen" mit einer nutzerfreundlichen Oberfläche analysiert, eine Marktlücke füllen kann. RechtsformCheck ist ein erster, bewusst eng geschnittener Versuch, diese Idee umzusetzen.

**Zielsetzung**

1. **Lernwerkzeug.** Studierende sollen die Systematik von ESt, KSt, GewSt und Solidaritätszuschlag nicht nur lesen, sondern an eigenen Zahlen nachvollziehen. Jede Berechnung ist als Rechenweg mit Paragrafenverweis ausgewiesen ("Rechenweg anzeigen").
2. **Entscheidungshilfe für Gründer.** Für einen gegebenen Gewinn und einen Hebesatz wird die Gesamtsteuerbelastung je Rechtsform verglichen (Einzelunternehmen gewerblich, Freiberufler, Personengesellschaft, GmbH/UG) und der Gewinn bestimmt, ab dem die GmbH steuerlich günstiger wird (Break-even).
3. **Basis für Steuerplanung.** Mittelfristig sollen darauf nachsteuerliche Entscheidungsmodelle aufbauen (Kapitalwert nach Steuern, Make-or-Buy, Standortwahl), wie sie in Kapitel 4 der Vorlesung angekündigt sind (Folie 7).

**Nicht-Ziele:** keine Steuerberatung, keine Steuererklärung, keine vollständige Abbildung des Steuerrechts. Bewusste Vereinfachungen sind in Abschnitt 6 aufgeführt und in der Anwendung in einer Annahmen-Box sichtbar.

## 2. Bezug zur Vorlesung

Grundlage sind die Skripte Kapitel 1 und 2 (WS 2026/27). Folienangaben beziehen sich auf die Foliennummern dieser PDF-Dateien. Die Kapitel 3 (Rechtsform) und 4 (Steuerplanung) liegen mir nur als Gliederung vor (Folien 6-7, Termine 11.01. bis 01.02.2027); die Zuordnung dort folgt der Gliederung und ist entsprechend vorläufig.

| Vorlesung (Kapitel, Folien) | Inhalt im Skript | Funktion in RechtsformCheck |
|---|---|---|
| 1.1 Überblick und Lernziele (Folie 13; Lernziel Folie 2: "Steuerbelastungen ... in Abhängigkeit von Rechtsform, Finanzierung, Ertragslage, Gewinnverwendung bestimmen") | Kickoff Tax-Simulationssoftware | Gesamtkonzept; Eingaben Gewinn, Gewinnverwendung (`payoutRatio`) |
| 1.3 Fragestellungen der betriebswirtschaftlichen Steuerlehre (Folien 30-36, 40-42) | Rechtsformwahl als konstitutive Entscheidung, Vergleich Personen- und Kapitalgesellschaft | Rechtsformvergleich als Hauptansicht; Annahmen-Box |
| 2.2.3 Einkünfte aus Gewerbebetrieb, Mitunternehmer (Folien 56-60) | Gewerbliche Einkünfte des Mitunternehmers, Beispiel mit Hebesatz 380 % und §35-Anrechnung | Strategien Einzelunternehmen und Personengesellschaft (Gewinnanteil je Gesellschafter, §15 Abs. 1 Nr. 2 EStG) |
| 2.2.3 Einkünfte aus selbständiger Arbeit (Folie 98) | Abgrenzung §18 EStG, keine Gewerbesteuer | Strategie Freiberufler (ESt ohne GewSt) |
| 2.2.3 Einkünfte aus nichtselbständiger Arbeit (Folien 99-100) | Arbeitslohn | Geschäftsführergehalt als §19-Einkunft, Arbeitnehmer-Pauschbetrag 1 230 EUR |
| 2.2.3 Einkünfte aus Kapitalvermögen, Abgeltungsteuer (Folien 75-76), Teileinkünfteverfahren (Folie 77) | 25 % Abgeltungsteuer, 60 %-Besteuerung nach §3 Nr. 40 EStG | Modul Kapitalerträge (Dividenden der GmbH) |
| 2.2.3 Veranlagungsoption §32d Abs. 2 Nr. 3 EStG (Folien 84-85), Günstigerprüfung (Folie 91) | Option für Dividenden aus Beteiligungen | Dividendenmethode "auto" = günstigere von beiden |
| 2.2.3 Abgeltungsteuer vs. progressiver Satz, Tarifvergleich (Folien 86-88; ebenso 208) | Gesamtbelastung 48,33 % bei Abgeltungsteuer, Vorteil des Teileinkünfteverfahrens bei Grenzsteuersätzen bis etwa 40 % | Vergleich Abgeltung/Teileinkünfte im Rechenweg der GmbH; Validierung (Abschnitt 7) |
| 2.2.4 Bemessungsgrundlage (Folien 127-142), insb. Sonderausgaben (Folien 137-142) | Von der Summe der Einkünfte zum zu versteuernden Einkommen | Eingaben `otherIncome` und `deductions` (pauschal) |
| 2.2.5 Normaltarif §32a EStG (Folie 145) | Tarifzonen 2026, Grundfreibetrag 12 348 EUR | Modul ESt, Tarif 2026 als Parameter |
| 2.2.5 Begünstigung nicht entnommener Gewinne §34a EStG (Folie 151) | 28,25 %, Nachversteuerung 25 % | Phase 2; im MVP nur qualitativ erläutert (Abschnitt 5) |
| 2.2.5 Veranlagungsformen, Splittingtarif (Folien 154-155) | Zusammenveranlagung §26b, §32a Abs. 5 | Eingabe Veranlagungsart (Einzel/Zusammen) |
| 2.2.6 Solidaritätszuschlag (Folien 157-159) | 5,5 %, Freigrenze 20 350 / 40 700 EUR, Milderungszone, volle Fälligkeit bei Abgeltungsteuer | Modul Soli (ESt mit Milderung, KSt und Abgeltungsteuer pauschal) |
| 2.3.1-2.3.2 Persönliche Steuerpflicht, Bemessungsgrundlage KSt, Trennungsprinzip (Folien 169-179) | Trennung von Gesellschafts- und Gesellschafterebene | Zwei-Ebenen-Modell der GmbH |
| 2.3.2 Verdeckte Gewinnausschüttung (Folien 180-183) | Angemessenheit von Gesellschafterleistungen | Hinweis zur Angemessenheit des GF-Gehalts (nicht geprüft) |
| 2.3.3 Steuertarif KSt (Folie 201) | 15 % bei Thesaurierung und Ausschüttung, mit Soli 15,825 % | Modul KSt |
| 2.3.4 Körperschaftsteuersysteme (Folien 203-208) | Klassisches System, Doppelbelastung | Erläuterung der Mehrbelastung bei Vollausschüttung |
| 2.4.3 Bemessungsgrundlage GewSt (Folien 242-250) | Gewerbeertrag, Hinzurechnungen und Kürzungen | MVP: Gewinn als Gewerbeertrag; Hinzurechnungen in Phase 2 |
| 2.4.4 Steuertarif und Steuerzahlung (Folien 264-265) | Freibetrag 24 500 EUR, Rundung auf 100 EUR, Messzahl 3,5 %, Hebesatz, Mindesthebesatz 200 % | Modul GewSt, Hebesatz-Eingabe mit Mindestwert |
| 2.4.6 Ertragsteuerliche Behandlung (Folien 275-278) | Keine Betriebsausgabe, Standortabhängige Tarifbelastung der KapG, §35 EStG mit 4,0-fachem Messbetrag | Strategien Einzelunternehmen/PersG (Anrechnung), Hebesatz-Presets (Karlsruhe 450 %) |
| 3 Rechtsform (Gliederung, Folie 7) | Einzelunternehmen, Personengesellschaften, Kapitalgesellschaften | Rechtsformvergleich (MVP) |
| 4 Steuerplanung (Gliederung, Folie 7) | Tarifvergleich, Veranlagungssimulation, Kapitalwert (NPV), Make or Buy | Break-even und Tarif-Visualizer (Tarifvergleich); Zeithorizonte kurz-/mittel-/langfristig mit Projektion (Veranlagungssimulation); Barwert der Steuerzahlungen (Kapitalwert, v0.2); Optimierer "Steuern legal sparen" (Abschnitt 8); Make-or-Buy in Phase 3 |

## 3. Fachliche Modellierung

Alle Beträge in EUR. Gerundet wird nur dort, wo das Gesetz rundet (R). Die Parameter stehen in einer versionierten Datei (`params/2026.ts`), die Engine enthält keine fest verdrahteten Sätze.

### 3.1 Einkommensteuer nach §32a EStG (VZ 2026)

Sei `x` das zu versteuernde Einkommen, abgerundet auf volle Euro (R).

```
Zone 1:  x <= 12 348                        ESt = 0
Zone 2:  12 349 <= x <= 17 799              y = (x - 12 348) / 10 000
                                            ESt = (914,51 * y + 1 400) * y
Zone 3:  17 800 <= x <= 69 878              z = (x - 17 799) / 10 000
                                            ESt = (173,10 * z + 2 397) * z + 1 034,87
Zone 4:  69 879 <= x <= 277 825             ESt = 0,42 * x - 11 135,63
Zone 5:  x >= 277 826                       ESt = 0,45 * x - 19 470,38
```

Das Ergebnis wird auf volle Euro abgerundet (R). Splittingtarif (§32a Abs. 5): `ESt_Splitting(x) = 2 * ESt(floor(x / 2))`.

### 3.2 Solidaritätszuschlag

Auf die festzusetzende ESt (nach §35-Ermäßigung; Freigrenze `F` = 20 350 EUR einzeln, 40 700 EUR zusammen):

```
Soli = 0                                       falls ESt <= F
Soli = min(0,055 * ESt ; 0,119 * (ESt - F))    falls ESt > F
```

Die volle Belastung von 5,5 % wird bei einer ESt von etwa 37 839 EUR (Einzelveranlagung) erreicht (Folie 159: "37.839 €"). Auf die Körperschaftsteuer und auf die Abgeltungsteuer wird der Soli ohne Freigrenze mit 5,5 % erhoben (Folie 159: "SolZ wird weiterhin in voller Höhe fällig bei Einkünften aus Kapitalvermögen, die der Abgeltungsteuer unterliegen"; Folie 201 für die KSt).

### 3.3 Gewerbesteuer

```
Gewerbeertrag G     = Gewinn (+ Hinzurechnungen - Kürzungen; MVP: 0)
G'                  = floor_100( max(0, G - Freibetrag) )            (R, §11 Abs. 1 GewStG)
                      Freibetrag: 24 500 (Einzelunternehmen, Personengesellschaft), 0 (GmbH)
Steuermessbetrag    = 0,035 * G'                                      (§11 Abs. 2 GewStG)
GewSt               = Steuermessbetrag * Hebesatz / 100               (§16 GewStG)
```

Die GewSt ist keine abziehbare Betriebsausgabe (§4 Abs. 5b EStG, Folie 275); die Bemessungsgrundlage ist daher der Gewinn vor GewSt. Mindesthebesatz 200 % (§16 Abs. 4 GewStG, Folie 265). Bei der Personengesellschaft wird der Freibetrag einmal je Gesellschaft gewährt.

### 3.4 Ermäßigung nach §35 EStG (Einzelunternehmen, Personengesellschaft)

```
Ermäßigung = min( 4,0 * Messbetrag ;
                  tatsächlich zu zahlende GewSt ;
                  ESt * (gewerbliche Einkünfte / Summe der positiven Einkünfte) )
ESt nach §35 = ESt - Ermäßigung        Soli wird auf die ESt nach §35 berechnet.
```

Bei der Personengesellschaft werden Messbetrag und GewSt nach Gewinnanteil auf die Gesellschafter verteilt. Das Skript (Folie 277) nennt den Neutralisierungseffekt "bis zu einem Hebesatz von 423 % (inkl. SolZ)" und weist darauf hin, dass die Rechtsformneutralität verfehlt wird. Bei Hebesatz 450 % bleibt ein Teil der GewSt definitiv: 15,75 % Gewerbesteuer stehen 14,0 % Ermäßigung gegenüber.

### 3.5 Körperschaftsteuer und Gesellschafterebene der GmbH

```
Gewinn nach Gehalt      P = max(0, Gewinn - GF-Gehalt)
GewSt                   wie 3.3 mit Freibetrag 0
KSt                     = 0,15 * P                (§23 KStG)
Soli auf KSt            = 0,055 * KSt             (Tarifbelastung 15,825 %)
Gewinn nach Steuern     = P - GewSt - KSt - Soli
Dividende               = Gewinn nach Steuern * Ausschüttungsquote
```

Gesellschafterebene (Trennungsprinzip, Folie 170):

- **Gehalt:** Einkünfte nach §19 EStG, abzüglich Arbeitnehmer-Pauschbetrag 1 230 EUR; Annahme: keine Sozialversicherungspflicht (beherrschender Gesellschafter-Geschäftsführer).
- **Abgeltungsteuer (§32d Abs. 1 EStG):** `25 % * max(0, Dividende - Sparer-Pauschbetrag)` plus 5,5 % Soli; Sparer-Pauschbetrag 1 000 EUR (einzeln) bzw. 2 000 EUR (zusammen).
- **Teileinkünfteverfahren (§3 Nr. 40 EStG, §32d Abs. 2 Nr. 3 EStG):** 60 % der Dividende erhöhen das zu versteuernde Einkommen; Tarif nach §32a, kein Sparer-Pauschbetrag.
- **Auto:** die Methode mit der niedrigeren Gesamtbelastung wird gewählt und im Rechenweg benannt (Günstigerprüfung, Folien 84-91). Angenommen wird, dass die Voraussetzungen der Option (insb. Mindestbeteiligung) erfüllt sind.

Die Gesamtbelastung bei Vollausschüttung und Abgeltungsteuer ohne Pauschbeträge folgt der Beziehung (Folie 86):

```
t_Gesellschaft = 0,15825 + 0,035 * Hebesatz/100          (Hebesatz 450 %: 31,575 %)
t_gesamt       = 1 - (1 - t_Gesellschaft) * (1 - 0,25 * 1,055)
```

### 3.6 Break-even

Für Gewinne `G` von 20 000 bis 500 000 EUR in Schritten von 5 000 EUR werden `T_GmbH(G)` und `T_EU(G)` (Gesamtsteuer) berechnet. Der Break-even `G*` ist der erste Gewinn, ab dem `T_GmbH(G) < T_EU(G)` gilt; zwischen zwei Stützstellen wird linear interpoliert. Ausgewiesen wird "GmbH lohnt sich steuerlich ab ca. G* EUR Gewinn (bei aktuellen Annahmen)" oder "im Bereich nicht". Der Break-even hängt von Gehalt, Ausschüttungsquote, Hebesatz und Veranlagungsart ab.

### 3.7 Parameter-Quellen

§32a EStG (VZ 2026), SolZG (Freigrenze 20 350 EUR, Folie 159), §11 und §16 GewStG (Folien 264-265), §23 KStG (Folie 201), §32d EStG, §3 Nr. 40 EStG. Hebesatz Karlsruhe 450 % (IHK Karlsruhe, Stand Mai 2026; im Skript Folie 276 ebenfalls 450 %).

**KSt-Satz in der Zukunft (geltendes Recht):** Der Körperschaftsteuersatz sinkt nach geltendem Recht schrittweise von 15 % auf 14 % (2028), 13 % (2029), 12 % (2030), 11 % (2031) und 10 % ab 2032. Für das Steuerjahr 2026 gilt unverändert 15 %, wie im Skript (Folie 201). Rechtsgrundlage: Gesetz für ein steuerliches Investitionssofortprogramm (2025). Die Mehrjahresansicht ist Phase 2; vor Veröffentlichung prüfen, ob der Rechtsstand unverändert ist. Der Einkommensteuertarif künftiger Jahre ist nicht bekannt und würde in Mehrjahresrechnungen ausdrücklich als Fortschreibung gekennzeichnet.

## 4. Rechenbeispiel: 150 000 EUR Gewinn, Hebesatz 450 %

Annahmen: Einzelveranlagung, keine weiteren Einkünfte, kein Abzug, GF-Gehalt 0 EUR (Ausschüttung des gesamten Gewinns nach Steuern).

### 4.1 Einzelunternehmen, gewerblich

| Schritt | Rechnung | Betrag |
|---|---|---|
| Gewerbeertrag nach Freibetrag | 150 000 - 24 500 | 125 500 |
| Steuermessbetrag | 3,5 % * 125 500 | 4 392,50 |
| Gewerbesteuer | 4 392,50 * 450 % | 19 766,25 |
| ESt vor §35 | 0,42 * 150 000 - 11 135,63 = 51 864,37, abgerundet | 51 864,00 |
| §35-Ermäßigung | min(4,0 * 4 392,50 = 17 570 ; 19 766,25 ; 51 864) | 17 570,00 |
| ESt nach §35 | 51 864 - 17 570 | 34 294,00 |
| Soli | min(0,055 * 34 294 = 1 886,17 ; 0,119 * (34 294 - 20 350) = 1 659,34) | 1 659,34 |
| **Gesamtsteuer** | 19 766,25 + 34 294 + 1 659,34 | **55 719,59** (37,1 %) |

### 4.2 GmbH, Vollausschüttung, Abgeltungsteuer

| Schritt | Rechnung | Betrag |
|---|---|---|
| Gewerbesteuer | 150 000 * 3,5 % * 450 % | 23 625,00 |
| Körperschaftsteuer | 15 % * 150 000 | 22 500,00 |
| Soli auf KSt | 5,5 % * 22 500 | 1 237,50 |
| Gewinn nach Steuern = Dividende | 150 000 - 47 362,50 | 102 637,50 |
| Abgeltungsteuer | 25 % * (102 637,50 - 1 000) | 25 409,38 |
| Soli auf Abgeltungsteuer | 5,5 % * 25 409,38 | 1 397,52 |
| **Gesamtsteuer** | 47 362,50 + 25 409,38 + 1 397,52 | **74 169,39** (49,4 %) |

Dem Gesellschafter bleiben 75 830,61 EUR (Einzelunternehmen: 94 280,41 EUR).

Zur Einordnung: Mit der Günstigerprüfung (Teileinkünfteverfahren, 60 % von 102 637,50 EUR = 61 582,50 EUR zu versteuern; ESt 14 847 EUR, Soli 0) beträgt die Gesamtsteuer der GmbH 62 209,50 EUR (41,5 %). Auch dann liegt sie über dem Einzelunternehmen; die Engine wählt in der Einstellung "auto" diese Variante. Der in der Spezifikation festgeschriebene Referenzwert 74 169,39 EUR gilt ausdrücklich für die Methode Abgeltungsteuer.

### 4.3 Warum ist die GmbH bei Vollausschüttung schlechter?

1. **Zwei Besteuerungsebenen.** Nach dem Trennungsprinzip (Folien 170, 203) wird der Gewinn erst bei der Gesellschaft (GewSt, KSt, Soli: 31,575 % bei Hebesatz 450 %, im Skript Folie 276: 31,58 %) und bei der Ausschüttung nochmals beim Gesellschafter belastet (25 % Abgeltungsteuer mit Soli: 26,375 %). Zusammen ergibt sich ohne Pauschbetrag 1 - 0,68425 * 0,73625 = 49,6 %; der Sparer-Pauschbetrag senkt dies auf 49,4 %.
2. **Der Einzelunternehmer erreicht nur im Spitzensatzbereich vergleichbare Sätze.** Er zahlt die Einkommensteuer progressiv; die GewSt wird durch §35 EStG zum Teil angerechnet (4,0 * 3,5 % = 14 Prozentpunkte gegen 15,75 % GewSt). Bei 150 000 EUR liegen große Teile des Gewinns noch in der Progressionszone 3, und der Grenzsteuersatz von 42 % wird um die §35-Anrechnung gemindert.
3. **Das Skript weist dieselbe Struktur aus:** Bei Hebesatz 400 % ergeben sich 29,83 % Tarifbelastung auf Gesellschaftsebene und 48,33 % Gesamtbelastung mit Abgeltungsteuer (Folie 86); das Teileinkünfteverfahren ist bei Grenzsteuersätzen bis etwa 40 % vorteilhaft (Folie 88).

## 5. Thesaurierung: wann sich das Bild ändert

Die Mehrbelastung entsteht erst auf der Gesellschafterebene. Bleibt der Gewinn in der GmbH, fällt nur die Gesellschaftsebene an. Im Beispiel (Ausschüttungsquote 0 %) betragen GewSt + KSt + Soli 47 362,50 EUR, also 31,6 % des Gewinns, gegenüber 55 719,59 EUR (37,1 %) beim Einzelunternehmen. Qualitativ gilt:

- Die GmbH ist steuerlich attraktiv, wenn Gewinne überwiegend im Unternehmen verbleiben (Wachstum, Investitionen, Tilgung), weil sie nur der Tarifbelastung der Gesellschaft von 31,6 % unterliegen und die Steuer auf Gesellschafterebene aufgeschoben wird (Stundungseffekt).
- Der Vorteil ist ein Aufschub, kein Verzicht: Bei späterer Ausschüttung oder Veräußerung (§17 EStG, Folien 66-69) greift die Besteuerung auf Gesellschafterebene nach. Ein fairer Vergleich verlangt daher eine Barwertbetrachtung, die in Phase 3 mit dem Kapitalwert nach Steuern kommt.
- Das Einzelunternehmen und die Personengesellschaft können Thesaurierungsvorteile über §34a EStG nutzen (28,25 % zuzüglich Soli auf nicht entnommene Gewinne, 25 % Nachversteuerung bei Entnahme, Folie 151). Dies ist Phase 2 und im MVP nicht abgebildet; der Vergleich "GmbH thesauriert, Einzelunternehmen nicht" fällt daher im MVP zugunsten der GmbH aus und ist nur als Hinweis zu lesen.
- Mit steigendem GF-Gehalt sinkt der Gewinn der GmbH; das Gehalt wird beim Gesellschafter progressiv besteuert, Sozialversicherung bleibt außer Ansatz. Der Break-even verschiebt sich dadurch.

Zusätzliche Engine-Ausgaben (noch nicht Teil der Spezifikation, als Testfälle vorgeschlagen): bei Vollausschüttung ohne GF-Gehalt und mit Günstigerprüfung findet die Engine im Bereich 20 000 bis 500 000 EUR keinen Break-even gegenüber dem gewerblichen Einzelunternehmen; bei Ausschüttungsquote 0 % ergibt sich ein Break-even bei etwa 95 000 EUR Gewinn. Der zweite Wert vergleicht Steuer ohne Berücksichtigung des nicht ausgeschütteten Geldes und ist nur als Aufschubvergleich zu verstehen.

## 6. Bewusste Vereinfachungen und Grenzen

| Vereinfachung | Wirkung | Geplant |
|---|---|---|
| Keine Kirchensteuer | Belastung ca. 8-9 % der ESt zu niedrig für Kirchenmitglieder | Phase 2 |
| Keine Hinzurechnungen/Kürzungen bei der GewSt (§8, §9 GewStG) | GewSt bei hoher Fremdfinanzierung zu niedrig | Phase 2 |
| Kein §34a EStG | Thesaurierungsvorteil von EU/PersG nicht abgebildet | Phase 2 |
| Eine Periode, kein Verlustabzug (§10d EStG, §10a GewStG) | Anlaufverluste unberücksichtigt | offen |
| Gleichmäßige Gewinnverteilung bei der Personengesellschaft, keine Sondervergütungen/Sonderbetriebsvermögen | Vereinfachte Zurechnung | offen |
| GmbH: Gehalt ohne Sozialversicherung und ohne Prüfung der Angemessenheit (vGA, Folien 180-183); Gehalt über Gewinn wird auf 0 Gesellschaftsgewinn begrenzt | Netto je Eigentümer ohne Sozialversicherungseffekte | offen |
| Einmalige Betrachtung der Thesaurierung ohne Nachbelastung | Vorteil der GmbH bei Einbehalt überzeichnet, wenn später ausgeschüttet wird | Phase 3 (Barwert) |
| Option nach §32d Abs. 2 Nr. 3 EStG als verfügbar angenommen | Teileinkünfteverfahren nicht immer zugänglich | Anzeige als Annahme |
| Zusammenveranlagung: Partner ohne eigene Einkünfte | Splittingvorteil bei Alleinverdiener | Eingabe erweitern |
| `otherIncome` und `deductions` pauschal | Keine Einzelabbildung von Sonderausgaben (Folien 137-142) | offen |
| Soli auf Abgeltungsteuer pauschal 5,5 % | entspricht dem Skript (Folie 159); Kirchensteuer dabei nicht berücksichtigt | Phase 2 |
| Pauschale Gewerblichkeit/Freiberuflichkeit durch Nutzerwahl | Abgrenzung §15/§18 EStG (Folie 98) wird nicht geprüft | Hinweistext |

## 7. Validierung

Alle Werte aus der Spezifikation (§5) sind automatisierte Tests (Toleranz 0,01 EUR); Zusätzlich hat die Qualitätssicherung eine unabhängige Vergleichsrechnung (Oracle) ausschließlich aus der Spezifikation §3 geschrieben, bevor der Engine-Code gelesen wurde. Der Endstand der Qualitätssicherung (Version 0.3) meldet 165 bestandene Tests, darunter Differenztests der Engine gegen drei unabhängige Oracles (Gründergruppen, Mehrjahresprojektion, Endvermögen). Das erste Oracle stimmt mit der Engine auf ±0,011 EUR überein, geprüft auf einem Raster aus Gewinnen von 0 bis 500 000 EUR, Hebesätzen 200/360/450/580 %, Einzel- und Zusammenveranlagung sowie Ausschüttungsquoten 0/0,5/1; der Gehaltsoptimierer stimmt mit einer Brute-Force-Suche (Raster 100 EUR) auf ±1 EUR überein; jeder Rechenschritt wird aus seinem Ausdrucksbaum neu berechnet (4 064 Schritte, ±0,01 EUR) (Details: `docs/QA_REPORT.md` Abschnitte 8-15).

| Fall | Erwartung |
|---|---|
| ESt Grundtarif 12 348 / 15 000 / 30 000 / 69 878 | 0 / 435 / 4 217 / 18 213 |
| ESt 80 000 / 150 000 / 300 000 | 22 464 / 51 864 / 115 529 |
| Soli bei 80 000 / 150 000 / 300 000 | 251,57 / 2 852,52 / 6 354,10 |
| Splitting zvE 60 000 | 2 * ESt(30 000) = 8 434 |
| Einzelunternehmen gewerblich, Hebesatz 450, Gewinn 80 000 | GewSt 8 741,25; ESt nach §35 14 694; Gesamt 23 435,25 |
| Einzelunternehmen gewerblich, Gewinn 150 000 | GewSt 19 766,25; §35 17 570; Soli 1 659,34; Gesamt 55 719,59 |
| Freiberufler, Gewinn 80 000 | ESt 22 464; Soli 251,57; Gesamt 22 715,57 |
| GmbH, 150 000, GF-Gehalt 0, Vollausschüttung, Abgeltungsteuer | GewSt 23 625; KSt 22 500; Soli 1 237,50; Dividende 102 637,50; Abgeltungsteuer 25 409,38; Soli 1 397,52; Gesamt 74 169,39 |

Weitere, aus dem Skript abgeleitete Kontrollfälle (vorgeschlagen; zum Teil bereits durch die Modulstruktur auf Einzelsteuern prüfbar):

| Quelle | Kontrolle |
|---|---|
| Folie 86, 208 | Tarifbelastung der Kapitalgesellschaft bei Hebesatz 400 %: 14,00 + 15,00 + 0,83 = 29,83 |
| Folie 276 | Tarifbelastung bei Hebesatz 450 % (Karlsruhe): 31,58 % (Engine: 31,575 %) |
| Folie 86 | Abgeltungsteuer-Pfad ohne Pauschbetrag: Gesamtbelastung 48,33 % bei Hebesatz 400 % |
| Folie 278 | §35-Rechenbeispiel (Hebesatz 422 %, Satz 45 %): Gewinn nach Steuern 52,53 |

Beobachtung zum Skript: Folie 145 gibt die Obergrenze der zweiten Progressionszone mit 68.878 EUR an, die Spezifikation und der stetige Tarifverlauf (ESt(69 878) = 18 213, ESt(69 879) = 18 213,55 nach Formel Zone 4, abgerundet 18 213) sprechen für 69.878 EUR. Ich vermute einen Tippfehler im Skript und bitte um kurze Bestätigung.

### 7.1 Auffälligkeit: Wechselwirkung von §35 EStG und Solidaritätszuschlag

Die Qualitätssicherung hat eine Wechselwirkung gefunden, die zunächst kontraintuitiv erscheint und von Engine und unabhängigem Oracle identisch reproduziert wird (also kein Programmfehler, sondern eine Folge der Rechtslage):

- **Freiberufler vs. Gewerbe bei Hebesatz 400 bis 447 %.** Ein gewerbliches Einzelunternehmen kann in der Summe geringfügig *weniger* Steuer zahlen als ein Freiberufler mit gleichem Gewinn, obwohl nur Ersterer Gewerbesteuer schuldet. Erst ab einem Hebesatz von 448 % gilt "Freiberufler <= Gewerbe" strikt (Karlsruhe, 450 %, liegt darüber).
- **Höherer Hebesatz, geringere Gesamtbelastung unter 400 %.** Bei Einzelunternehmen und Personengesellschaft kann ein höherer Hebesatz die Gesamtsteuer senken, solange die §35-Ermäßigung die GewSt noch nicht vollständig neutralisiert ist; für GmbH und Freiberufler tritt das nie auf.
- **Ursache.** Die §35-Ermäßigung mindert die festzusetzende ESt, und diese ist die Bemessungsgrundlage des Soli (Soli nach §35). Liegt die ESt in der Milderungszone des Soli (Satz 11,9 % auf den Betrag über der Freigrenze), spart jeder Euro Ermäßigung bis zu 0,119 EUR Soli. Die Einsparung kann die verbleibende, nicht angerechnete GewSt `(Hebesatz/100 - 4) * Messbetrag` übersteigen, solange Hebesatz < ca. 447,6 %. Die Mehrbelastung ist durch `0,119 * 4 * Messbetrag` nach oben begrenzt; unter 400 % wird die Ermäßigung durch die tatsächlich gezahlte GewSt gekappt, jede zusätzliche GewSt wird voll angerechnet und der Soli sinkt.

Ich halte dies für ein gutes Beispiel, um das Zusammenspiel von Anrechnungsmethode (§35 EStG, Folien 277-278) und Zuschlagsteuer (SolZG, Folie 159) in der Vorlesung zu diskutieren, und stelle es als Frage 3 unten.

## 8. Steuerplanung: legale Gestaltungsmöglichkeiten (Kapitel 4, v0.2)

Kapitel 4 der Vorlesung (Folie 7: Tarifvergleich, Veranlagungssimulation, Kapitalwert, Make or Buy) und Kapitel 1.3 (Folien 31-34: Steuerplanung und -gestaltung als Ziel der Steuerlehre) bilden den Rahmen. Der Optimierer "Steuern legal sparen" der Version 0.2 rechnet ausschließlich legale Gestaltungen (Steuergestaltung, keine Steuerhinterziehung, keine Scheingeschäfte). Jede Maßnahme zeigt den Effekt in EUR, einen Typ (**dauerhaft** oder **Stundung**), die Rechtsgrundlage, Voraussetzungen, ein Risikoniveau und den Hinweis "mit Steuerberater:in prüfen". Die Maßnahmen sind als austauschbare Strategien modelliert (ARCHITECTURE). Eurobeträge nennt dieser Abschnitt nur dort, wo sie durch die Qualitätssicherung geprüft sind (8.4); sonst hängen sie von den Eingaben ab und werden von der Anwendung berechnet.

### 8.1 Dauerhafte Ersparnis oder Stundung

Eine **dauerhafte** Maßnahme senkt die Summe der Steuern über den gesamten Zeitraum. Eine **Stundung** verschiebt nur den Zeitpunkt: Die Steuer wird später nachgeholt (Hinzurechnung, geringere Abschreibung, spätere Ausschüttung). Die Summe bleibt ähnlich, der Zeitwert des Geldes aber nicht: Wird eine Steuerzahlung `D` um `n` Jahre verschoben und beträgt der Kalkulationszins `i`, so ist der Barwertvorteil

```
Barwertvorteil = D - D / (1 + i)^n = D * (1 - (1 + i)^(-n))
```

Der Kapitalwert der Steuerzahlungen eines Unternehmens ist (Kapitel 4, Kapitalwert):

```
Barwert = Summe über t = 0..T von  Steuer_t / (1 + i)^t
```

Eine reine Stundung zeigt deshalb kumuliert über den Horizont annähernd 0 Ersparnis (bis auf Progressionseffekte), aber einen positiven Barwert; die Anwendung bezeichnet dies als "Zinsvorteil". Das ist der didaktische Kern der Zeithorizont-Ansicht (Abschnitt 9).

### 8.2 Maßnahmen im Einzelnen

| Maßnahme | Formel / Modell | Typ | Voraussetzungen und Risiken |
|---|---|---|---|
| GF-Gehalt gegenüber Ausschüttung (GmbH) | Minimiere die Gesamtsteuer der Gründergruppe `T(s)` über das Gehalt `s` je Gründer, `0 <= s <= Gewinn/N`. Je Euro Gewinn über das Gehalt: Netto `1 - tau_s` (progressive ESt mit Soli); über die Ausschüttung: Netto `(1 - t_G) * (1 - t_D)` mit `t_G` = Belastung Gesellschaftsebene (bei Hebesatz 450 %: 31,575 %) und `t_D` Belastung der Dividende. Optimum, wo beide Wege gleich viel netto lassen. Rechnerisch per Rasterverfahren | dauerhaft | Angemessenheit des Gehalts, sonst verdeckte Gewinnausschüttung (§8 Abs. 3 S. 2 KStG, Folien 180-183); Standardmäßig begrenzt die **50 %-Faustregel** die Gehälter aller Gründer:innen zusammen auf höchstens 50 % des Gewinns (Abschnitt 8.3); Sozialversicherung nicht modelliert; Risiko mittel |
| Teileinkünfteverfahren statt Abgeltungsteuer | `T = min(T_Abgeltung, T_Teileinkünfte)` (Folien 84-91); nach Folie 88 vorteilhaft bei Grenzsteuersätzen bis etwa 40 %. Die Wirkung wird gegen die aktuell gewählte Methode gemessen: bei "auto" ist die günstigere schon angesetzt, der Unterschied wird nur informativ genannt | dauerhaft | Antrag nach §32d Abs. 2 Nr. 3 EStG; Beteiligung mindestens 25 % oder mindestens 1 % bei beruflicher Tätigkeit für die Gesellschaft; Risiko niedrig |
| Thesaurierung in der GmbH | Steuer des Jahres bei Vollausschüttung gegen Einbehalt; über mehrere Jahre zählt das **Endvermögen** (Abschnitt 8.4); Steuer der Gesellschafterebene wird bis zur Ausschüttung aufgeschoben (Abschnitt 5) | Stundung | Nachbelastung bei späterer Ausschüttung oder Veräußerung (§17 EStG); Liquiditäts- und Finanzierungsbedarf im Unternehmen; Risiko niedrig |
| Investitionsabzugsbetrag (§7g EStG) | Abzug `IAB = min(50 % * geplante Investition ; 200 000 EUR)` vom Gewinn des Jahres; Gesamtsteuer mit verminderter Bemessungsgrundlage | Stundung | Gewinngrenze 200 000 EUR (steuerlicher Gewinn maßgeblich, BFH III R 38/23); bewegliche Wirtschaftsgüter, Investition innerhalb von drei Jahren, sonst rückwirkende Rückgängigmachung; Hinzurechnung im Investitionsjahr; Risiko niedrig bis mittel; Rechtsstand vor Veröffentlichung prüfen |
| Degressive Abschreibung (30 %) | Zusätzliche Abschreibung im ersten Jahr `max(0 ; min(30 % ; 3 / ND) * A - A / ND)` mit Anschaffungskosten `A` und Nutzungsdauer `ND` | Stundung | Anschaffung 01.07.2025 bis 31.12.2027, höchstens das Dreifache der linearen Abschreibung; spätere Jahre mit geringerer Abschreibung (Nachholeffekt); Risiko niedrig |
| Standort (Hebesatz) | `Delta GewSt = Messbetrag * (Hebesatz_aktuell - Hebesatz_Alternative) / 100`; Vergleich mit den Hebesatz-Vorlagen (vgl. Folien 272, 276) | dauerhaft | Substanzerfordernis: tatsächliche Geschäftsleitung bzw. Betriebsstätte am Standort, keine Briefkastengesellschaft; Zerlegung bei mehreren Betriebsstätten (Folien 267-271); Mindesthebesatz 200 %; Risiko hoch bei fehlender Substanz |
| Rechtsformwechsel | `Delta = T(aktuelle Form) - T(günstigste Form)` | dauerhaft | Steuerliche Folgen der Umwandlung, Kosten und Haftung sind nicht modelliert; im Beratungsgespräch zu klären; Risiko mittel |

Nur als Hinweis (ohne Zahl, mit Voraussetzungen): §34a EStG (Thesaurierungsbegünstigung, Phase 2), Holdingstruktur (§8b KStG: 95 % der Dividenden steuerfrei, Folien 209-213; Schachtelprivileg bei der GewSt, §9 Nr. 2a GewStG), Vermeidung der Abfärbung (§15 Abs. 3 Nr. 1 EStG), Zusammenveranlagung (§26b EStG, Folie 155), Sonderausgaben und Altersvorsorge (Folien 137-142; Eingabe `deductions`).

Für das Vorgehen gilt: Die Anwendung zeigt je Maßnahme den Rechenweg; "Anwenden" setzt die zugehörige Eingabe (zum Beispiel das optimale Gehalt), "Zurücksetzen" stellt den Ausgangszustand wieder her. Das entspricht der Veranlagungssimulation aus Kapitel 4: Variation der Eingangsgrößen und Vergleich der Steuerbelastung.

### 8.3 Gehalt des Gesellschafter-Geschäftsführers: die 50 %-Faustregel

Ohne Begrenzung würde der Optimierer bei hohen Gewinnen sehr hohe Gehälter vorschlagen, weil das Gehalt Gewerbesteuer und Körperschaftsteuer senkt. Die Anwendung begrenzt das Gehalt deshalb standardmäßig durch eine **Faustregel aus der BFH-Rechtsprechung zur Angemessenheit** (BFH I R 50/94, 50 %-Grenze bei Gewinntantiemen): Nach Abzug der Geschäftsführerbezüge soll der GmbH ein Jahresüberschuss vor Ertragsteuern in mindestens gleicher Höhe verbleiben. Das Modell setzt `Summe der Gehälter <= 50 % * Gewinn`. Dies ist ausdrücklich **eine Annahme und keine gesetzliche Grenze**; im Einzelfall entscheidet der Fremdvergleich. Die Eingaben `salaryLimit` (Faustregel oder keine Grenze) und `salaryCap` (feste Obergrenze je Gründer:in) überschreiben die Voreinstellung. Zusätzlich warnt die Anwendung bei Gehältern über 150 000 EUR je Gründer:in oder oberhalb der Faustregel und nennt, welche Mehrersparnis ohne Begrenzung möglich wäre ("unbegrenztes Optimum"), samt dem Risiko einer verdeckten Gewinnausschüttung. Der Optimierer empfiehlt nie ein schlechteres Gehalt als das aktuell eingestellte.

### 8.4 Gewinnverwendung: Endvermögensmethode

Steuersummen allein bewerten Thesaurierung gegenüber Ausschüttung unvollständig, weil das einbehaltene Geld weiter arbeitet. Die Anwendung vergleicht deshalb das **Endvermögen des Gesellschafters** am Horizontende (Barwert mit dem Kalkulationszins):

- **Einbehalten (Thesaurierung):** Der Gewinn nach Steuern bleibt in der GmbH und erzielt dort die Rendite `r_G` (Gesellschaftsebene besteuert); im letzten Jahr wird alles ausgeschüttet und besteuert (Schlussausschüttung).
- **Ausschütten und anlegen:** Die Dividende wird jedes Jahr versteuert und privat mit der Rendite `r_P` angelegt; die Erträge unterliegen der Abgeltungsteuer mit Soli (26,375 %) nach Sparer-Pauschbetrag.
- **Schütt-aus-Hol-zurück:** ausschütten, versteuern, als Einlage wieder in die GmbH geben.

Kontrollgröße: Sind beide Renditen 0, so ist der Endvermögensunterschied gleich dem Unterschied der kumulierten Steuern (vom Oracle bestätigt). Ergebnisse der Prüfung (QA_REPORT Abschnitt 15; Beispiel Gewinn 200 000 EUR, Rendite 5 %):

**Hebesatz-Schwelle.** Bei gleichen Renditen wächst der Vorteil des Einbehaltens mit dem Horizont genau dann, wenn die Steuerbelastung der Erträge in der GmbH unter der privaten Belastung (Abgeltungsteuer mit Soli, 26,375 %) liegt. Belastung in der GmbH: `KSt * 1,055 + 3,5 % * Hebesatz`. Die Schwelle ist daher

```
Hebesatz* = (26,375 % - KSt * 1,055) / 3,5 %      2026/27 (KSt 15 %):  (26,375 % - 15,825 %) / 3,5 % = ca. 301 %
                                                   ab 2032 (KSt 10 %):  ca. 452 %
```

Vorteil Einbehalten minus Ausschütten nach 2 / 5 / 10 Jahren in EUR (getestet):

| Hebesatz | 2 Jahre | 5 Jahre | 10 Jahre | Verlauf |
|---|---|---|---|---|
| 200 % | -72 | 2 321 | 22 740 | wächst |
| 360 % | -381 | -1 130 | +4 166 | Vorzeichen wechselt nach den KSt-Senkungen |
| 450 % | -535 | -2 845 | -5 053 | schrumpft |

Ohne GewSt auf die Erträge gewinnt das Einbehalten ab dem zweiten Jahr immer. **Warum Einbehalten verlieren kann:** (1) Die GewSt trifft auch die Erträge in der GmbH; bei hohem Hebesatz ist die Belastung dort höher als die private Abgeltungsteuer (Hebesatz 450 %: 15,825 % + 15,75 % = 31,575 % gegen 26,375 %). (2) Die Schlussausschüttung fällt in einem Jahr gebündelt an und kann im Teileinkünfteverfahren in höhere Progressionsstufen führen; verteilte Ausschüttungen nutzen niedrigere Stufen mehrfach (Klammereffekt).

**Schütt-aus-Hol-zurück.** Im Einjahresvergleich ist das Verfahren nie günstiger als Einbehalten (zusätzliche Steuer auf der Gesellschafterebene bei unverändertem Kapital). Im Mehrjahresvergleich kann es jedoch **günstiger** sein: Der Sparer-Pauschbetrag von 1 000 EUR je Gründer:in wird bei jährlicher Ausschüttung jedes Jahr genutzt, beim Einbehalten nur einmal in der Schlussausschüttung. Der Vorteil beträgt höchstens `(H - 1) * 1 000 EUR * 26,375 %` je Gründer:in. Dies ist ein Lehrbeispiel zur Wirkung von Freibeträgen, kein Gestaltungsrat (Gebühren und Missbrauchsprüfung nicht modelliert).

**§34a EStG.** Die Anwendung zeigt die Thesaurierungsbegünstigung als Stundung, nicht als Ersparnis: Satz 28,25 % zuzüglich Soli (2026/27, danach 27 %, 26 %, ab 2032 25 %) und Nachversteuerung 25 % zuzüglich Soli bei Entnahme. Die Gesamtbelastung beträgt 48,3 % und liegt damit über dem Spitzensteuersatz von 47,5 % (45 % * 1,055); erst ab 2032 liegt sie darunter (45,8 %). Der Vorteil ist also der Zinseffekt der Verschiebung.

### 8.5 Rangfolge: Top-3 gegenüber der empfohlenen Rechtsform

Die Oberfläche zeigt höchstens drei Maßnahmen ("Top 3"). Eine Maßnahme zählt nur dann als Sparhebel, wenn sie das Ergebnis gegenüber der **aktuell empfohlenen Rechtsform** verbessert: `Vorteil = Steuer(empfohlene Form) - min über zulässige Formen der Steuer nach Maßnahme`; maßgeblich ist, dass dieser Wert größer als 0,5 EUR ist. Maßnahmen, die nur die Steuer einer ohnehin teureren Form senken, erscheinen unter "weitere". Wird durch eine Maßnahme eine andere Form günstigste, wird dies ausgewiesen. Im Ergebnis stimmt der Antwortsatz der Anwendung ("empfohlen: ...") mit dem Ergebnis des unabhängigen Oracles überein, auch mit gehaltsoptimierter GmbH (120 Szenarien). Die Finanzierungs- und Gewinnverwendungsvergleiche stehen in einer eigenen Karte und werden nicht als Sparhebel gerankt.

## 9. Gründermodell, Zeithorizonte und Formeldarstellung (v0.2)

### 9.1 Gründermodell: Vergleich bei fester Gründergruppe

Die Eingabe `founders` (Anzahl der Gründer:innen) ersetzt die frühere freie Gesellschafterzahl. Bei **einer** Person werden Einzelunternehmen und Ein-Personen-GmbH verglichen, bei **zwei oder mehr** die Personengesellschaft und die GmbH mit N Gesellschaftern; die jeweils nicht passende Form wird mit Hinweis ausgeblendet. In der GmbH ist das Gehalt je Gründer:in angesetzt, Dividenden werden gleichmäßig verteilt, die persönliche Steuer wird je Person getrennt berechnet. Ausgewiesen werden Summen der Gründergruppe sowie "pro Gründer:in".

Begründung: Ein Vergleich der Steuer von zwei Personen mit der Steuer einer Person ist kein gleichartiger Rechtsformvergleich; der doppelte Grundfreibetrag ließe die Personengesellschaft künstlich günstig erscheinen. Die Rechtsformwahl wird immer für eine gegebene Gründergruppe getroffen. Bei der freiberuflichen Personengesellschaft verweist die Anwendung auf die Abfärbung (§15 Abs. 3 Nr. 1 EStG; gewerbliche Nebentätigkeit macht alle Einkünfte gewerblich, Bagatellgrenze der Rechtsprechung 3 % des Umsatzes und 24 500 EUR).

### 9.2 Kurz-, mittel- und langfristige Sicht (Projektion und Kapitalwert)

Ein Umschalter wechselt alle Ergebnisansichten zwischen drei Horizonten:

| Sicht | Horizont | Inhalt |
|---|---|---|
| Kurzfristig | Jahr 2026 | Einjahresvergleich wie bisher; Stundungen als Effekt "dieses Jahr" |
| Mittelfristig | 2026-2030 | Jahrestabelle und kumulierte Steuer je Rechtsform; gesetzliche KSt-Senkung (2028: 14 %, 2029: 13 %, 2030: 12 %); Rückabwicklung von Stundungen; sich ansammelnde thesaurierte Gewinne |
| Langfristig | 2026-2035 | wie oben mit 11 % (2031) und 10 % ab 2032; Ausschüttung aller thesaurierten Gewinne am Horizontende; **Barwert aller Steuerzahlungen** je Rechtsform; Break-even eines Wechsels über die Zeit |

Zusätzliche Eingaben (Block "Planung"): Gewinnwachstum (Standard 3 % p. a.), Kalkulationszins (Standard 5 % p. a.), Investitionsjahr, Ausschüttung am Ende. Der Barwert ist `Summe Steuer_t / (1 + i)^(t - 2026)`; bei Zins 0 entspricht er der kumulierten Summe. Dies verbindet die Anwendung mit dem Kapitalwertkonzept aus Kapitel 4 und der Veranlagungssimulation über mehrere Perioden.

**Didaktischer Kern:** Eine reine Stundung (zum Beispiel Investitionsabzugsbetrag) zeigt kumuliert über den Horizont annähernd 0 Ersparnis, aber einen positiven Barwert: Der Vorteil ist der Zinsvorteil aus der späteren Zahlung. Eine dauerhafte Maßnahme zeigt dagegen in beiden Größen einen Effekt.

**Annahmen der Projektion (offen ausgewiesen):**

- Die Parameter der Jahre ab 2027 sind die Werte von 2026 ("Tarif 2026 fortgeschrieben, Inflationsanpassung nicht modelliert"); sie sind in der Anwendung als Annahme gekennzeichnet.
- Die Körperschaftsteuersätze folgen dem geltenden Gesetz (Gesetz für ein steuerliches Investitionssofortprogramm, 2025; vor Veröffentlichung prüfen) und sind als Gesetz gekennzeichnet.
- Gewinn wächst mit konstanter Rate; Kalkulationszins ist konstant; keine Verluste, keine Umwandlungsfolgen.
- Die Steuerwirkungen künftiger Rechtsänderungen (zum Beispiel §34a-Satz ab 2028) sind in Phase 2 vorgesehen.

### 9.3 Formeldarstellung als didaktische Gestaltungsentscheidung

Jeder Rechenschritt wird intern als **Ausdrucksbaum** (Expr) gespeichert: Zahlen mit Bezeichnung, Herkunft und Gesetzesverweis, Operatoren (+, -, *, /, min, max, Abrundung auf 100 bzw. 1 EUR) und benannte Funktionen wie `ESt(zvE)` nach §32a. Aus diesem einen Baum werden Berechnung, Formeltext und KaTeX-Formel erzeugt; dadurch kann Darstellung und Rechenergebnis nicht auseinanderlaufen. Gestaltung:

1. **Rechenkette:** senkrechte Aufstellung wie ein Steuerbescheid (Operator, Bezeichnung, Herkunft, Betrag), gegliedert in Unternehmens- und Gesellschafterebene.
2. **Formel-Chips in Tooltips:** Operanden als Chips, eingefärbt nach Herkunft (Eingabe, Vorgabe, Vorlage, Gesetz, Annahme, berechnet), mit Paragrafenverweis.
3. **Lernmodus "Formel":** Ableitung in drei Zeilen (symbolisch, eingesetzt, Ergebnis), etwa `ESt = 0,42 * x - 11 135,63`, dann `= 0,42 * 150 000 - 11 135,63`, dann `= 51 864 EUR`.
4. **Tarif-Visualizer:** Grenz- und Durchschnittssteuersatz nach §32a mit Zonengrenzen und der Lage des zu versteuernden Einkommens je Gründer:in; veranschaulicht Progression, Splitting und die Aufteilung in Gehalt und Dividende.
5. **Wasserfalldiagramm** je Rechtsform: Gewinn, abzüglich GewSt, KSt, ESt und Soli, bis zum Netto.

Die Kennzeichnung der Herkunft jeder Zahl (Eingabe, Gesetz, Annahme) ist für die Lehre bewusst gewählt: Studierende sollen erkennen, welche Größe Gesetz ist und welche eine Modellannahme.

## 10. Geplante Erweiterungen

- **Phase 2 (Steuertiefe):** §34a EStG, Kirchensteuer, GewSt-Hinzurechnungen und -Kürzungen (§8 Nr. 1 GewStG, Folien 249-250), Mehrjahressicht mit der gesetzlich beschlossenen KSt-Senkung 2028 bis 2032, Gründungskostenmodul (Kartenterminal: prozentuale Gebühr gegen Mietmodell, Break-even nach monatlichem Kartenumsatz; GWG-Grenze 800 EUR netto; Buchhaltungssoftware).
- **Phase 3 (Steuerplanung, vgl. Kapitel 4):** Kapitalwert nach Steuern für Investitions- und Finanzierungsentscheidungen (der Barwert der Steuerzahlungen ist bereits in v0.2 enthalten), Make-or-Buy-Fallstudie, Standortvergleich über Hebesätze (Folie 276) sowie Import von Unternehmensdaten (CSV) für Unternehmenskunden.

## 11. Fragen für Ihr Feedback

1. **Thesaurierung und Vergleichsmaßstab.** Soll der Rechtsformvergleich in der Lehre primär bei Vollausschüttung erfolgen (wie im Skript, Folien 86-88), oder ist eine Barwertbetrachtung mit angenommener Ausschüttungsstrategie die didaktisch bessere Standardansicht?
2. **Günstigerprüfung als Standard.** Die Voreinstellung wählt die günstigere von Abgeltungsteuer und Teileinkünfteverfahren und unterstellt die Voraussetzungen des §32d Abs. 2 Nr. 3 EStG. Ist es sinnvoller, die Abgeltungsteuer als Regelfall zu zeigen und das Teileinkünfteverfahren nur auf Wunsch (mit Hinweis auf die Voraussetzungen)?
3. **§35 EStG und Soli.** Die Anrechnung wird mit dem Ermäßigungshöchstbetrag modelliert und der Soli auf die ESt nach Ermäßigung berechnet; bei der Personengesellschaft wird gleichmäßig auf Gesellschafter verteilt. Entspricht das Ihrer Klausurkonvention, insbesondere bei weiteren Einkünften? Konkret: Bei Hebesätzen von 400 bis 447 % kann das gewerbliche Einzelunternehmen wegen der Soli-Wirkung der Ermäßigung minimal günstiger sein als der Freiberufler (Abschnitt 7.1); ist dieser Effekt in Ihrer Lehre bekannt und sollte er in der Anwendung ausdrücklich erläutert werden?
4. **Geschäftsführergehalt.** Wie sollen Angemessenheit (vGA) und Sozialversicherung für den Gesellschafter-Geschäftsführer im Modell behandelt werden, um weder zu stark zu vereinfachen noch in Einzelfallprüfungen zu geraten?
5. **Fallstudien aus Kapitel 4.** Welche der Planungsmodelle (Kapitalwert nach Steuern, Make-or-Buy, Standortwahl) sind für die Lehre am wertvollsten, und dürfen Klausur-ähnliche Aufgaben aus der Vorlesung als eingebaute Übungsbeispiele verwendet werden?
6. **Optimierer und Angemessenheit.** Der Optimierer sucht das gesamtsteuerminimale Geschäftsführergehalt und warnt ab Gehältern von mehr als 150 000 EUR je Gründer:in oder mehr als 75 % des Gewinns (verdeckte Gewinnausschüttung). Sind diese Schwellen als Warnhinweis didaktisch sinnvoll, oder sollte die Anwendung gar keinen "optimalen" Wert nennen und nur den Zielkonflikt (Gesellschaftsebene gegen Progression) zeigen?
7. **Zinsvorteil von Stundungen.** Stundungsmaßnahmen werden mit einem Kalkulationszins von 5 % (einstellbar) bewertet. Welche Konvention verwenden Sie in der Vorlesung für den Zins bei Steuerzahlungen (Fremdkapitalzins, Alternativrendite, nachsteuerlicher Zins), und soll die Anwendung den Zins nach Steuern ansetzen?
8. **Endvermögen und Hebesatz.** Die Anwendung bewertet Thesaurierung gegen Ausschüttung über das Endvermögen mit Renditen in der GmbH und privat; ergibt sich daraus eine Hebesatz-Schwelle von etwa 301 % heute (KSt 15 %) und etwa 452 % ab 2032 (KSt 10 %), und verändert sich dadurch der Vorteil des Einbehaltens mit dem Horizont? Ist diese Schwelle (und der Klammereffekt der Schlussausschüttung sowie der Sparer-Pauschbetrag beim Schütt-aus-Hol-zurück) in der Vorlesung bekannt, und wollen Sie sie als Übungsaufgabe nutzen?
9. **50 %-Faustregel.** Ist die Faustregel (BFH I R 50/94) als voreingestellte Grenze für das Geschäftsführergehalt vertretbar, oder sollte die Anwendung ohne Grenze rechnen und nur warnen?
