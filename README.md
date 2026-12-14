# OnlineRubric

**Rubrics ontwerpen, leerlingen beoordelen en resultaten delen. Gewoon in je browser.**

[Open OnlineRubric](https://onlinerubric.nl/)

OnlineRubric is een gratis Nederlandstalige webtool voor docenten. Je hebt voor OnlineRubric geen account nodig. Rubrics en leerlinggegevens blijven lokaal in je browser.

## Van rubric naar resultaat

1. **Ontwerpen:** kies drie, vier of vijf puntniveaus, of een single point rubric. Bepaal de weging per criterium. Puntniveaus gebruiken standaard N-term 1,0; single point gebruikt het gewogen gemiddelde van criteriumcijfers.
2. **Invullen:** voeg leerlingen of groepen toe en beoordeel hun werk. Leerlingen kun je importeren uit Magister; groepen uit een groepsbestand of opgeslagen groepenlijst.
3. **Resultaten:** bekijk het overzicht en deel beoordelingen via PDF of een persoonlijke deellink. Download cijfers als CSV.

Je werk wordt automatisch in je browser bewaard. Sla het ook op als `.rubric`-bestand voor een reservekopie of om op een andere computer verder te werken.

![De editor van OnlineRubric](docs/screenshots/editor.jpg)

## Een rubric maken met je eigen AI

**Maak je rubric met je eigen AI-dienst en account. De basisprompt helpt je AI stap voor stap een rubric te maken die je in OnlineRubric kunt openen.**

Op de [AI-hulppagina](https://onlinerubric.nl/ai.html) kopieer je de basisprompt en verstuur je hem naar je eigen AI. Die vraagt door over je opdracht, leerdoelen en eventuele bestanden. Controleer het voorstel en geef akkoord. Download daarna het `.rubric`-bestand en open het in OnlineRubric.

## Beoordelingen delen

Een leerlingdeellink toont alleen de betreffende beoordeling. Het is een momentopname: na wijzigingen moet je een nieuwe link delen. Oudere rubricbestanden behouden hun oorspronkelijke cijferberekening totdat je bewust omzet naar de N-term. Bestaande deellinks blijven ongewijzigd.

![De leerlingweergave van een ingevulde rubric](docs/screenshots/learner-view.jpg)

Bij een **single point rubric** beschrijf je per criterium de verwachting voor een 5,5. Je beoordeelt met sliders van 1 tot 10, met 5,5 in het midden. Links staan optionele verbeterpunten en rechts optionele sterke punten. De leerling ziet dezelfde indeling met vaste cijferbalken.

![Single-point beoordeling voor een leerling](docs/screenshots/single-point.jpg)

*De namen en beoordelingen in de screenshots zijn fictief.*

## Privacy

De bronversie bevat geen analytics. Alleen de officiële website gebruikt zelfgehoste, cookieloze Umami-bezoekstatistieken; leerlingdeellinks worden niet gemeten. OnlineRubric heeft geen database met leerlinggegevens. De inhoud wordt in je browser verwerkt. Een deellink bevat de beoordeling in de link zelf; behandel deze als een persoonlijk document.

GitHub Pages verzorgt de hosting en verwerkt technische bezoekgegevens, zoals het IP-adres. Deel met je eigen AI alleen materiaal dat je daar mag gebruiken; laat leerlingnamen en beoordelingen weg.

## Zelf gebruiken en ontwikkelen

De website bestaat uit HTML, CSS en JavaScript, zonder buildstap. Serveer de projectmap met een lokale webserver. PDF- en ZIP-bibliotheken zijn meegeleverd in `vendor/`.

- Tests: `node --test tests/*.test.cjs` (Node.js 22+).
- Bestandsformaat: [JSON Schema](rubric.schema.json) en [voorbeeldrubric](examples/ai-voorbeeld.rubric).
- Hosting: GitHub Actions publiceert `main` op GitHub Pages. Alleen het publicatiebestand krijgt Umami en de bijbehorende privacytekst; de bron-HTML blijft zonder analytics. `CNAME` koppelt onlinerubric.nl.
- Problemen of ideeën: [GitHub Issues](https://github.com/BjornB2/RubricGenerator/issues). Gebruik daar geen echte leerlinggegevens.

Gemaakt door **Björn Heirman**, docent Onderzoek & Ontwerpen aan het Coornhert Lyceum in Haarlem. [Contact](mailto:bjorn@heirman.nl).

## Licentie

Copyright © 2026 Björn Heirman. Vrije software onder [AGPL-3.0-or-later](LICENSE). De bibliotheken in `vendor/` hebben hun eigen licenties.
