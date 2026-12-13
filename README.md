# Crowd Runner

Hypercasual 3D hra — ovládej dav, sbírej brány a bojuj s nepřáteli.

## Hrát online

**https://danielvodnansky.github.io/Crowd-runner/**

Otevři odkaz v mobilním prohlížeči (nebo desktopu). Ovládání: přetažením doleva/doprava.

## Repo

Statický build je ve složce `public/` a nasazuje se přes GitHub Actions → GitHub Pages.
Až přibude zdrojový kód (Vite + TypeScript + Three.js), stejný workflow automaticky spustí `npm ci && npm run build` a nasadí `dist` (Vite `base: './'`).
