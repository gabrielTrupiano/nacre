# Nacre

App web perso pour regarder des vidéos YouTube sur iPad, sans Shorts. React, TypeScript et Vite, sans serveur.

Site : https://gabrieltrupiano.github.io/nacre/

La lecture passe par le lecteur intégré officiel de YouTube. Nacre n'ajoute ni pub ni traqueur, mais ne peut pas bloquer les pubs que YouTube place dans son lecteur. Projet indépendant, sans lien avec YouTube.

```sh
npm install
npm run dev     # développement
npm run lint && npm test && npm run build && npm run e2e
```

Chaque utilisateur saisit sa propre clé YouTube Data API v3 dans les réglages : elle reste dans son navigateur. Le logo et les décors se redessinent avec `python3 tools/render_chrome.py public` (numpy et Pillow).

Chaque envoi sur `main` relance ces vérifications, puis publie le site sur GitHub Pages.
