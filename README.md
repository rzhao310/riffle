# Riffle

Which card should I use for this? See [PLAN.md](PLAN.md) for the design and phases.

```sh
npm install
npm run dev          # start the app
npm test             # run the tests
npm run typecheck
npm run lint
npm run check:terms  # validate cards.json and warn about old terms
npm run build
```

Card terms live only in `cards.json`. Each needs an official issuer URL and the date it was checked.
