# Release Report: v2.0.4 → HEAD

**Repo:** `esquire.explorer/develop2`  
**Top commit:** `92860ff`

---

## Release Notes

### doc/release_notes.txt


**v2.0.5-2612.1500**  v2.0.5 -- T10: the library 2.0.5 names no account  
&nbsp;: Refactoring: the account picker finds an account by its biz family  
&nbsp;: Refactoring: the account picker's styles moved here from the library  
&nbsp;: Config:      the library comes from its 2.0 line (esquire.ui.lib, branch develop2)  
&nbsp;: Config:      the kinds request returns the kinds dictionary: the declared biz families, then the kinds  
&nbsp;   Components:   frontend  

**v2.0.5-2612.1121**  v2.0.5 -- T7: the e2e start-up wait; e2e 14-error-handling  
&nbsp;: New:         the e2e run waits until the frontend answers with the app page before the first test  
&nbsp;: Fix:         e2e 14-error-handling closes the Load Error dialog the 404 opens over the Details dialog,  
&nbsp;                 and requires the error bar and the Error Report dialog  
&nbsp;: Doc:         e2e-test.scope.md: the start-up wait, 14  
&nbsp;   Components:   e2e  

---

## Code Changes

### frontend/src/changes.txt


**12/15/2026** mir0n  v2.0.5 -- T10: the library 2.0.5 names no account; the kinds dictionary  
**explorer\flatTree\acct\EsqSelectAcctDialog.ts**  
&nbsp;- an account kind is kind.inFamily(EsqShellConstants.FAMILY_ACCT), in place of kind.acct  
**explorer\flatTree\acct\EsqSelectAcctDialog.scss**  
&nbsp;- the esq-select-acct-dialog rules, moved here from the library's EsqSelectEntityDialog.scss  
**explorer\flatTree\app-shell.contants.ts**  
&nbsp;- FAMILY_ACCT, the account biz family's name  
**rest\api\esquire.service.ts**  
&nbsp;- regenerated from esqEsquireApi.yaml: esquireKinds() returns EsqObjectKinds  
**rest\model\esqObjectKinds.ts  (new)**  
&nbsp;- the object kinds dictionary: bizFamilies, kinds  
**rest\model\models.ts**  
&nbsp;- EsqObjectKinds exported  
**package.json**  
&nbsp;- @mir0n-pro/esquire.ui from branch develop2; lib:local on esquire.ui.lib2, lib:pkg on develop2  
**package-lock.json**  
&nbsp;- @mir0n-pro/esquire.ui 2.0.5 from branch develop2; version 2.0.5  

---

## Commits

```

-- 2026-12-15 | commit: 92860ff | mir0n.the.programmer | v2.0.5 finalization --
M	README.md
M	frontend/public/landing/architecture.html
M	frontend/src/index.html
 3 files changed, 12 insertions(+), 10 deletions(-)

-- 2026-12-15 | commit: ef4a9cd | mir0n.the.programmer | v2.0.5 -- T10: the library 2.0.5 names no account --
M	doc/release_notes.txt
M	frontend/README.md
M	frontend/package-lock.json
M	frontend/package.json
M	frontend/src/changes.txt
M	frontend/src/explorer/flatTree/acct/EsqSelectAcctDialog.scss
M	frontend/src/explorer/flatTree/acct/EsqSelectAcctDialog.ts
M	frontend/src/explorer/flatTree/app-shell.contants.ts
M	frontend/src/rest/.openapi-generator/FILES
M	frontend/src/rest/api/esquire.service.ts
A	frontend/src/rest/model/esqObjectKinds.ts
M	frontend/src/rest/model/models.ts
M	openapi-generate/esqEsquireApi.yaml
 13 files changed, 112 insertions(+), 27 deletions(-)

-- 2026-12-11 | commit: f8e4d52 | mir0n.the.programmer | v2.0.5 -- T7: the e2e start-up wait; e2e 14-error-handling --
M	backend/package.json
M	doc/release_notes.txt
M	e2e-test/e2e-test.scope.md
A	e2e-test/global-setup.ts
M	e2e-test/package.json
M	e2e-test/playwright.config.ts
M	e2e-test/tests/14-error-handling.spec.ts
M	frontend/package.json
 8 files changed, 74 insertions(+), 18 deletions(-)
```

---

## Files Modified

```
M	README.md
M	backend/package.json
M	doc/release_notes.txt
M	e2e-test/e2e-test.scope.md
A	e2e-test/global-setup.ts
M	e2e-test/package.json
M	e2e-test/playwright.config.ts
M	e2e-test/tests/14-error-handling.spec.ts
M	frontend/README.md
M	frontend/package-lock.json
M	frontend/package.json
M	frontend/public/landing/architecture.html
M	frontend/src/changes.txt
M	frontend/src/explorer/flatTree/acct/EsqSelectAcctDialog.scss
M	frontend/src/explorer/flatTree/acct/EsqSelectAcctDialog.ts
M	frontend/src/explorer/flatTree/app-shell.contants.ts
M	frontend/src/index.html
M	frontend/src/rest/.openapi-generator/FILES
M	frontend/src/rest/api/esquire.service.ts
A	frontend/src/rest/model/esqObjectKinds.ts
M	frontend/src/rest/model/models.ts
M	openapi-generate/esqEsquireApi.yaml
 22 files changed, 198 insertions(+), 55 deletions(-)
```

---

*From `v2.0.4` till `HEAD`*
