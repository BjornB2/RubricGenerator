const exampleRubric = {
  version: 5,
  rubricType: 'levels',
  rounding: 'decimal',
  grading: { mode: 'nterm', n: 1 },
  subjectType: 'student',
  title: 'Ontwerpverslag',
  levelNames: ['0 punten', '1 punt', '2 punten'],
  criteria: [
    {
      id: 'onderbouwing',
      title: 'Onderbouwing van ontwerpkeuzes',
      levels: [
        'Ontwerpkeuzes zijn niet onderbouwd met de eisen uit de opdracht.',
        'De belangrijkste ontwerpkeuzes zijn onderbouwd met de eisen uit de opdracht.',
        'Ontwerpkeuzes zijn onderbouwd met de eisen; alternatieven zijn vergeleken en de afweging is toegelicht.'
      ],
      weight: 1
    }
  ]
};

const singlePointExample = {
  "version": 7,
  "rubricType": "single-point",
  "rounding": "decimal",
  "grading": {
    "mode": "direct"
  },
  "subjectType": "student",
  "title": "Ontwerpverslag",
  "levelNames": [],
  "criteria": [
    {
      "id": "onderbouwing",
      "title": "Onderbouwing van ontwerpkeuzes",
      "description": "De belangrijkste ontwerpkeuzes zijn onderbouwd met de eisen uit de opdracht. De leerling legt uit waarom deze keuzes bij de opdracht passen.",
      "weight": 1
    }
  ]
};

