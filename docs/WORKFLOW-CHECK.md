# Workflowcontrole — 12 december 2026

69 automatische controles slagen met `node --test tests/*.test.cjs`.

Gecontroleerd: oude en nieuwe bestanden openen, alleen het ontwerp of een volledige klas importeren, conversie en normering behouden, 3–5 puntniveaus, weging en afronding, leerlingen en groepen importeren, beoordelingen en opmerkingen, resultaten, JSON/CSV/PDF/ZIP-uitvoer, deellinks, AI-instructie en themavoorkeuren. Ongeldige imports, afgebroken opslag en schrijffouten zijn meegenomen. De exportcontroles inspecteren de werkelijk gegenereerde inhoud.

In de browser is met fictieve gegevens op een afzonderlijke localhost-origin gewerkt. Onder meer beoordelen, weging bevestigen/annuleren, namen wijzigen/annuleren, verwijderen en herstellen vanuit Resultaten, opgeslagen werk herladen, oude en nieuwe deellinks en de AI-themakoppeling zijn gecontroleerd. De leerlingweergave en responsive schermen zijn bekeken.

Vier gevonden fouten zijn verholpen en met regressietests afgedekt:

- Een geannuleerde naamwijziging kon na terugkeren toch worden opgeslagen.
- Ongedaan maken vanuit Resultaten ververste de zichtbare tabel niet.
- Een rubricpakket verloor de instelling voor groepen.
- Een andere leerlinglink in hetzelfde tabblad werd pas na verversen geladen.

De laatste controle van de browserdownload liep vast in de browserautomatisering. De bediening van het uiteindelijke download-/opslagvenster is daardoor niet volledig bevestigd. De gegenereerde bestanden en foutafhandeling zijn wel automatisch gecontroleerd. Dit is een lokale controle; er is niets gepubliceerd.
