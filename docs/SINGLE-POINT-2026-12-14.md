# Single-point rubrics — 14 december 2026

Bij Aantal niveaus staat naast 3, 4 en 5 de keuze Single point rubric. Nieuwe rubrics blijven standaard drie puntniveaus gebruiken. Single point heeft een eigen formaat (versie 6, rubricType single-point), één verwachting voor een 5,5 per criterium en een weegfactor van 1 tot 3. Geavanceerd en N-term zijn niet van toepassing. Omschakelen met bestaande tekst vraagt bevestiging; na cijfers of feedback blijft de rubricsoort vaststaan. Beschrijvingen langer dan 400 tekens moeten eerst worden ingekort voordat naar puntniveaus kan worden teruggeschakeld.

Ontwerpen toont beschrijving en instelbare weegfactor. Invullen toont een optioneel feedbackveld rechts en daaronder een cijferslider van 0 tot 10 met markering 5,5. De compacte weegfactorbadge blijft zichtbaar zonder instelbare schuif. Alleen bewust toegekende cijfers tellen mee; de visuele beginstand 5,5 levert geen automatische beoordeling op. Het eindcijfer verschijnt na beoordeling van alle actieve criteria en is het gewogen gemiddelde op één decimaal. Nul is een geldig criterium- en eindcijfer.

De leerlingdeellink heeft dezelfde indeling, met niet-bedienbare cijferbalken. De volledige rubric, gekozen scores en feedback zitten als momentopname in de link; latere wijzigingen veranderen eerdere links niet. Klassieke en legacydeellinks behouden hun eigen normering.

Opslag, klasbestanden, CSV, individuele PDFs, ZIP en resultatenoverzicht ondersteunen single point. PDFs bevatten verwachtingen, gewichten, feedback en vaste cijferbalken. De AI-instructie, beide voorbeeldbestanden en het JSON Schema ondersteunen beide rubricsoorten.

Validatie: 106 automatische tests slagen met `node --test tests/*.test.cjs`. Aanvullend in de browser gecontroleerd: standaard 3 niveaus, overstappen, twee criteria maken, weging, feedback, expliciete 5,5, sliders bedienen, eindcijfer, nulscore, herladen met behoud van feedback, resultatenoverzicht, delen en onveranderde momentopname. Leerlingweergave op 390 px zonder horizontale overflow; geen bedienbare leerlingvelden of browserfouten.
