<img src="docs/logo.svg" width="110" alt="Ameise mit Bienenhintern in einer gestrichelten Wabe">

# YANTS

Yet Another Nifty Tiny Screenshotter. Rechtsklick, Bereich anklicken, fertig.

Firefox kann das seit Jahren, Chrome nicht. Die Erweiterungen, die es dafür gibt, machen erst mal ein eigenes Fenster auf, und da darf man dann nochmal auf Speichern drücken. Übelste Action für ein Bildschirmfoto. Also gibt es jetzt noch eine.

![YANTS bei der Arbeit](docs/auswahl.png)

## Was es kann

- markiert den Bereich unter der Maus, meistens ist es der richtige
- wenn nicht: selbst aufziehen, verschieben, an den Ecken ziehen
- sichtbarer Bereich oder ganze Seite
- kopieren oder als PNG speichern

Starten per Rechtsklick, über das Symbol oder mit `Strg+Umschalt+S`. `Esc` bricht ab, `Strg+C` kopiert, `Enter` speichert. Mit den Pfeiltasten geht es pixelgenau.

## Installieren

```sh
git clone https://github.com/OhNoNotAnotherNerd/yants-extension
```

Dann `chrome://extensions` öffnen, Entwicklermodus an, „Entpackte Erweiterung laden“ und den Ordner `extension` auswählen.

## Was es nicht kann

- Chrome-eigene Seiten und den Web Store, die sperrt Google.
- Kopieren auf Seiten ohne HTTPS. Speichern geht.
- Boxen mit eigenem Scrollbalken komplett aufnehmen. Drauf ist, was man sieht.
- Zaubern: Für die ganze Seite wird gescrollt und zusammengeklebt, und Chrome erlaubt nur zwei Aufnahmen pro Sekunde. Lange Seiten dauern.

## Daten

Keine. Die Bilder landen in deinen Downloads oder in der Zwischenablage, sonst nirgends. Auf eine Seite greift YANTS erst zu, wenn du es dort startest.

## Warum ist da eine Ameise in der Wabe?

Die gestrichelte Linie um eine Auswahl heißt „marching ants“. Das Projekt gehört aber zu [nerdhive](https://nerdhive.org), und da wohnen Bienen. Sie hofft, dass es keiner merkt.
