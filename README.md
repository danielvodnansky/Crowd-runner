# Crowd Runner

Hypercasual 3D hra — ovládej dav, sbírej brány a bojuj s nepřáteli (Vite + TypeScript + Three.js).

## Hrát online

**https://danielvodnansky.github.io/Crowd-runner/**

Otevři v mobilním prohlížeči. Ovládání: přetažením doleva/doprava.

## Spuštění lokálně

```bash
npm ci
npm run dev
```

Balance check: `npm run balance`

## Build

```bash
npm run build
npm run preview
```

Vite používá `base: './'` kvůli GitHub Pages podcestě `/Crowd-runner/`. Nasazení: GitHub Actions → Pages (`dist`).

Android APK: `npm run android:apk` (vyžaduje Android SDK / Java).
