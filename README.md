# Música

Interfaz personal para Spotify, estilo iPod: solo tu colección (álbumes, artistas, canciones que te gustan y playlists), sin podcasts, vídeos ni recomendaciones.

- En el ordenador, la música suena en el navegador (Web Playback SDK).
- En el móvil, la app controla la app oficial de Spotify (Spotify Connect).

Configuración: pon el Client ID de tu app de Spotify en `config.js` y añade la dirección de la web como Redirect URI en el panel de Spotify.

## Clásica

En la carpeta `clasica/` hay otra app, especializada en música clásica: https://jesusvegacpm-svg.github.io/musica/clasica/

- Busca por compositor, obra, número de catálogo, tonalidad, apodo e intérprete, en español o en el idioma original («Mahler 5 Abbado», «claro de luna», «K. 626»).
- Cada obra reúne sus grabaciones en Spotify, y al elegir una suenan solo sus movimientos.
- Comparte el inicio de sesión, los colores y la configuración con la app Música.
- `obras.json` sale de [Open Opus](https://openopus.org) (dominio público) con `herramientas/generar-datos.py`. Los apodos y títulos en español están en `nombres.js`.
