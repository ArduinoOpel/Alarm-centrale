# Configuratie
Gebruik het tabblad Configuratie van de Home Assistant-add-on. Herstart na opslaan; schakel een actief alarm eerst uit voordat je de instellingen wijzigt.

- `actief`: pas inschakelen na configureren en testen.
- `gebruikers`: lijst met naam en unieke PIN (6–12 cijfers, als tekst). PINs staan in lokale Supervisor-opties; geen PIN in openbare bestanden of screenshots. De server gebruikt scrypt voor vergelijking en blokkeert bediening 60 seconden na vijf mislukte pogingen. Gebruik een unieke PIN, geen code van je andere beveiligingssystemen.
- `verdiepingen`: naam en unieke ID. 
- `kamers`: naam, verdieping-ID en rechthoek positie_x/positie_y/breedte/hoogte in procenten (0–100). Positievelden zijn optioneel en standaard 0.
- `sensoren`: naam, entity (bestaande HA-entiteit met on/off-status), verdieping, positie_x/positie_y, type contact/beweging/sabotage/overig, alarmstatus on/off, thuis/nacht/afwezig, vertraagd. Sabotage is direct actief zodra de regeling actief is. Een onbereikbare bewaakte sensor leidt tot alarm; bij een verbindingstoring is het systeem tijdelijk blind.
- `sirenes`: dedicated siren.* of switch.* entiteiten; automatische uitschakeling na sireneduur. 
- `flitslichten`: dedicated light.* of switch.* entiteiten; actief tot geldige uitschakeling.
- `notificaties`: HA-diensten zoals notify.mobile_app_telefoon. 
- `vertrekvertraging`, `binnenkomstvertraging`, `sireneduur`: seconden.

Voorbeeld van één sensor (vervang de entiteit en positie door je eigen gegevens):
```yaml
sensoren:
  - naam: Deur
    entity: binary_sensor.voorbeeld_deur
    verdieping: bg
    positie_x: 40
    positie_y: 80
    type: contact
    alarmstatus: "on"
    thuis: true
    nacht: true
    afwezig: true
    vertraagd: true
```

Standaard zijn alle sensor- en uitgangslijsten leeg. Er is geen directe hardwaredriver: verbind fysieke sensoren eerst met Home Assistant (bijvoorbeeld via ESPHome of een passende integratie). De add-on ontvangt statuswijzigingen via HA WebSocket en gebruikt HA-services voor de uitgangen.

## Testen
Test iedere sensor, alle geselecteerde modi, wachttijden, sabotage, offline-detectie, uitgangen en notificaties. Controleer herstel na herstart en uitval. Bij HA-verbindingsverlies kunnen geen gebeurtenissen of uitgangscommando's worden gegarandeerd. Tijdens uitschakeling van HA/add-on of stroomuitval werkt de regeling niet. Gebruik waar nodig een onafhankelijk werkend alarmsysteem met noodstroom. Alleen dedicated alarmuitgangen koppelen; de app stuurt deze zelf aan.

Historie en alarmstatus worden opgeslagen in de lokale add-ondata. Back-ups bevatten mogelijk gevoelige configuratie, historie en PINs. Beperk toegang tot beheerders. 

## Woningweergave
De 3D-weergave maakt meubels, ramen en deursparingen illustratief op basis van de kamernamen en rechthoeken. Het zijn geen bouwkundige details of werkelijk gemeten sensorlocaties; de positie van elke sensor komt uitsluitend uit de lokale configuratie. De modellen worden alleen bij gewijzigde indeling opnieuw opgebouwd.

## Gestapelde woonlagen
Plaats de verdiepingen in volgorde van beneden naar boven. Optionele model_schaal (relatief tot de grootste verdieping), model_x en model_y (positie in modelcoördinaten) bepalen hun onderlinge uitlijning. Een gelijke open_ruimte bij aangrenzende kamers verwijdert de gedeelde wand. Laat kamers die je niet wilt weergeven weg uit de configuratie. De namen van de kamers blijven in de configuratie, maar niet op het woningmodel. Optioneel: buitentemperatuur_entiteit en weer_entiteit; zonder weer-entiteit wordt een beschikbare weather-entiteit gekozen. De voorspelling wordt los van de alarmregeling opgehaald.

