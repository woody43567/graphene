---
category: gotcha
subject: tests-need-node-22
---

The default node on this machine is v20.19.4, which has no node:sqlite, so tests/migrate.test.ts and tests/e2e.test.ts fail to load under it ("No such built-in module: node:sqlite"). Run the suite under Node 22: `export NVM_DIR=$HOME/.nvm; . $NVM_DIR/nvm.sh; nvm use 22; npm test`. tests/e2e.test.ts runs the compiled dist/, so run `npm run build` before testing. After the fork's read/search pagination (read returns observations[].snippet unless full:true; search returns total/offset/has_more, not omitted), the e2e tests were only updated on 2026-12-14.
