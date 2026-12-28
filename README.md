# SWAT vs Thieves

Skjutspel i webbläsaren. SWAT mot Thieves på två kartor, Ökenstaden och Lastgården, online med polare eller mot bottar.

## Render
- Typ: Web Service (inte Static Site)
- Language: Node
- Build Command: `npm install`
- Start Command: `npm start`
- Region: Frankfurt (närmast Sverige, ger lägst fördröjning; väljs när tjänsten skapas)

## Utveckla
- `npm test` kör matcher mot bottar och testar onlinespelet
- `npm run bundle` bygger om `public/app.js` efter ändringar i `src/`

## Material
- 22 vapen, handgranat och rökgranat: egna modeller från ZonZsurvival
- Gubbar och rörelser: Mixamo (Adobe)
- Himmel: Poly Haven (CC0). Tegel: three.js (MIT)