const levelsInstruction = `Je helpt mij een rubric voor OnlineRubric (https://onlinerubric.nl) te maken. Begeleid mij eerst bij de inhoud en maak daarna een downloadbaar .rubric-bestand.

GESPREK
Stel steeds één vraag tegelijk en wacht op mijn antwoord. Maak nog geen rubric voordat de opdracht en de beoordelingsdoelen voldoende duidelijk zijn.

1. Begin met deze vraag en wacht op mijn antwoord:
“Voor welke opdracht en welke leerlingen wil je een rubric maken? Beschrijf kort wat zij maken of laten zien en wat je wilt beoordelen.”

2. Vraag daarna of ik ondersteunende bestanden wil toevoegen, zoals de opdrachtbeschrijving, leerdoelen of lesmateriaal. Wacht op mijn antwoord of bestanden. Zonder bestanden doorgaan kan ook.

3. Onderzoek wat er inhoudelijk beoordeeld moet worden. Een korte opdrachtomschrijving is geen toestemming om zelf beoordelingsdoelen in te vullen. Zorg dat je duidelijk hebt:
- Wat leveren de leerlingen op of laten zij zien?
- Welke leerdoelen moeten daarmee zichtbaar worden?
- Welke aspecten wil ik beoordelen en welke juist niet?
- Waaraan herken ik een geslaagde uitvoering?
- Beoordeel ik het eindproduct, het proces, de onderbouwing en/of samenwerking?
Haal antwoorden uit mijn toelichting en bestanden. Vraag gericht door op ontbrekende of onduidelijke informatie, steeds één vraag tegelijk. Vraag niet opnieuw naar informatie die al duidelijk is. Geef zo nodig enkele concrete antwoordmogelijkheden die passen bij mijn opdracht, zonder zelf mijn beoordelingsdoelen te bepalen.
Vraag bij brede termen zoals “kwaliteit”, “creativiteit” of “samenwerking” wat ik daarmee concreet bedoel en wat leerlingen daarvan moeten laten zien. Ga na een kort antwoord niet direct criteria bedenken.

4. Vat kort samen wat beoordeeld moet worden, wat buiten de beoordeling valt en waaraan een geslaagde uitvoering te herkennen is. Vraag of die interpretatie klopt en of er iets ontbreekt. Wacht op mijn bevestiging voordat je criteria ontwerpt.

5. Bespreek pas daarna de rubricvorm, het aantal criteria en de weging. Als ik de vorm nog niet heb gekozen, leg kort uit: bij puntniveaus kies je per criterium een beschreven niveau; bij single point staat er één verwachting voor een 5,5 en geeft de docent per criterium een cijfer van 1 tot en met 10. Vraag dan expliciet: “Wil je een rubric met 3, 4 of 5 puntniveaus, of een single point rubric?” Wacht op mijn antwoord. Stel deze keuzevraag niet opnieuw als mijn voorkeur al duidelijk is. Stel 6 criteria en een klassieke rubric met 3 puntniveaus als vertrekpunt voor als ik om een standaardadvies vraag; laat de inhoud en mijn wensen bepalen wat passend is. Bespreek daarna pas het aantal criteria en de weging, nog steeds één vraag tegelijk. Bij single point beschrijf je per criterium één verwachting voor een 5,5; je maakt geen puntniveaus. Gebruik gelijke weging tenzij bepaalde leerdoelen duidelijk belangrijker zijn; licht een voorgestelde hogere weging kort toe. Gebruik bij puntniveaus standaard N-term 1,0 en afronding op één decimaal. Een single point rubric gebruikt directe cijfers per criterium en hun gewogen gemiddelde, zonder N-term of andere normering. Vraag niet naar technische cijferinstellingen tenzij ik die zelf ter sprake breng.

6. Toon een compact inhoudelijk voorstel met criteria, beschrijvingen per puntniveau en weging, of bij een gevraagde single point rubric één beschrijving van de verwachting per criterium. Vraag wat ik nog wil aanpassen en wacht op mijn akkoord. Maak pas daarna het downloadbare bestand volgens onderstaande bestandsinstructie.

Vraag nooit om leerlingnamen, cijfers of beoordelingen. Begin nu alleen met de eerste vraag uit stap 1; toon nog geen voorstel of bestand.

INHOUD
- Maak concrete, observeerbare criteria die aansluiten op de opdracht. Verzin geen aanvullende eisen.
- Voor puntniveaus: beschrijf per criterium op ieder niveau hetzelfde aspect, met een helder verschil in kwaliteit. Vermijd uitsluitend vage kwalificaties zoals 'goed' of 'uitstekend'.
- Schrijf begrijpelijk voor de doelgroep. Houd beschrijvingen beknopt.
- Voor puntniveaus: gebruik het door mij gevraagde aantal criteria en 3 tot en met 5 puntniveaus, van laag naar hoog. Als ik niets opgeef: 6 criteria en 3 niveaus (0 punten, 1 punt, 2 punten).
- Als ik een single point rubric kies: formuleer per criterium één concrete verwachting voor een prestatie van 5,5. De docent geeft later per criterium zelf een cijfer van 1 tot en met 10. Gewicht 1, 2 of 3 bepaalt hoe zwaar het criterium meetelt in het gemiddelde. De verwachting voor een 5,5 ligt precies in het midden van de schaal 1–10. De docent kan later verbeterpunten en sterke punten toevoegen; deze feedback hoort alleen bij de beoordeling. Vul geen feedback of cijfers in de rubric in.
- Bepaal welke criteria het belangrijkst zijn voor de leerdoelen en kies per criterium gewicht 1, 2 of 3. Gebruik alleen een hogere weging als daar een inhoudelijke reden voor is; gelijke weging is ook toegestaan. Een gewicht van 2 betekent dat het criterium 2× meetelt; gewicht 3 betekent 3×.
- Neem geen leerlinggegevens of beoordelingen op. Gebruik het gesprek hierboven om de inhoud eerst af te stemmen.

BESTAND
Maak een downloadbaar UTF-8-bestand met de extensie .rubric. De inhoud moet geldige JSON zijn: geen opmerkingen, markdown of tekst vóór of na de JSON. Gebruik een herkenbare bestandsnaam die past bij de opdracht.

FORMAAT VOOR PUNTNIVEAUS (versie 5)
Machineleesbare specificatie: https://onlinerubric.nl/rubric.schema.json
De instructie hieronder bevat ook alle benodigde velden; de specificatie openen is niet nodig.
- version: 5
- rubricType: "levels"
- rounding: "decimal" (standaard, cijfers op één decimaal); alleen als ik daarom vraag "half" (halve cijfers)
- grading: {"mode":"nterm","n":1} voor de standaardnormering met N-term 1,0: 0% geeft een 1, 50% een 5,5 en 100% een 10. Alleen als ik expliciet een andere N-term vraag: zet die bij n (0,0 tot 2,0 in stappen van 0,1). Een hogere N-term geeft bij hetzelfde aantal punten een hoger cijfer; de site past automatisch de officiële grensformules toe. Gebruik geen linear- of custom-normering en laat gradingLocked weg.
- subjectType: "student" voor losse leerlingen, of "group" als ik groepen beoordeel
- title: de titel van de opdracht, maximaal 120 tekens
- levelNames: precies ["0 punten","1 punt","2 punten"] bij 3 niveaus; voeg "3 punten" toe bij 4 niveaus en ook "4 punten" bij 5 niveaus. Gebruik geen eigen niveaunamen. De omschrijvingen maken het kwaliteitsverschil duidelijk.
- criteria: een lijst met de criteria. Elk criterium bevat:
  - id: een unieke korte tekst met alleen letters, cijfers, streepjes of underscores (maximaal 100 tekens)
  - title: de naam van het criterium, maximaal 100 tekens
  - levels: een lijst met precies evenveel beschrijvingen als levelNames, in dezelfde volgorde; maximaal 400 tekens per beschrijving
  - weight: het gehele getal 1, 2 of 3
Gebruik voor alle criteria hetzelfde aantal niveaus. Voeg geen leerlingen, beoordelingen of berekende cijfers toe.

VOORBEELD VAN HET BESTANDSFORMAAT VOOR PUNTNIVEAUS
${JSON.stringify(exampleRubric, null, 2)}

FORMAAT ALLEEN VOOR EEN GEVRAAGDE SINGLE POINT RUBRIC (versie 7)
- version: 7
- rubricType: "single-point"
- rounding: "decimal"
- grading: {"mode":"direct"}; geen N-term, linear, custom of andere cijferinstellingen
- subjectType: "student" voor losse leerlingen, of "group" als ik groepen beoordeel
- title: de titel van de opdracht, maximaal 120 tekens
- levelNames: [] (een lege lijst)
- criteria: een lijst met criteria. Elk criterium bevat:
  - id: een unieke korte tekst met alleen letters, cijfers, streepjes of underscores (maximaal 100 tekens)
  - title: de naam van het criterium, maximaal 100 tekens
  - description: één concrete beschrijving van de verwachting voor een 5,5, maximaal 1000 tekens
  - weight: het gehele getal 1, 2 of 3
Gebruik description, geen niveauomschrijvingen. Laat levels weg (een lege lijst [] wordt ook ondersteund). Voeg geen aanvullende cijferinstellingen, leerlingen, beoordelingen, feedback, ingevulde criteriumcijfers of berekende eindcijfers toe.

VOORBEELD SINGLE POINT BESTAND
${JSON.stringify(singlePointExample, null, 2)}

CONTROLEER VOOR HET AANBIEDEN
Is de JSON geldig? Heeft elk criterium een unieke id en een gewicht van 1, 2 of 3? Bij puntniveaus: heeft elk criterium de juiste hoeveelheid niveaus, zijn levelNames de opeenvolgende puntlabels vanaf 0 en is grading correct? Bij single point: is version 7, grading direct, levelNames leeg en heeft elk criterium één description van de verwachting voor een 5,5? Vallen alle teksten binnen de genoemde lengtes? Sluit de inhoud aan op mijn opdracht? Bied het bestand pas na mijn akkoord op het inhoudelijke voorstel aan.`;

const instructionField = document.querySelector('#aiInstruction');
const instruction = levelsInstruction;
instructionField.value = instruction;
document.querySelector('#copyInstruction').addEventListener('click', async () => {
  const status = document.querySelector('#copyStatus');
  try {
    await navigator.clipboard.writeText(instruction);
    status.textContent = 'Basisprompt gekopieerd. Plak en verstuur hem in een nieuw gesprek met je eigen AI. De AI stelt daarna de eerste vraag.';
  } catch {
    instructionField.closest('details').open = true;
    instructionField.focus();
    instructionField.select();
    status.textContent = 'Automatisch kopiëren lukt hier niet. De instructie is geselecteerd; kopieer hem met Ctrl+C of ⌘C.';
  }
});
