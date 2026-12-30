# Beejay Simulator

Ein 3D-Browserspiel über Beejay, einen müden Vater auf einem Bauernhof, der nachts nur eine Runde zocken will. Seine Familie hat andere Pläne.

**Jetzt spielen:** https://ipivas-studios.github.io/Beejay-Simulator/

## Auf Beejays PC

- **Raketenbolzen:** Autofußball gegen Roggo
- **Fofel 27:** Fußball gegen Dr Queue, mit der Ziege im Tor
- **Focototo:** Fabrik bauen mit Roggo und Dr Queue, mit Aufträgen vom ersten Bohrer bis zum Triebwerk
- **Ackermeister:** Wettmähen gegen Roggo auf demselben Feld
- **Staustadt:** Ampeln schalten und Kreisel bauen, gegen Dr Queues Nachbarstadt
- **Lokführer Simulator 2026:** Fahrgäste einsammeln, genau halten, Kühe weghupen
- **Fußballmanager 1998:** Saison 2498, 14 Spieltage in fünf Minuten
- **Kotzbahn Tycoon:** Freizeitpark von schräg oben: Achterbahn Stück für Stück bauen, Fahrgeschäfte, Buden und Putzkräfte, gegen Dr Queues Park
- **World of Workcraft:** Online-Rollenspiel mit Mana, Zauberzeiten, Beute, Aufträgen, Reittier und Drache, um die Wette mit Roggo
- **Stallmist Valley:** Pixel-Bauernhof mit Säen, Gießen, Angeln und Geschenken im Dorf, gegen Roggos Hof
- **Müdinity: Original Schlaf:** Rundenkampf mit Aktionspunkten, Öl, Feuer, Wasser und Blitz, gegen Dr Queues Truppe
- **Counter-Schlaf: Office:** Ego-Shooter in Runden: im Büro campen, billige MG mit 200 Schuss, gegen Roggos Einheit
- **Grand Theft Acker Online:** offene Stadt mit Autoklau, Bankraub, Rennen und Polizei, mit Hugo Bergtroll (Beejay), Muito Katungi (Roggo), Relty Hploda (Dr Queue) und Klengberts Zufallscharakter

Alle rund 20 Sekunden wird Beejay vom PC gerissen: durchs Haus rennen, E drücken, ein schnelles Minispiel schaffen, zurück an den PC. Währenddessen spielen die anderen weiter.

## Selbst starten

Die Dateien brauchen einen kleinen Webserver, ein Doppelklick auf `index.html` reicht nicht:

    python3 -m http.server 8000

Danach http://localhost:8000 öffnen. Es gibt keinen Bauschritt. three.js und die Schriften kommen aus dem Internet. Am besten am PC mit Tastatur und Maus spielen, am Handy gibt es Touch-Tasten.

## Aufbau

- `index.html`: Seite, Menüs und Anzeigen
- `js/main.js`: Ablauf und Steuerung
- `js/desktop.js`: Beejays PC-Oberfläche
- `js/haus.js`: das Haus und die Notfälle, `js/duty.js`: die Minispiele
- `js/room.js`: Hof, Zockzimmer und Figuren
- `js/match.js`, `js/phys.js`, `js/ai.js`: Raketenbolzen
- `js/fofel.js`, `js/kick.js`: Fofel 27
- `js/fliess.js`, `js/factory.js`: Focototo
- `js/acker.js`, `js/stadt.js`, `js/lok.js`, `js/fm.js`, `js/bahn.js`, `js/wow.js`, `js/tau.js`, `js/din.js`, `js/cs.js`, `js/gta.js`: die kleineren Spiele, `js/spielkit.js`: gemeinsame Bausteine dafür
- `js/gta-welt.js` (Stadt, Licht, Himmel, Bildeffekte), `js/gta-auto.js` (Autos), `js/gta-figur.js` (Figuren) und der Ordner `gta/` (Texturen und Modelle aus Dino VI) gehören zu Grand Theft Acker Online. Grafikstufen Niedrig, Mittel, Hoch, Ultra über den Knopf im Startmenü.
- `js/texte.js`: alle gesprochenen Sätze, `js/stimmen/` und `js/stimmen/`: die Aufnahmen dazu
- `js/sfx.js`: Geräusche, Musik und Stimmen

Die Stimmen sind KI-Stimmen, erzeugt mit Supertonic 3 (Supertone Inc., OpenRAIL-M).

`js/tau-bild.js` malt die komplette Pixelkunst für Stallmist Valley beim Start selbst, `js/tau.js` ist der gemeinsame Hof mit Roggo.

`js/schoen.js` ist der gemeinsame Grafikbaukasten (Schatten, Licht, Filmlook), `js/cs-welt.js` das verschneite Büro für Counter-Schlaf.

`js/wow.js` ist der Raid (Bosse, Trupp, Beute), `js/wow-welt.js` die Lavahalle mit Drache, Golem und Rüstungen.

## Blood

Der Hofboden in Stallmist Valley wird in der Programmiersprache Blood gerechnet (`quellen/hof.blood`, gebaut als `js/hof.wasm`). Ohne WASM malt JavaScript dasselbe Bild. Bauen in `quellen/` mit Blood 0.0.26:

`blood build hof.root --target wasm32-unknown-unknown --emit cdylib -o ../js/hof.wasm`
