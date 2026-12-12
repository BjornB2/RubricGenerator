# OnlineRubric

**Rubrics ontwerpen, leerlingen beoordelen en heldere resultaten delen. Gewoon in je browser.**

[OnlineRubric openen](https://onlinerubric.nl/) · [Mogelijkheden](#mogelijkheden) · [Privacy](#privacygericht-ontworpen) · [Zelf gebruiken](#lokaal-gebruiken)

OnlineRubric is een Nederlandstalige webtool voor docenten. Je maakt er rubrics met drie tot vijf puntniveaus mee, beoordeelt leerlingen online en genereert direct een printklare PDF. Er is geen account nodig en leerlinggegevens blijven lokaal in de browser.

## In beeld

### Een rubric ontwerpen

![De editor van OnlineRubric met een voorbeeldrubric in de donkere weergave](docs/screenshots/editor.jpg)

Criteria zijn eenvoudig te ordenen, te wegen en te voorzien van drie tot vijf puntniveaus.

### Een beoordeling delen

![De leerlingweergave van een ingevulde voorbeeldrubric](docs/screenshots/learner-view.jpg)

Een leerling krijgt via de deellink alleen de eigen rubric of beoordeling te zien. De gebruikte namen en inhoud in deze screenshots zijn fictief.

## Waarom OnlineRubric?

- **Privacygericht:** rubrics, leerlingnamen, beoordelingen, cijfers en opmerkingen blijven lokaal in de browser.
- **Direct bruikbaar:** geen account, installatie of database nodig.
- **Eén overzichtelijke werkwijze:** via de vaste onderdelen Bewerken, Invullen en Resultaten.
- **Geschikt voor scherm en papier:** de invulweergave werkt responsief en de PDF is opgemaakt voor liggend A4.

## Mogelijkheden

- Rubrics maken met drie tot vijf puntniveaus (0 tot en met 2, 3 of 4 punten)
- Criteria toevoegen, dupliceren, verwijderen en verslepen
- Per criterium instellen of het 1×, 2× of 3× meetelt
- Automatische puntentelling en omzetting naar cijfers van 1 tot en met 10
- Lineaire normering of zelf kiezen bij welk percentage van de punten een 6 wordt gegeven
- Cijfers op één decimaal of naar keuze afgerond op halve cijfers; oude bestanden behouden hun afronding
- Inklapbare zijbalk op desktop en zichtbare leerlingenimport bij Invullen
- AI-hulp met lescontext, kopieerbare bestandsinstructie en een downloadbaar voorbeeld
- Meerdere leerlingen binnen één klas of cluster beoordelen
- Klas of cluster en docentnaam of docentcode één keer instellen voor de hele beoordeling
- Een leerlinglijst afzonderlijk openen en opslaan zonder de huidige rubric te vervangen
- Magister-CSV’s automatisch herkennen als leerling- of groepenlijst; bij leerlingen kiezen tussen roepnamen en volledige namen
- Een complete klas met rubric en beoordelingen openen en opslaan
- Een lege of ingevulde leerlingbeoordeling delen via een zelfstandige deellink
- Eén leerling-PDF, alle voltooide PDF's of alle PDF's als ZIP downloaden
- Een webgebaseerd klasoverzicht met kengetallen, cijferverdeling en analyse per criterium
- Een alfabetische cijferlijst als CSV downloaden met instelbare kolommen en leerlingdeellinks
- De cijferlijst, klassikale statistieken zonder leerlingnamen of beide samen als PDF downloaden
- Een liggende A4-preview en printklare PDF genereren
- Lichte en donkere schermweergave
- Aangepaste bediening voor kleinere schermen

## Snel beginnen

1. Open [onlinerubric.nl](https://onlinerubric.nl/).
2. Geef de rubric een naam en kies drie, vier of vijf puntniveaus.
3. Voeg criteria, omschrijvingen en eventuele weging toe.
4. Ga naar **Invullen** om leerlingen te beoordelen en naar **Resultaten** voor de klasanalyse.
5. Sla het werk lokaal op als `.rubric`-bestand of maak voor een leerling een deellink.

## AI gebruiken voor een rubric

Open **Rubric maken met AI**. De hulp bestaat uit uitleg voor de docent over lescontext en projectmateriaal, en een kopieerbare instructie voor de AI over de inhoud en het `.rubric`-bestandsformaat. Download het door de AI gegenereerde bestand en open het via **Bestand openen**. De app controleert het formaat voordat de rubric wordt vervangen. Er is geen AI-koppeling in de website; je kiest zelf welke AI je gebruikt en welke lesinformatie je daar deelt.

Het actuele AI-bestandsformaat is versie 5 en ondersteunt 3–5 puntniveaus, weging en cijferinstellingen. De puntlabels zijn vast: `0 punten`, `1 punt`, `2 punten` en eventueel `3 punten` en `4 punten`. `grading: {"mode":"linear"}` rekent van een 1 bij nul punten naar een 10 bij alle punten. Met `grading: {"mode":"custom","sixAt":50}` wordt een 6 gegeven bij 50% van de maximale punten; `sixAt` is een percentage groter dan 0 en kleiner dan 100. Nieuwe rubrics gebruiken standaard één decimaal (`rounding: "decimal"`); `"half"` rondt af op halve cijfers.

Bestanden van versie 4 en ouder behouden hun bestaande niveaus, cijferberekening en afronding. Ze worden pas op eigen verzoek omgezet naar de nieuwe puntniveaus en cijferinstellingen. Nieuwere bestanden kunnen door een oudere versie van de website onjuist worden gelezen; gebruik de bijgewerkte site.

## Privacygericht ontworpen

OnlineRubric verwerkt de inhoud van rubrics en beoordelingen volledig in de browser. Rubrics, leerlingnamen, beoordelingen, cijfers en opmerkingen worden niet naar een OnlineRubric-database gestuurd. De beheerder van OnlineRubric kan deze gegevens niet inzien.

De toepassing gebruikt geen gebruikersaccounts, analytics, trackingcookies of externe scripts voor de werking van de app. Wijzigingen worden automatisch bewaard in de lokale browseropslag, vergelijkbaar met andere gegevens op een docentenlaptop.

De website draait als statische website op GitHub Pages. GitHub verwerkt bij het laden technische bezoekgegevens, waaronder het IP-adres, voor beveiligingsdoeleinden. GitHub ontvangt niet de inhoud van rubrics of beoordelingen.

Een losse rubric voor een collega bevat geen leerlinggegevens en kan als `.rubric`-bestand worden gedeeld. Een leerlingdeellink bevat uitsluitend de beoordeling van die ene leerling. De informatie is compact verwerkt in het gedeelte na het `#`-teken en wordt niet naar de webserver gestuurd. Behandel een leerlinglink daarom als een persoonlijk document en deel hem alleen met de bedoelde ontvanger.

## Bestanden openen en opslaan

Bij openen en opslaan kan worden gekozen uit drie varianten:

1. **Alleen rubric:** het rubricontwerp zonder leerlingen of beoordelingen.
2. **Alleen leerlinglijst:** de klas- of clusternaam en de namen van leerlingen, zonder rubric of beoordelingen. Bij het openen vervangt deze de huidige leerlinglijst en beoordelingen; de openstaande rubric blijft behouden.
3. **Alles:** de rubric, leerlinglijst en alle aanwezige beoordelingen.

Een afzonderlijke leerlinglijst wordt opgeslagen als `Leerlinglijst Klasnaam.rubric`. Alle `.rubric`-bestanden bevatten gewone JSON en oudere `.json`-exports kunnen nog steeds worden geopend. De klas- of clusternaam wordt gebruikt om lokale bestanden herkenbaar te houden en om resultaten van verschillende groepen uit elkaar te houden.

Chrome en Edge bieden waar mogelijk een bestandskiezer waarmee een locatie en bestandsnaam kan worden gekozen. In andere browsers wordt automatisch de normale downloadfunctie gebruikt.

## Lokaal gebruiken

Er is geen installatie of buildstap nodig. Open `index.html` rechtstreeks in een moderne browser. Voor gedrag dat een normale webomgeving vereist, kan de map ook via een eenvoudige lokale webserver worden geopend.

De toepassing bestaat uit gewone HTML, CSS en JavaScript. De benodigde PDF- en ZIP-bibliotheken staan lokaal in de map `vendor`, waardoor de kernfuncties niet afhankelijk zijn van externe diensten.

## Projectstructuur

- `index.html`: pagina's, bediening en dialoogvensters
- `styles.css`: schermweergave, responsive gedrag en printopmaak
- `app.js`: rubricbewerking, beoordelingen, import, export, delen en PDF-generatie
- `navigation.js` en `navigation.css`: inklapbare desktopzijbalk
- `enhancements.js` en `enhancements.css`: leerlingenimport, voortgang, voorbeeld en herstel bij verwijderen
- `ai.html`, `ai.js` en `ai.css`: hulp bij rubrics genereren met de eigen AI
- `rubric.schema.json`: machineleesbare beschrijving van rubricformaat versie 5
- `vendor/`: lokaal meegeleverde bibliotheken voor PDF- en ZIP-bestanden
- `docs/screenshots/`: productbeelden voor deze README

## Publiceren met GitHub Pages

De kerncontroles zijn lokaal uit te voeren met `node --test tests/*.test.cjs` (Node.js 22 of nieuwer). Deze controleren onder meer oude bestanden, afronding, 3–5 puntniveaus en oudere niveaus, beoordelingen, deellinks en PDF-generatie. Controleer daarnaast de bediening in een browser, op desktop en mobiel.

De website kan rechtstreeks vanaf de hoofdbranch worden gepubliceerd:

1. Open in GitHub **Settings > Pages**.
2. Kies **Deploy from a branch**.
3. Selecteer de branch `main` en de repository-root `/`.
4. Sla de instelling op.

Omdat de toepassing statisch is, zijn geen buildcommando's of omgevingsvariabelen nodig. Het bestand `CNAME` koppelt de GitHub Pages-site aan [onlinerubric.nl](https://onlinerubric.nl/).

## Bijdragen

Problemen en verbetervoorstellen zijn welkom via [GitHub Issues](https://github.com/BjornB2/RubricGenerator/issues). Gebruik daarbij geen echte leerlingnamen, beoordelingen of leerlinglinks.

OnlineRubric is gemaakt door **Björn Heirman**, docent Onderzoek & Ontwerpen aan het Coornhert Lyceum in Haarlem. Contact: [bjorn@heirman.nl](mailto:bjorn@heirman.nl).

## Licentie

Copyright © 2026 Björn Heirman.

OnlineRubric is vrije software onder de **GNU Affero General Public License, versie 3 of later** (`AGPL-3.0-or-later`). Commercieel gebruik is toegestaan. Wie een aangepaste versie verspreidt of via een netwerk beschikbaar stelt, moet de bijbehorende broncode onder dezelfde licentie beschikbaar maken. Zie [`LICENSE`](LICENSE) voor de volledige voorwaarden.

De afzonderlijke bibliotheken in `vendor/` blijven onder hun eigen licentievoorwaarden vallen.