## Hoofdscherm en feitelijke sensorlocaties
De grote 3D-woning in het hoofdscherm is een vaste generieke sfeerillustratie (geen bouwkundige weergave van jouw woning). De live status van alle sensoren wordt per verdieping en in de informatiepanelen weergegeven. Klik op een verdieping voor het werkelijke bovenaanzicht op basis van de lokale configuratie en de configureerbare sensorposities. Ook sensoren in achterliggende kamers zijn daar zichtbaar.

## Verlichting in de woningillustratie
In het add-onconfiguratietabblad staan aparte velden per ruimte, bijvoorbeeld `verlichting_woonkamer`, `verlichting_entree` (gang) en `verlichting_keuken`. Vul de volledige bestaande HA-entiteits-ID in (light, switch, group, input_boolean of binary_sensor met on/off-status). Meerdere entiteiten kunnen met komma’s worden gescheiden, bijvoorbeeld `light.woonkamer, switch.sfeerlamp` (voorbeeldnamen). Buitenverlichting is afzonderlijk in te stellen via `verlichting_buiten_voordeur` en `verlichting_buiten_garage`. Sla op en herstart de add-on. Velden met de standaardwaarde `bestaand` (of leeg) gebruiken eventuele oude koppelingen uit `verlichting`; een nieuw ingevuld veld vervangt de oude koppeling voor die ruimte. Vul `geen` in om een oude koppeling expliciet uit te schakelen. Een lichtzone licht op zodra ten minste één gekoppelde entiteit aan staat; lege zones blijven onverlicht, onbekende status wordt niet als aan getoond. Zodra minstens één bekende lichtzone aanstaat, dimt de afbeelding van de omgeving en is rond de afgebeelde lampen in actieve ruimtes een duidelijke warme gloed te zien. De keuken toont een lichtstrip onder de bovenkasten met lichtval op het aanrecht. Dezelfde entiteit mag in meerdere velden worden ingevuld, bijvoorbeeld in woonkamer en keuken. De oorspronkelijke dag- of nachtweergave keert terug wanneer geen lichtzone aanstaat of actuele gegevens ontbreken. Dit verandert de echte schermhelderheid niet. De weergave is een illustratieve visualisatie, geen feitelijke lichtmeting. De add-on bedient deze verlichting niet. `sun.sun` kiest de dag- of nachtafbeelding; bij ontbrekende zonstatus blijft de laatst bekende afbeelding zichtbaar. Achterliggende ruimtes blijven beschikbaar in de werkelijke plattegronden.

## Naambord voordeur
Vul `naambord` in het tabblad Configuratie in, bijvoorbeeld "Familie Voorbeeld".
De tekst wordt lokaal op het naambord in de woningillustratie weergegeven (maximaal 48 tekens; korte tekst blijft het meest leesbaar). Leeg laten houdt het bord blanco. De afbeelding zelf bevat geen naam, dus je hoeft geen persoonlijke naam op GitHub te publiceren.

## Kenteken en dag/nacht
Vul `kenteken` in bij de add-onconfiguratie, maximaal 12 tekens. De openbare afbeeldingen hebben een blanco gele plaat; je eigen tekst blijft lokaal. Een lege waarde laat de plaat blanco.
De dag/nachtwisseling gebruikt de Home Assistant-entiteit `sun.sun`. De sky-weergave volgt de geselecteerde weer-entiteit: helder, halfbewolkt of bewolkt (incl. regen en overige condities). De zon of maan wordt uitsluitend in het kleine dakraam getoond. Bij ontbrekende weerdata is het uitzicht neutraal bewolkt. Dit is een illustratieve weergave; geen exacte astronomische positie, maanfase of live camera-opname.

## Meldingen en storingen
Klik op de waarschuwingsbalk bovenaan het dashboard. Het venster toont per melding het betrokken onderdeel, de configuratieregel, entiteit (indien van toepassing), de oorzaak en een mogelijke oplossing. Pincodes worden niet getoond. Een ongeldige configuratie blokkeert nog steeds het inschakelen van het alarm.

## Verdieping kiezen bij een sensor
Gebruik het veld `verdieping_keuze` in een sensor: Begane grond (bg), Eerste verdieping (v1) of Zolder (v2). Indien nodig toon ongebruikte optionele configuratievelden. De keuze gaat voor op de bestaande `verdieping`-ID. Voor afwijkende verdieping-ID’s blijft het oude veld beschikbaar; laat de keuze dan leeg. De drie keuzewaarden zijn vast en vereisen een overeenkomstige verdieping in de configuratie. Sla op en herstart de add-on.
