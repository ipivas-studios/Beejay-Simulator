# Beejay Simulator

Ein 3D-Browserspiel über Beejay, der auf einem Kommunen-Bauernhof abends nur kurz zocken will. Der Hof hat andere Pläne.

**Jetzt spielen:** https://ipivas-studios.github.io/Beejay-Simulator/

## Drei Spiele auf Beejays PC

- **Raketenbolzen:** Autofußball gegen Roggo
- **Fofel 27:** Fußball gegen Dr Queue, mit der Ziege im Tor
- **Fließband:** Fabrik bauen mit Roggo und Dr Queue

Mitten im Spiel ruft Isolde zum Kinderdienst: 34 schnelle Mini-Spiele, während die anderen einfach weiterspielen.

## Selbst starten

Die Dateien brauchen einen kleinen Webserver, ein Doppelklick auf `index.html` reicht nicht:

    python3 -m http.server 8000

Danach http://localhost:8000 öffnen. Es gibt keinen Bauschritt. three.js und die Schriften kommen aus dem Internet. Am besten am PC mit Tastatur und Maus spielen, am Handy gibt es Touch-Tasten.

## Aufbau

- `index.html`: Seite, Menüs und Anzeigen
- `js/main.js`: Spielablauf, Eingabe und Sprüche
- `js/room.js`: Hof, Zockzimmer und Filmszenen
- `js/match.js`, `js/phys.js`, `js/ai.js`: Raketenbolzen
- `js/fofel.js`, `js/kick.js`: Fofel 27
- `js/fliess.js`, `js/factory.js`: Fließband
- `js/duty.js`: Kinderdienst
- `js/sfx.js`: Geräusche, Stimmen und Musik, alles live erzeugt
