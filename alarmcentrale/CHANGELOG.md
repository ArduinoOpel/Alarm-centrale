## 1.4.6
- Aanklikbare waarschuwingsbalk met gedetailleerd storingsvenster: sensornaam, entiteit, regelnummer, oorzaak en oplossing.
- Verdiepingen selecteren bij sensoren: Begane grond, Eerste verdieping en Zolder. Bestaande en aangepaste verdieping-ID’s blijven ondersteund.
- Alarmbeveiliging en blokkering bij ongeldige configuratie blijven behouden.

## 1.4.5
- Duidelijkere warme lampgloed en sterkere plaatselijke lichtval voor alle lichtzones.
- Keukenverlichting als echte lichtstrip onder de bovenkasten, met lichtval op het aanrecht.
- Dezelfde HA-entiteit kan meerdere ruimtes tegelijk verlichten.
- Geen wijziging aan bestaande configuratie of woningillustraties.

## 1.4.4
- Dag- en nachtillustraties met uitgeschakelde basisverlichting, inclusief keuken en buitenlampen.
- Aparte instelbare lichtzones voor voordeur en garage/carport.
- Bestaande lichtkoppelingen, alarmconfiguratie en regeling blijven behouden.

## 1.4.3
- Omgevingslicht van de woningillustratie dimt zodra een gekoppelde lichtzone aanstaat; actieve lampen krijgen een zachte warme gloed en plaatselijke lichtval, zonder de hele kamer fel op te lichten.
- Werkt zowel bij dag als nacht en keert automatisch terug als alle lampen uit zijn.
- Geen wijziging aan werkelijke schermhelderheid, verlichting, alarmregeling of configuratie.

## 1.4.2
- Eén rechtstreeks invulveld per ruimte voor één of meerdere lichtentiteiten in de add-onconfiguratie.
- Bestaande lichtkoppelingen blijven bruikbaar; nieuwe velden hebben voorrang.
- Alarmregeling en woningillustraties ongewijzigd.

## 1.4.1
- Scherpere dag- en nachtillustraties met natuurlijke belichting, aparte smalle gang en gecorrigeerd perspectief van de voordeur.
- Posities van lichtzones, naambord en kenteken afgestemd op de nieuwe illustraties.
- Bestaande alarmregeling en lokale configuratie ongewijzigd.

## 1.4.0
- Vernieuwde fotorealistische woning met garage, open carport en voorentree.
- Dag/nacht via sun.sun; weersconditie in de dakramen met maximaal één zon of maan.
- Configureerbare lichtzones, alleen uitlezen van HA-entiteiten.
- Lokaal instelbaar naambord en kenteken; openbare afbeeldingen bevatten geen persoonsgegevens.
- Bestaande alarmregeling en configuratie blijven behouden.

## 1.3.0
- Fotorealistische woningillustratie vanuit de rechterkant met aangebouwde garage en carport; geen fictieve sensorposities in de afbeelding.
- Live status per verdieping en aparte bovenaanzichten van de lokaal ingestelde kamers, inclusief echte sensorlocaties.
- Statuspaneel met deurcontacten en bewegingsmelders; bestaande alarmregeling en configuratie blijven behouden.

## 1.2.0
- Bovenbalk in stijl van Energiecentrale, met lokale actuele temperatuur, weersverwachting en klok.
- Gestapelde woonlagen met instelbare schaal en uitlijning, zonder kamernamen in het model.
- Aangrenzende kamers met dezelfde open_ruimte krijgen geen scheidingswand.

## 1.1.0
- Nieuwe 3D-woningweergave op basis van de lokale configuratie: vloertexturen, cutaway-wanden, illustratieve meubels, gerenderde technische achtergrond en klok.
- Statische Canvas-modellen; sensoren en bediening blijven live zonder het model telkens opnieuw te tekenen.
- Compacte landschapsweergave met navigatie onderaan.

## 1.0.2
- Positievelden optioneel in de Supervisor-configuratie, met 0 als standaardwaarde indien niet ingevuld.

## 1.0.1
- YAML-compatibele positievelden voor kamers en sensoren: positie_x en positie_y.

## 1.0.0
- Eerste testversie: configureerbare verdiepingen en zones, drie alarmstanden, eigen regeling, PIN-bediening en gebeurtenishistorie.
- Regeling standaard uitgeschakeld; sensoren en uitgangen lokaal instellen.
