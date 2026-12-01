# Capitolul 1 · Anatomie și fiziologie

Aplicație Angular standalone pentru exersarea a 165 de grile, împărțite în trei seturi de câte 55. Întrebările și variantele sunt în `src/app/data/questions.data.ts`.

## Rulare locală

```bash
npm install
npm start
```

Deschide `http://localhost:4200/`. Pentru verificarea build-ului de producție și a testelor:

```bash
npm run build
npm test -- --watch=false
```

Aplicația punctează strict răspunsurile multi-select, păstrează progresul și istoricul în `localStorage` și permite reluarea sesiunilor, refacerea grilelor greșite și selecții personalizate. Resetarea progresului este disponibilă separat pentru fiecare set.
