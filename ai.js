const exampleRubric = {
  version: 5,
  rubricType: 'levels',
  rounding: 'decimal',
  grading: { mode: 'linear' },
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

const levelsInstruction = `Je helpt mij een rubric voor OnlineRubric (https://onlinerubric.nl) te maken. Gebruik mijn opdracht, doelgroep en eventuele bijlagen als inhoudelijke basis.

INHOUD
- Maak concrete, observeerbare criteria die aansluiten op de opdracht. Verzin geen aanvullende eisen.
- Beschrijf per criterium op ieder niveau hetzelfde aspect, met een helder verschil in kwaliteit. Vermijd uitsluitend vage kwalificaties zoals 'goed' of 'uitstekend'.
- Schrijf begrijpelijk voor de doelgroep. Houd beschrijvingen beknopt.
- Gebruik het door mij gevraagde aantal criteria en 3 tot en met 5 puntniveaus, van laag naar hoog. Als ik niets opgeef: 6 criteria en 3 niveaus (0 punten, 1 punt, 2 punten).
- Bepaal welke criteria het belangrijkst zijn voor de leerdoelen en kies per criterium gewicht 1, 2 of 3. Gebruik alleen een hogere weging als daar een inhoudelijke reden voor is; gelijke weging is ook toegestaan. Een gewicht van 2 betekent dat het criterium 2× meetelt; gewicht 3 betekent 3×.
- Als de opdracht of doelgroep ontbreekt, vraag mij daar eerst naar. Neem geen leerlinggegevens of beoordelingen op.

BESTAND
Maak een downloadbaar UTF-8-bestand met de extensie .rubric. De inhoud moet geldige JSON zijn: geen opmerkingen, markdown of tekst vóór of na de JSON. Gebruik een herkenbare bestandsnaam die past bij de opdracht.

FORMAAT (versie 5)
Machineleesbare specificatie: https://onlinerubric.nl/rubric.schema.json
De instructie hieronder bevat ook alle benodigde velden; de specificatie openen is niet nodig.
- version: 5
- rubricType: "levels"
- rounding: "decimal" (standaard, cijfers op één decimaal); alleen als ik daarom vraag "half" (halve cijfers)
- grading: {"mode":"linear"} voor de standaardnormering: 0% van de punten levert een 1 op, 100% een 10. Alleen als ik een percentage voor een 6 opgeef: {"mode":"custom","sixAt":50}, waarbij sixAt het gevraagde percentage is, groter dan 0 en kleiner dan 100. Het voorbeeld 50 betekent: een 6 bij 50% van de maximale punten. Laat gradingLocked weg.
- subjectType: "student" voor losse leerlingen, of "group" als ik groepen beoordeel
- title: de titel van de opdracht, maximaal 120 tekens
- levelNames: precies ["0 punten","1 punt","2 punten"] bij 3 niveaus; voeg "3 punten" toe bij 4 niveaus en ook "4 punten" bij 5 niveaus. Gebruik geen eigen niveaunamen. De omschrijvingen maken het kwaliteitsverschil duidelijk.
- criteria: een lijst met de criteria. Elk criterium bevat:
  - id: een unieke korte tekst met alleen letters, cijfers, streepjes of underscores (maximaal 100 tekens)
  - title: de naam van het criterium, maximaal 100 tekens
  - levels: een lijst met precies evenveel beschrijvingen als levelNames, in dezelfde volgorde; maximaal 400 tekens per beschrijving
  - weight: het gehele getal 1, 2 of 3
Gebruik voor alle criteria hetzelfde aantal niveaus. Voeg geen leerlingen, beoordelingen of berekende cijfers toe.

VOORBEELD VAN HET BESTANDSFORMAAT
${JSON.stringify(exampleRubric, null, 2)}

CONTROLEER VOOR HET AANBIEDEN
Is de JSON geldig? Heeft elk criterium een unieke id, de juiste hoeveelheid niveaus en een gewicht van 1, 2 of 3? Zijn levelNames de opeenvolgende puntlabels vanaf 0 en is grading correct? Vallen alle teksten binnen de genoemde lengtes? Sluit de inhoud aan op mijn opdracht? Bied daarna het bestand aan.`;

const instructionField = document.querySelector('#aiInstruction');
const instruction = levelsInstruction;
instructionField.value = instruction;
document.querySelector('#copyInstruction').addEventListener('click', async () => {
  const status = document.querySelector('#copyStatus');
  try {
    await navigator.clipboard.writeText(instruction);
    status.textContent = 'Onderdeel B is gekopieerd. Plak dit onder je eigen vraag (A) in hetzelfde bericht aan je eigen AI. Verstuur A en B samen.';
  } catch {
    instructionField.closest('details').open = true;
    instructionField.focus();
    instructionField.select();
    status.textContent = 'Automatisch kopiëren lukt hier niet. De instructie is geselecteerd; kopieer hem met Ctrl+C of ⌘C.';
  }
});
