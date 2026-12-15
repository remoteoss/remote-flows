# @remoteoss/remote-flows

## 1.75.0

### Minor Changes

#### Features

- render single-value country fields as a select [86ab5c4](https://github.com/remoteoss/remote-flows/commit/86ab5c448d74d9758fee6b36c0f037e89bb6bb0d)
- list the countries and build the country picker schema for Global Payroll admin onboarding [1562bf8](https://github.com/remoteoss/remote-flows/commit/1562bf8498e2b7e1676a674b3b64d9e4c1102562)
- pick the Global Payroll legal entity by the same rule as React [b9b4528](https://github.com/remoteoss/remote-flows/commit/b9b45282fa2eeaf8650f89b27082495c7f4b3a16)
- moving between steps as pure functions, like React [0e2ccfe](https://github.com/remoteoss/remote-flows/commit/0e2ccfe454413edfe0339fdf670b9323a8b2b6c3)
- read the onboarding steps of a Global Payroll employment [c9f9140](https://github.com/remoteoss/remote-flows/commit/c9f9140fb49e014bcaca1d7c31993dfde6350bc6)
- Global Payroll submit resolves the API response and rejects on failure, like React [f7fa9d5](https://github.com/remoteoss/remote-flows/commit/f7fa9d5add58c7f0f6f4187d18d0592cd4905880)
- a form can start from different values each time it is built [13501b5](https://github.com/remoteoss/remote-flows/commit/13501b52f060025195d416684c77ec8d4f88a139)
- send the partner's external id when a Global Payroll employment is created [dbbe2d5](https://github.com/remoteoss/remote-flows/commit/dbbe2d5d44b058d66f90f0b56fe14afe8e8b0400)
- always report a late Global Payroll rejection, like React [b8703b6](https://github.com/remoteoss/remote-flows/commit/b8703b6e4165c5a07999f5aa07103e664f59f8d7)
- a field is shown or hidden by the same rule as React [bea3fb7](https://github.com/remoteoss/remote-flows/commit/bea3fb734c700dac87a5544e827cf1cba80a7a7a)

#### Fixes

- don't throw when a radio or select has no options in the step summary [5b277c6](https://github.com/remoteoss/remote-flows/commit/5b277c60d2c3c4a5f38111361ccdfe06d2ffa6f1)
- show the field error from a nested API error [803460a](https://github.com/remoteoss/remote-flows/commit/803460a66908fa241b13539b2e5a62d425615299)
- fill single-value countries selects with a string [48c315b](https://github.com/remoteoss/remote-flows/commit/48c315b42ef81bb62d9b626ed8514b8189a01c21)
- bump example vite to 8.3.7 and bind the example dev server to localhost (CVE-2026-140097) [b469b91](https://github.com/remoteoss/remote-flows/commit/b469b9139c4b5ebb9c8c95c8a6eccb716c5cf832)

#### Docs

- pin example to basic information v7 and document it [b9d2bac](https://github.com/remoteoss/remote-flows/commit/b9d2bac2e4684f781026c9dfdf416591975304bc)

#### Chores

- require human review for shared runtime paths in src [13b92b8](https://github.com/remoteoss/remote-flows/commit/13b92b80251db76f30d670e6ea94814a904f49f1)
- form scenarios written as data, checked against the core form engine [2a5d4f0](https://github.com/remoteoss/remote-flows/commit/2a5d4f0cf1669f74d49df6a1dd66fee6b9641ddd)
- extract group 4 API calls into core [45e4375](https://github.com/remoteoss/remote-flows/commit/45e437590f9ed599318abce3347c149e5cfbc52d)
- move legacy form schema hook to contractor onboarding [b00014c](https://github.com/remoteoss/remote-flows/commit/b00014cc1c634b3132651caf7c4489663e31864b)
- extract group 2 API calls into core [ed9ae36](https://github.com/remoteoss/remote-flows/commit/ed9ae364ce4ffd2ced852e7a8bcca4db54343c5e)
- migrate schema comparison to dedicated onboarding hooks [82121ce](https://github.com/remoteoss/remote-flows/commit/82121ce15b1a087f9a8a206752a45d3180956390)
- extract group 3 API calls into core [c62cdf6](https://github.com/remoteoss/remote-flows/commit/c62cdf605dc993d0210ab7d2f7199f3336ec95e3)
- extract group 1 API calls into core [6953963](https://github.com/remoteoss/remote-flows/commit/6953963398562242a2dedb2229901fa224ce87a9)
- require human review for agent rules and config [5807eda](https://github.com/remoteoss/remote-flows/commit/5807edae2bf32ee064120fe430c6ea0508269528)
- guide tests away from thin API wrapper mirror tests [390bf4b](https://github.com/remoteoss/remote-flows/commit/390bf4b0a1441cb8f818a4a2ba5c737ea483baee)
- require human review for e2e tests [ddc64c6](https://github.com/remoteoss/remote-flows/commit/ddc64c625f87b406d51cf2f525f591003359e454)
- refresh NLD v8 contract_details baseline [dfabace](https://github.com/remoteoss/remote-flows/commit/dfabace2fe4d7f18762c5e64523b8ee746f334e2)
- skip schema-blocked start dates in onboarding specs [bf5239c](https://github.com/remoteoss/remote-flows/commit/bf5239c1341593380758fcb30c12685eef5da350)
- add CZE cze_tea v1 contract_details baseline [a33a362](https://github.com/remoteoss/remote-flows/commit/a33a3625f708893b4e6b0865b0ad1c2ef7b0ec3c)
- move the value path helper, field tree and form engine from Angular to core [2f7de02](https://github.com/remoteoss/remote-flows/commit/2f7de022ee1197b6180478d7d7507c6808abef7e)

## 1.74.0

### Minor Changes

#### Features

- show Global Payroll API errors under their fields [405b289](https://github.com/remoteoss/remote-flows/commit/405b289925129f64ca100ac6629ace857657d6f1)
- hide the offboarding service charge note when the charge is waived [bcae2f3](https://github.com/remoteoss/remote-flows/commit/bcae2f353c1a6325de50bdc53e94ea5e848dc5d3)

#### Fixes

- skip updating the UK and Saudi document fields when they did not change [1aae859](https://github.com/remoteoss/remote-flows/commit/1aae859ad3352452c35dbf3e25bf9cedeff4b0de)
- show the saved signature read-only when the company already signed [81854ed](https://github.com/remoteoss/remote-flows/commit/81854ed57e93ec57569d54b942e7908c93bca229)
- skip saving the contract details when nothing changed [5c95f45](https://github.com/remoteoss/remote-flows/commit/5c95f45e53e9e54855ddc4359d2c213cc9eadf79)
- load the newest usable contract document when re-entering the flow [9e1821d](https://github.com/remoteoss/remote-flows/commit/9e1821d8bf030465be1ca7566bb65285d1e79e8e)
- update the existing contract document when contract details are saved again [92bd0fa](https://github.com/remoteoss/remote-flows/commit/92bd0fa8015826929f81ddbc652d52ce0b023f96)
- update the existing contract document when the UK and Gulf fields are saved again [36e6908](https://github.com/remoteoss/remote-flows/commit/36e690830bfbfb27d0ee3238fc86f2c74a48b8fa)
- skip setting the contract origin when it did not change [648ef3e](https://github.com/remoteoss/remote-flows/commit/648ef3e541a0783c551be587862749ee83bdbc8e)
- keep a buildOnce form consistent when a build throws or initialValues change [939b589](https://github.com/remoteoss/remote-flows/commit/939b589d07ac6fc72613281a883486a2725206b3)
- let a dropdown list settle before clicking an option in it [5db00fa](https://github.com/remoteoss/remote-flows/commit/5db00fa3fdd92d41166f8a4896091924ecca5499)
- open the release merge request with older glab versions [083ffb1](https://github.com/remoteoss/remote-flows/commit/083ffb1d09ebc82035bff8d5df15ddec08fa6f3e)

#### Docs

- apply the core boundary rule where React API code is written [51d3252](https://github.com/remoteoss/remote-flows/commit/51d325275e81c146061b59af710f3f9d00ac9159)
- explain how a change lands and which bots write to the repositories [50bea76](https://github.com/remoteoss/remote-flows/commit/50bea760322780f46ddb93124d0cfb2c2b369508)

#### Chores

- bump URY contract_details [eaabb23](https://github.com/remoteoss/remote-flows/commit/eaabb23fd8688d053b9fd029f677dfcecbee59b6)
- report only failures a user can hit and merge findings with one root cause [a343b33](https://github.com/remoteoss/remote-flows/commit/a343b333e152fe130d2279e24e77f58b0d2eb8d9)
- remove retired Cursor configuration [75ffa9a](https://github.com/remoteoss/remote-flows/commit/75ffa9a30e6ceb75f347b7ce820ce0f3409ee97d)
- require human review for the generated client again [e218452](https://github.com/remoteoss/remote-flows/commit/e218452f5e3cec2a9322bfa5ac981281d45dbda1)
- regenerate API client from the production OpenAPI spec [533e33f](https://github.com/remoteoss/remote-flows/commit/533e33ff62c5a4e57b1425dfb2275dac9faa6807)
- allow removing generated client names that partners cannot reach [c520566](https://github.com/remoteoss/remote-flows/commit/c520566e67d0ee5a27028e6634dd1f1c94ae517d)
- bump DOM, EGY, SLV, TWN, VNM contract_details [74b732b](https://github.com/remoteoss/remote-flows/commit/74b732bf3593042611b9ccc9245686326fa9d2e0)
- let an API client regeneration pass the risk check without a person [7d2ca0c](https://github.com/remoteoss/remote-flows/commit/7d2ca0c54d477dd290ebb693cfbcd19a6a70f458)
- build the JSON Schema Playground with useHeadlessForm [04a6e38](https://github.com/remoteoss/remote-flows/commit/04a6e38bb04ce0a3f4010a63ac8ec201172e6b75)
- require human review for all of packages/core [0a86bbd](https://github.com/remoteoss/remote-flows/commit/0a86bbdf03703b89bc48f3002d2fb8711ea1b57b)
- reduce CI Main to the three production deploys [2d44bf2](https://github.com/remoteoss/remote-flows/commit/2d44bf255f1bd8caf797e97075fdbe3cb0785abc)
- require human review for product code [72dfc3f](https://github.com/remoteoss/remote-flows/commit/72dfc3fc815403a148b7af694f65a47f2060e0c2)
- bump BEL, NZL, PHL contract_details schema versions [42faf1f](https://github.com/remoteoss/remote-flows/commit/42faf1f2e6e2542b1ff2355e874d5205cf6e0a12)
- approve merge requests that pass the risk check without a person [995056f](https://github.com/remoteoss/remote-flows/commit/995056f992ec37a0cfee106310c54607d63d2d96)
- let a devDependency-only bump pass the risk check without a person [9c8c29d](https://github.com/remoteoss/remote-flows/commit/9c8c29dded80491957376c7ecec7fdc16d282a78)
- update glob to v14.0.6 [397c067](https://github.com/remoteoss/remote-flows/commit/397c067e3b580e20f2a4b8c7a46258a0465a61cd)
- build the v3 basic information start date from today [7b12674](https://github.com/remoteoss/remote-flows/commit/7b12674f70916b74d25a0745cdadd6196ec2b8ac)
- update Angular framework packages to 20.3.34 [710f8a2](https://github.com/remoteoss/remote-flows/commit/710f8a275cebce7678c98b3ca4a237a2b9808f9e)
- stop Renovate on this repository [e3de424](https://github.com/remoteoss/remote-flows/commit/e3de4248618f34aba977651f04e46d708562184f)
- add automated code review rules and risk config [b60e23f](https://github.com/remoteoss/remote-flows/commit/b60e23f4c74a3f4ad5f1bb45d1d2c1678a9cd3b1)

## 1.73.0

### Minor Changes

#### Features

- approve and decline cancellation requests [14b5a95](https://github.com/remoteoss/remote-flows/commit/14b5a95bede1c10663ed80b02d86eee504dc1c6d)
- preview the invoice before creating a schedule (#2026) [#2026](https://github.com/remoteoss/remote-flows/pull/2026)
- add beforeSubmit, created and submitFailed to the invoice schedule form (#2030) [#2030](https://github.com/remoteoss/remote-flows/pull/2030)
- add a sidebar with create invoice and magic link pages (#2036) [#2036](https://github.com/remoteoss/remote-flows/pull/2036)
- add the global payroll admin onboarding flow (PoC) (#2037) [#2037](https://github.com/remoteoss/remote-flows/pull/2037)
- show the team member, creator, approver, reasons and dates of time-off requests (#1996) [#1996](https://github.com/remoteoss/remote-flows/pull/1996)
- package the Angular library as an installable alpha (#1990) [#1990](https://github.com/remoteoss/remote-flows/pull/1990)

#### Fixes

- reuse memoized benefits initial values in BenefitsStep [8acea1f](https://github.com/remoteoss/remote-flows/commit/8acea1f1fa609c8d31433941f44699b2229e0f90)
- ask for the decline reason in a modal when declining from the time-off list [d25bbd0](https://github.com/remoteoss/remote-flows/commit/d25bbd01064f468480c7d34cd91f508134b795d4)
- validate radio fields right after an option is selected [5f82fe7](https://github.com/remoteoss/remote-flows/commit/5f82fe78c6213b13e5fe6520f1a0126054ab02cf)
- report invoice schedule submit failures (#2023) [#2023](https://github.com/remoteoss/remote-flows/pull/2023)
- pre-fill resumed steps from the employment's saved data (#2013) [#2013](https://github.com/remoteoss/remote-flows/pull/2013)
- pre-fill the bank account step from a saved account (#2012) [#2012](https://github.com/remoteoss/remote-flows/pull/2012)
- allow a thousands separator in the annual gross salary header (#2010) [#2010](https://github.com/remoteoss/remote-flows/pull/2010)

#### Docs

- explain where development happens [94a733f](https://github.com/remoteoss/remote-flows/commit/94a733f920db7ff60c0fcaef8f0d512197fdcf00)
- document secure SDK authentication and check employment ids in the example proxy (#2032) [#2032](https://github.com/remoteoss/remote-flows/pull/2032)
- add Angular preview guide for partners (#2017) [#2017](https://github.com/remoteoss/remote-flows/pull/2017)

#### Chores

- update remote-json-schema-form-kit to 1.3.0 [dc16eb1](https://github.com/remoteoss/remote-flows/commit/dc16eb18c6d5b14399e44e18b7683a780d8cae51)
- build the one-time schedule start date from today [5666e9c](https://github.com/remoteoss/remote-flows/commit/5666e9ca58d2e7fe9c03931d201d0cea965a79cd)
- publish from version tags and run the release scripts with glab [7de9ee4](https://github.com/remoteoss/remote-flows/commit/7de9ee4423acaab37d6bc0102ca7d10a6acd900b)
- remove internal references and personal emails from the code [6b46477](https://github.com/remoteoss/remote-flows/commit/6b464776ba31459afb1d9af70555aa7148148cb9)
- build the create invoice schedule payload once (#2035) [#2035](https://github.com/remoteoss/remote-flows/pull/2035)
- build the invoice form on the core headless form controller (#2022) [#2022](https://github.com/remoteoss/remote-flows/pull/2022)
- cover the invoice schedule flow end to end (#2021) [#2021](https://github.com/remoteoss/remote-flows/pull/2021)
- extract buildOnce headless form controller (#2020) [#2020](https://github.com/remoteoss/remote-flows/pull/2020)
- update contract details schema canary report (#2040) [#2040](https://github.com/remoteoss/remote-flows/pull/2040)
- bump ESP contract_details schema version to v9 (#2039) [#2039](https://github.com/remoteoss/remote-flows/pull/2039)
- bump angular to 0.0.1-alpha.1 and core to 0.0.1-alpha.3 (#2038) [#2038](https://github.com/remoteoss/remote-flows/pull/2038)
- cover the invoice schedule flow end to end (#2018) [#2018](https://github.com/remoteoss/remote-flows/pull/2018)
- run the contract document spec nightly only (#2011) [#2011](https://github.com/remoteoss/remote-flows/pull/2011)
- bump core to 0.0.1-alpha.2 (#2008) [#2008](https://github.com/remoteoss/remote-flows/pull/2008)
- stop the release scripts from bumping core (#2007) [#2007](https://github.com/remoteoss/remote-flows/pull/2007)

## 1.72.0

### Minor Changes

#### Features

- scope the engagement agreement details schema to the employment (#1964) [#1964](https://github.com/remoteoss/remote-flows/pull/1964)
- pin contract details schema versions per hiring model (#1973) [#1973](https://github.com/remoteoss/remote-flows/pull/1973)

#### Fixes

- update dependency glob to v14 [security] (#1986) [#1986](https://github.com/remoteoss/remote-flows/pull/1986)

#### Chores

- bump pnpm to 12.16.1 (#1969) [#1969](https://github.com/remoteoss/remote-flows/pull/1969)
- regenerate API client from the production OpenAPI spec (#1972) [#1972](https://github.com/remoteoss/remote-flows/pull/1972)
- deploy the angular app preview only when the app or core changes (#1980) [#1980](https://github.com/remoteoss/remote-flows/pull/1980)
- add a private angular app that consumes core (#1913) [#1913](https://github.com/remoteoss/remote-flows/pull/1913)
- bump NLD, MYS contract_details schema (#1991) [#1991](https://github.com/remoteoss/remote-flows/pull/1991)
- smoke-test the deployed angular preview with playwright (#1981) [#1981](https://github.com/remoteoss/remote-flows/pull/1981)
- deploy, test and promote the angular app from main (#1987) [#1987](https://github.com/remoteoss/remote-flows/pull/1987)
- update contract details schema canary report (#1999) [#1999](https://github.com/remoteoss/remote-flows/pull/1999)
- build the create invoice schedule form in the angular app (#1914) [#1914](https://github.com/remoteoss/remote-flows/pull/1914)
- bump SLV contract_details schema versions (#1997) [#1997](https://github.com/remoteoss/remote-flows/pull/1997)
- build core to dist so it can be published (#1992) [#1992](https://github.com/remoteoss/remote-flows/pull/1992)
- publish the core package from the release workflow (#1993) [#1993](https://github.com/remoteoss/remote-flows/pull/1993)
- update contract details schema canary report (#2005) [#2005](https://github.com/remoteoss/remote-flows/pull/2005)

## 1.71.1

### Patch Changes

#### Fixes

- treat a null daily schedule like an empty one (#1963) [#1963](https://github.com/remoteoss/remote-flows/pull/1963)

#### Docs

- add agent rules for the core package boundary (#1902) [#1902](https://github.com/remoteoss/remote-flows/pull/1902)

#### Chores

- bump-contract-details: GBR-v8, AUS-v7, IRL-v6, NZL-v10, ALB-v5 (#1961) [#1961](https://github.com/remoteoss/remote-flows/pull/1961)
- sync-contract-versions: sync-22a16484 (#1962) [#1962](https://github.com/remoteoss/remote-flows/pull/1962)
- move the invoice schedule schema and payload builders to core (#1894) [#1894](https://github.com/remoteoss/remote-flows/pull/1894)
- update contract details schema canary report (#1965) [#1965](https://github.com/remoteoss/remote-flows/pull/1965)
- move the generated API client into core (#1898) [#1898](https://github.com/remoteoss/remote-flows/pull/1898)
- publish a preview package for PRs labeled preview-pkg (#1966) [#1966](https://github.com/remoteoss/remote-flows/pull/1966)

## 1.71.0

### Minor Changes

#### Features

- export useIdentity to fix magic links demo (#1937) [#1937](https://github.com/remoteoss/remote-flows/pull/1937)
- link to the invoice number sequence page from the invoice number field (#1930) [#1930](https://github.com/remoteoss/remote-flows/pull/1930)
- prefill invoice schedule from contract details (#1925) [#1925](https://github.com/remoteoss/remote-flows/pull/1925)

#### Fixes

- hide create invoice schedule step when skip is selected (#1924) [#1924](https://github.com/remoteoss/remote-flows/pull/1924)
- forward the field ref to default inputs (#1944) [#1944](https://github.com/remoteoss/remote-flows/pull/1944)
- wait for identity before the schema is ready (#1956) [#1956](https://github.com/remoteoss/remote-flows/pull/1956)

#### Docs

- document the manager time-off flows (#1916) [#1916](https://github.com/remoteoss/remote-flows/pull/1916)
- label extreme salary changes as compliance (#1936) [#1936](https://github.com/remoteoss/remote-flows/pull/1936)
- list only contract details versions that change the schema (#1947) [#1947](https://github.com/remoteoss/remote-flows/pull/1947)
- rename the Contract Details matrix column to SDK (#1941) [#1941](https://github.com/remoteoss/remote-flows/pull/1941)

#### Chores

- sync-contract-versions: sync (#1912) [#1912](https://github.com/remoteoss/remote-flows/pull/1912)
- bump-contract-details: ECU, UKR (#1911) [#1911](https://github.com/remoteoss/remote-flows/pull/1911)
- bump-contract-details: BGD, COL (#1910) [#1910](https://github.com/remoteoss/remote-flows/pull/1910)
- add a pnpm workspace with an empty private core package (#1887) [#1887](https://github.com/remoteoss/remote-flows/pull/1887)
- move plain form data types to core (#1889) [#1889](https://github.com/remoteoss/remote-flows/pull/1889)
- move pure field helpers to core (#1890) [#1890](https://github.com/remoteoss/remote-flows/pull/1890)
- move form value conversion to core with an injected file converter (#1891) [#1891](https://github.com/remoteoss/remote-flows/pull/1891)
- update contract details schema canary report (#1922) [#1922](https://github.com/remoteoss/remote-flows/pull/1922)
- bump-contract-details: HND, HRV (#1923) [#1923](https://github.com/remoteoss/remote-flows/pull/1923)
- fail contract-document spec on a 5xx create response (#1919) [#1919](https://github.com/remoteoss/remote-flows/pull/1919)
- update contract details schema canary report (#1934) [#1934](https://github.com/remoteoss/remote-flows/pull/1934)
- refresh HRV, GTM and DNK v6 contract details baselines (#1940) [#1940](https://github.com/remoteoss/remote-flows/pull/1940)
- bump LVA, MDA contract_details schema versions (#1935) [#1935](https://github.com/remoteoss/remote-flows/pull/1935)
- move the headless form engine to core (#1893) [#1893](https://github.com/remoteoss/remote-flows/pull/1893)
- update contract details schema canary report (#1952) [#1952](https://github.com/remoteoss/remote-flows/pull/1952)
- bump TWN, BOL, SVK contract_details schema versions (#1946) [#1946](https://github.com/remoteoss/remote-flows/pull/1946)
- add --basic-info overrides to dump:schema (#1943) [#1943](https://github.com/remoteoss/remote-flows/pull/1943)
- bump-contract-details: CRI, CZE (#1945) [#1945](https://github.com/remoteoss/remote-flows/pull/1945)
- update contract details schema canary report (#1954) [#1954](https://github.com/remoteoss/remote-flows/pull/1954)
- update contract details schema canary report (#1955) [#1955](https://github.com/remoteoss/remote-flows/pull/1955)
- add archive:employments for sandbox cleanup (#1951) [#1951](https://github.com/remoteoss/remote-flows/pull/1951)
- build contract details once for every country (#1948) [#1948](https://github.com/remoteoss/remote-flows/pull/1948)

## 1.70.1

### Patch Changes

#### Fixes

- report limit changes as info instead of breaking (#1886) [#1886](https://github.com/remoteoss/remote-flows/pull/1886)
- keep read-only fields on their computed default (#1862) [#1862](https://github.com/remoteoss/remote-flows/pull/1862)

#### Docs

- enter the time-off decline reason in a modal (#1861) [#1861](https://github.com/remoteoss/remote-flows/pull/1861)

#### Chores

- update contract details schema canary report (#1880) [#1880](https://github.com/remoteoss/remote-flows/pull/1880)
- update contract details schema canary report (#1883) [#1883](https://github.com/remoteoss/remote-flows/pull/1883)
- update contract details schema canary report (#1885) [#1885](https://github.com/remoteoss/remote-flows/pull/1885)
- bump-contract-details: CHN, CHE (#1904) [#1904](https://github.com/remoteoss/remote-flows/pull/1904)
- update contract details schema canary report (#1907) [#1907](https://github.com/remoteoss/remote-flows/pull/1907)

## 1.70.0

### Minor Changes

#### Features

- hide prohibited jurisdictions from tax servicing countries (#1842) [#1842](https://github.com/remoteoss/remote-flows/pull/1842)
- approve, decline or view a request from the time-off list (#1847) [#1847](https://github.com/remoteoss/remote-flows/pull/1847)
- show the schedule summary for semi-monthly schedules (#1859) [#1859](https://github.com/remoteoss/remote-flows/pull/1859)
- only offer start dates that match the semi-monthly cycle (#1853) [#1853](https://github.com/remoteoss/remote-flows/pull/1853)

#### Fixes

- skip the engagement step on a 422 in seed:onboarding (#1852) [#1852](https://github.com/remoteoss/remote-flows/pull/1852)
- keep prohibited tax servicing countries out of seeded employments (#1876) [#1876](https://github.com/remoteoss/remote-flows/pull/1876)

#### Docs

- show how to render a group-array with a custom component (#1848) [#1848](https://github.com/remoteoss/remote-flows/pull/1848)
- pin example to basic information v5 and document it (#1841) [#1841](https://github.com/remoteoss/remote-flows/pull/1841)
- pin example to basic information v6 and document it (#1843) [#1843](https://github.com/remoteoss/remote-flows/pull/1843)

#### Chores

- bump JPN, LKA contract_details schema versions (#1829) [#1829](https://github.com/remoteoss/remote-flows/pull/1829)
- seed preview employments and comment the links on bump PRs (#1824) [#1824](https://github.com/remoteoss/remote-flows/pull/1824)
- bump MKD, PRY contract_details schema versions (#1837) [#1837](https://github.com/remoteoss/remote-flows/pull/1837)
- update contract details schema canary report (#1846) [#1846](https://github.com/remoteoss/remote-flows/pull/1846)
- bump-contract-details: XKX, ZWE (#1851) [#1851](https://github.com/remoteoss/remote-flows/pull/1851)
- update contract details schema canary report (#1860) [#1860](https://github.com/remoteoss/remote-flows/pull/1860)
- bump-contract-details: TUN, BIH (#1875) [#1875](https://github.com/remoteoss/remote-flows/pull/1875)
- bump-contract-details: ARG, ARM (#1873) [#1873](https://github.com/remoteoss/remote-flows/pull/1873)
- bump json-schema-form-kit to 1.2.5 and json-schema-form to 1.2.21 (#1855) [#1855](https://github.com/remoteoss/remote-flows/pull/1855)
- bump-contract-details: AUT, DOM (#1874) [#1874](https://github.com/remoteoss/remote-flows/pull/1874)

## 1.69.0

### Minor Changes

#### Features

- add Request ID and Time-off list submenus with an empty list flow (#1804) [#1804](https://github.com/remoteoss/remote-flows/pull/1804)
- browse, review and decide time-off requests in TimeOffListFlow (#1811) [#1811](https://github.com/remoteoss/remote-flows/pull/1811)
- add invoice items with a repeatable group-array field (#1798) [#1798](https://github.com/remoteoss/remote-flows/pull/1798)

#### Fixes

- cap note and item description at 255 characters (#1838) [#1838](https://github.com/remoteoss/remote-flows/pull/1838)
- prettify the rows of a group-array field in form meta (#1826) [#1826](https://github.com/remoteoss/remote-flows/pull/1826)

#### Chores

- bump-contract-details: HUN, IDN (#1828) [#1828](https://github.com/remoteoss/remote-flows/pull/1828)

## 1.68.0

### Minor Changes

#### Features

- load one time-off request through useTimeOffRequest (PBYR-5033) (#1773) [#1773](https://github.com/remoteoss/remote-flows/pull/1773)
- review the selected request in a composable step (PBYR-5034) (#1774) [#1774](https://github.com/remoteoss/remote-flows/pull/1774)
- approve the reviewed request and expose its outcome (PBYR-5102) (#1780) [#1780](https://github.com/remoteoss/remote-flows/pull/1780)
- decline the reviewed request (#1781) [#1781](https://github.com/remoteoss/remote-flows/pull/1781)
- add a group-array field for repeatable groups of fields (#1777) [#1777](https://github.com/remoteoss/remote-flows/pull/1777)
- support a group-array inside heading groups and object fieldsets (#1779) [#1779](https://github.com/remoteoss/remote-flows/pull/1779)
- add icons to the default group-array add and remove buttons (#1801) [#1801](https://github.com/remoteoss/remote-flows/pull/1801)
- support a description on the group-array field (#1803) [#1803](https://github.com/remoteoss/remote-flows/pull/1803)
- let a group-array hide its visible label (#1805) [#1805](https://github.com/remoteoss/remote-flows/pull/1805)
- hand a group-array's extra props to its row inputs (#1806) [#1806](https://github.com/remoteoss/remote-flows/pull/1806)
- load paginated time-off requests through useTimeOffRequests (#1802) [#1802](https://github.com/remoteoss/remote-flows/pull/1802)

#### Fixes

- validate the form before previewing an invoice (#1818) [#1818](https://github.com/remoteoss/remote-flows/pull/1818)

#### Chores

- sync COUNTRY_CONTRACT_VERSIONS with backend (#1797) [#1797](https://github.com/remoteoss/remote-flows/pull/1797)
- bump PAN, PRI contract_details schema versions (#1789) [#1789](https://github.com/remoteoss/remote-flows/pull/1789)
- share the multiple select to multi-select rule across field renderers (#1778) [#1778](https://github.com/remoteoss/remote-flows/pull/1778)
- bump ROU, TUR contract_details schema versions (#1819) [#1819](https://github.com/remoteoss/remote-flows/pull/1819)
- bump NZL contract_details schema version (#1822) [#1822](https://github.com/remoteoss/remote-flows/pull/1822)
- update contract details schema canary report (#1807) [#1807](https://github.com/remoteoss/remote-flows/pull/1807)
- update contract details schema canary report (#1825) [#1825](https://github.com/remoteoss/remote-flows/pull/1825)

## 1.67.0

### Minor Changes

#### Features

- submit contract details on the latest schema nightly (#1697) [#1697](https://github.com/remoteoss/remote-flows/pull/1697)
- re-submit contract details in the browser on the latest schema (#1698) [#1698](https://github.com/remoteoss/remote-flows/pull/1698)
- expose the employment on the flow bag (#1730) [#1730](https://github.com/remoteoss/remote-flows/pull/1730)
- always offer one time as a frequency (#1733) [#1733](https://github.com/remoteoss/remote-flows/pull/1733)
- add an empty composable TimeOff flow (#1738) [#1738](https://github.com/remoteoss/remote-flows/pull/1738)
- choose how a recurring schedule ends (#1744) [#1744](https://github.com/remoteoss/remote-flows/pull/1744)
- sum up a recurring schedule under the form (#1747) [#1747](https://github.com/remoteoss/remote-flows/pull/1747)
- add a request ID entry step (PBYR-5101) (#1770) [#1770](https://github.com/remoteoss/remote-flows/pull/1770)
- add the semi-monthly invoicing cycle fieldset (#1765) [#1765](https://github.com/remoteoss/remote-flows/pull/1765)

#### Fixes

- retry sandbox requests blocked by a CloudFront error page (#1718) [#1718](https://github.com/remoteoss/remote-flows/pull/1718)
- call the consumer onClick when the review button signs (#1734) [#1734](https://github.com/remoteoss/remote-flows/pull/1734)
- update dependency zod to v4.6.6 [security] (#1746) [#1746](https://github.com/remoteoss/remote-flows/pull/1746)
- show the invoice date note in contractor onboarding too (#1739) [#1739](https://github.com/remoteoss/remote-flows/pull/1739)
- label the date as start date for recurring frequencies (#1742) [#1742](https://github.com/remoteoss/remote-flows/pull/1742)
- block start dates before today (UTC) (#1741) [#1741](https://github.com/remoteoss/remote-flows/pull/1741)
- fall back to the job logs API in ci:digest (#1752) [#1752](https://github.com/remoteoss/remote-flows/pull/1752)
- retry sandbox gateway 5xx errors (#1749) [#1749](https://github.com/remoteoss/remote-flows/pull/1749)
- prefill the occurrence count with 1 when end after is picked (#1756) [#1756](https://github.com/remoteoss/remote-flows/pull/1756)

#### Docs

- ban timeouts and fixed sleeps in tests (#1702) [#1702](https://github.com/remoteoss/remote-flows/pull/1702)
- add a Remote platform column to the contract details version matrix (#1692) [#1692](https://github.com/remoteoss/remote-flows/pull/1692)
- link countries from the version matrix (#1713) [#1713](https://github.com/remoteoss/remote-flows/pull/1713)
- fix "compatibility" typo in README (#1740) [#1740](https://github.com/remoteoss/remote-flows/pull/1740)
- add a rule for where partner-facing notices go (#1732) [#1732](https://github.com/remoteoss/remote-flows/pull/1732)
- express form behaviour in the JSON schema before form code (#1766) [#1766](https://github.com/remoteoss/remote-flows/pull/1766)
- schema statements stay in the schema (#1748) [#1748](https://github.com/remoteoss/remote-flows/pull/1748)

#### Chores

- update dependency msw to v3.0.3 (#1672) [#1672](https://github.com/remoteoss/remote-flows/pull/1672)
- update dependency dompurify to v3.4.17 (#1694) [#1694](https://github.com/remoteoss/remote-flows/pull/1694)
- update dependency oxlint-tsgolint to v7.0.2004 (#1674) [#1674](https://github.com/remoteoss/remote-flows/pull/1674)
- update dependency oxfmt to v0.73.0 (#1696) [#1696](https://github.com/remoteoss/remote-flows/pull/1696)
- update dependency @tanstack/react-query to v5.104.3 (#1682) [#1682](https://github.com/remoteoss/remote-flows/pull/1682)
- update dependency jsdom to v30.1.3 (#1693) [#1693](https://github.com/remoteoss/remote-flows/pull/1693)
- update actions/upload-artifact action to v7.0.2 (#1681) [#1681](https://github.com/remoteoss/remote-flows/pull/1681)
- update dependency filesize to v11.0.26 (#1671) [#1671](https://github.com/remoteoss/remote-flows/pull/1671)
- update dependency @types/lodash to v4.17.26 (#1670) [#1670](https://github.com/remoteoss/remote-flows/pull/1670)
- update vitest monorepo to v5.0.5 (#1679) [#1679](https://github.com/remoteoss/remote-flows/pull/1679)
- update dependency dotenv to v18.0.8 (#1609) [#1609](https://github.com/remoteoss/remote-flows/pull/1609)
- sync COUNTRY_CONTRACT_VERSIONS with backend (#1689) [#1689](https://github.com/remoteoss/remote-flows/pull/1689)
- build the standalone flow's form with useHeadlessForm (#1686) [#1686](https://github.com/remoteoss/remote-flows/pull/1686)
- bump GEO, NIC, SVN, ALB and CYP contract_details schema versions (#1690) [#1690](https://github.com/remoteoss/remote-flows/pull/1690)
- consolidate agent config into .agents with AGENTS.md as the entry point (#1728) [#1728](https://github.com/remoteoss/remote-flows/pull/1728)
- regenerate API client from the latest OpenAPI spec (#1715) [#1715](https://github.com/remoteoss/remote-flows/pull/1715)
- bump MUS and VNM contract_details schema versions (#1716) [#1716](https://github.com/remoteoss/remote-flows/pull/1716)
- update contract details schema canary report (#1711) [#1711](https://github.com/remoteoss/remote-flows/pull/1711)
- bump GRC and HKG contract_details schema versions (#1735) [#1735](https://github.com/remoteoss/remote-flows/pull/1735)
- cancel superseded PR workflow runs (#1731) [#1731](https://github.com/remoteoss/remote-flows/pull/1731)
- update contract details schema canary report (#1754) [#1754](https://github.com/remoteoss/remote-flows/pull/1754)
- bump ISL and LUX contract_details schema versions (#1755) [#1755](https://github.com/remoteoss/remote-flows/pull/1755)
- update contract details schema canary report (#1772) [#1772](https://github.com/remoteoss/remote-flows/pull/1772)
- update actions/upload-artifact action to v7.0.2 (#1719) [#1719](https://github.com/remoteoss/remote-flows/pull/1719)
- update actions/create-github-app-token action to v3.3.0 (#1723) [#1723](https://github.com/remoteoss/remote-flows/pull/1723)
- update pnpm to v12.15.0 (#1763) [#1763](https://github.com/remoteoss/remote-flows/pull/1763)
- update dependency lucide-react to v1.61.0 (#1762) [#1762](https://github.com/remoteoss/remote-flows/pull/1762)
- update dependency @tanstack/react-query to v5.104.5 (#1721) [#1721](https://github.com/remoteoss/remote-flows/pull/1721)
- update dependency postcss to v8.5.31 (#1061) [#1061](https://github.com/remoteoss/remote-flows/pull/1061)
- update dependency oxlint to v1.89.0 (#1720) [#1720](https://github.com/remoteoss/remote-flows/pull/1720)
- update dependency html-react-parser to v6.1.9 (#1761) [#1761](https://github.com/remoteoss/remote-flows/pull/1761)
- update dependency randexp to v0.6.1 (#1722) [#1722](https://github.com/remoteoss/remote-flows/pull/1722)
- update dependency oxfmt to v0.74.0 (#1736) [#1736](https://github.com/remoteoss/remote-flows/pull/1736)
- bump MAR and MLT contract_details schema versions (#1771) [#1771](https://github.com/remoteoss/remote-flows/pull/1771)
- update contract details schema canary report (#1786) [#1786](https://github.com/remoteoss/remote-flows/pull/1786)

## 1.66.0

### Minor Changes

#### Features

- build contract details once for COL, PAK, NZL, ISR, CZE and PRT (#1596) [#1596](https://github.com/remoteoss/remote-flows/pull/1596)
- let ci:digest run against a branch and list every failing Playwright spec (#1605) [#1605](https://github.com/remoteoss/remote-flows/pull/1605)
- bump CRI contract_details to v5 and build it once (#1646) [#1646](https://github.com/remoteoss/remote-flows/pull/1646)
- re-submit each country's contract details in the browser (#1484) [#1484](https://github.com/remoteoss/remote-flows/pull/1484)
- show the invoice date note (#1683) [#1683](https://github.com/remoteoss/remote-flows/pull/1683)

#### Fixes

- account for the EA preview step in onboarding specs (#1604) [#1604](https://github.com/remoteoss/remote-flows/pull/1604)
- fail when the API serves a different version than requested (#1613) [#1613](https://github.com/remoteoss/remote-flows/pull/1613)
- render HTML string extra as sanitized description text (#1618) [#1618](https://github.com/remoteoss/remote-flows/pull/1618)
- hide fieldsets with no visible fields and bump BEL contract_details to v8 (#1639) [#1639](https://github.com/remoteoss/remote-flows/pull/1639)
- treat NaN const/default as a forced value (#1624) [#1624](https://github.com/remoteoss/remote-flows/pull/1624)
- report a field that becomes hidden as info, not breaking (#1634) [#1634](https://github.com/remoteoss/remote-flows/pull/1634)
- keep the client secret and refresh token out of the browser (#1495) [#1495](https://github.com/remoteoss/remote-flows/pull/1495)
- apply security PR settings and raise branch limit (#1666) [#1666](https://github.com/remoteoss/remote-flows/pull/1666)
- reorder create form and update frequency and invoice date copy (#1676) [#1676](https://github.com/remoteoss/remote-flows/pull/1676)

#### Docs

- add a page listing deprecated contract details versions (#1615) [#1615](https://github.com/remoteoss/remote-flows/pull/1615)
- document save returning DailyScheduleSaveResult (#1603) [#1603](https://github.com/remoteoss/remote-flows/pull/1603)
- label ESP contract details versions with a type of change (#1640) [#1640](https://github.com/remoteoss/remote-flows/pull/1640)
- label PRT contract details versions with a type of change (#1641) [#1641](https://github.com/remoteoss/remote-flows/pull/1641)
- label GBR, CAN and USA contract details versions with a type of change (#1642) [#1642](https://github.com/remoteoss/remote-flows/pull/1642)
- define the type of change labels for partners (#1643) [#1643](https://github.com/remoteoss/remote-flows/pull/1643)
- remove references to the schema comparison tool (#1644) [#1644](https://github.com/remoteoss/remote-flows/pull/1644)

#### Chores

- move the SDK root to pnpm (#1458) [#1458](https://github.com/remoteoss/remote-flows/pull/1458)
- move example/ to pnpm and build Vercel deploys with pnpm (#1501) [#1501](https://github.com/remoteoss/remote-flows/pull/1501)
- point docs and tooling at pnpm for the SDK root (#1610) [#1610](https://github.com/remoteoss/remote-flows/pull/1610)
- bump EGY contract_details schema version to 6 (#1614) [#1614](https://github.com/remoteoss/remote-flows/pull/1614)
- update contract details schema canary report (#1616) [#1616](https://github.com/remoteoss/remote-flows/pull/1616)
- bump PRT contract_details schema to v9 (#1589) [#1589](https://github.com/remoteoss/remote-flows/pull/1589)
- sync COUNTRY_CONTRACT_VERSIONS with backend (#1607) [#1607](https://github.com/remoteoss/remote-flows/pull/1607)
- update contract details schema canary report (#1621) [#1621](https://github.com/remoteoss/remote-flows/pull/1621)
- update contract details schema canary report (#1622) [#1622](https://github.com/remoteoss/remote-flows/pull/1622)
- report flaky tests and add a flaky:digest script (#1587) [#1587](https://github.com/remoteoss/remote-flows/pull/1587)
- refresh contract_details baselines for AUS, CAN, CZE, DEU, IRL, ISR, ITA, LBN and USA (#1627) [#1627](https://github.com/remoteoss/remote-flows/pull/1627)
- refresh contract_details baselines for NZL and GBR (#1632) [#1632](https://github.com/remoteoss/remote-flows/pull/1632)
- stop hardcoding the company ID in onboarding specs (#1648) [#1648](https://github.com/remoteoss/remote-flows/pull/1648)
- bump onboarding contract details versions for DEU, ESP and IND (#1598) [#1598](https://github.com/remoteoss/remote-flows/pull/1598)
- refresh embedded-integration country tiers (#1637) [#1637](https://github.com/remoteoss/remote-flows/pull/1637)
- bump PHL, USA, MEX and AUT contract_details schema versions (#1638) [#1638](https://github.com/remoteoss/remote-flows/pull/1638)
- read the basic information schema version from one place (#1617) [#1617](https://github.com/remoteoss/remote-flows/pull/1617)
- bump NLD contract_details schema version to 7 (#1625) [#1625](https://github.com/remoteoss/remote-flows/pull/1625)
- bump KEN, BGR, BRA, CHL, FIN and GTM contract_details schema versions (#1628) [#1628](https://github.com/remoteoss/remote-flows/pull/1628)
- bump CAN contract_details schema version to 8 (#1619) [#1619](https://github.com/remoteoss/remote-flows/pull/1619)
- update contract details schema canary report (#1651) [#1651](https://github.com/remoteoss/remote-flows/pull/1651)
- update contract details schema canary report (#1653) [#1653](https://github.com/remoteoss/remote-flows/pull/1653)
- update contract details schema canary report (#1654) [#1654](https://github.com/remoteoss/remote-flows/pull/1654)
- update contract details schema canary report (#1656) [#1656](https://github.com/remoteoss/remote-flows/pull/1656)
- refresh GBR contract_details v7 baseline (#1660) [#1660](https://github.com/remoteoss/remote-flows/pull/1660)
- refresh contract_details baselines for all countries (#1661) [#1661](https://github.com/remoteoss/remote-flows/pull/1661)
- bump ARG, ARE, SLV and PER contract_details versions (#1645) [#1645](https://github.com/remoteoss/remote-flows/pull/1645)
- bump DNK, JAM, SGP, UGA, THA and BRA contract_details (#1658) [#1658](https://github.com/remoteoss/remote-flows/pull/1658)
- update contract details schema canary report (#1662) [#1662](https://github.com/remoteoss/remote-flows/pull/1662)
- refresh contract details baselines for all pinned countries (#1664) [#1664](https://github.com/remoteoss/remote-flows/pull/1664)
- update dependency express to v5.3.0 (#1608) [#1608](https://github.com/remoteoss/remote-flows/pull/1608)
- update dependency react-syntax-highlighter to v16.1.2 (#1588) [#1588](https://github.com/remoteoss/remote-flows/pull/1588)
- update dependency vite to v8.3.4 (#1584) [#1584](https://github.com/remoteoss/remote-flows/pull/1584)
- update dependency @playwright/test to v1.64.1 (#1667) [#1667](https://github.com/remoteoss/remote-flows/pull/1667)
- update dependency @testing-library/user-event to v14.6.8 (#1668) [#1668](https://github.com/remoteoss/remote-flows/pull/1668)
- bump NOR, ARM, EST, LBN and KOR contract_details schema versions (#1659) [#1659](https://github.com/remoteoss/remote-flows/pull/1659)
- update contract details schema canary report (#1673) [#1673](https://github.com/remoteoss/remote-flows/pull/1673)
- skip the browser stage on pull requests (#1685) [#1685](https://github.com/remoteoss/remote-flows/pull/1685)
- open dependency PRs overnight (#1684) [#1684](https://github.com/remoteoss/remote-flows/pull/1684)
- bump LTU, SAU, SRB, URY and BGD contract_details schema versions (#1663) [#1663](https://github.com/remoteoss/remote-flows/pull/1663)
- update contract details schema canary report (#1688) [#1688](https://github.com/remoteoss/remote-flows/pull/1688)

## 1.65.0

### Minor Changes

#### Features

- build medium-tier contract details once (#1557) [#1557](https://github.com/remoteoss/remote-flows/pull/1557)
- snapshot pinned contract details schemas and flag breaking changes (#1580) [#1580](https://github.com/remoteoss/remote-flows/pull/1580)
- expose hasUnsavedChanges on the daily schedule edit state (#1594) [#1594](https://github.com/remoteoss/remote-flows/pull/1594)

#### Fixes

- fill new required clause fields in Spain onboarding (#1582) [#1582](https://github.com/remoteoss/remote-flows/pull/1582)
- normalize times and breaks sent to the daily schedule row update (#1595) [#1595](https://github.com/remoteoss/remote-flows/pull/1595)
- scope PR runs by canary inputs, not every changed file (#1591) [#1591](https://github.com/remoteoss/remote-flows/pull/1591)
- block daily schedule save outside the weekly range and return a result (#1593) [#1593](https://github.com/remoteoss/remote-flows/pull/1593)

#### Docs

- drop 'inferred from the schema diff' notes (#1590) [#1590](https://github.com/remoteoss/remote-flows/pull/1590)

#### Chores

- update dependency oxlint to v1.87.0 (#1551) [#1551](https://github.com/remoteoss/remote-flows/pull/1551)
- update actions/download-artifact digest to 9000827 (#1573) [#1573](https://github.com/remoteoss/remote-flows/pull/1573)
- update actions/upload-artifact digest to cf430e0 (#1574) [#1574](https://github.com/remoteoss/remote-flows/pull/1574)
- only check the countries whose pin changed on PRs (#1559) [#1559](https://github.com/remoteoss/remote-flows/pull/1559)
- update dependency @playwright/test to v1.64.0 (#1578) [#1578](https://github.com/remoteoss/remote-flows/pull/1578)
- trigger PR runs on lockfile changes only (#1569) [#1569](https://github.com/remoteoss/remote-flows/pull/1569)
- add ci:digest to summarise failing PR checks for agents (#1568) [#1568](https://github.com/remoteoss/remote-flows/pull/1568)
- support --env in dump:schema (#1570) [#1570](https://github.com/remoteoss/remote-flows/pull/1570)
- pin @remoteoss/json-schema-form to the kit's required floor (#1554) [#1554](https://github.com/remoteoss/remote-flows/pull/1554)
- update contract details schema canary report (#1585) [#1585](https://github.com/remoteoss/remote-flows/pull/1585)
- bump PAK, NZL, COL, ISR and CZE contract_details schema versions (#1579) [#1579](https://github.com/remoteoss/remote-flows/pull/1579)
- update contract details schema canary report (#1601) [#1601](https://github.com/remoteoss/remote-flows/pull/1601)
- wait for Back button after step change (#1586) [#1586](https://github.com/remoteoss/remote-flows/pull/1586)
- add contract_details baselines for COL v6, CZE v7, ISR v8, NZL v8 and PAK v4 (#1602) [#1602](https://github.com/remoteoss/remote-flows/pull/1602)

## 1.64.0

### Minor Changes

#### Features

- submit each country's contract details in the schema canary (#1491) [#1491](https://github.com/remoteoss/remote-flows/pull/1491)

#### Fixes

- let users clear an optional select (#1520) [#1520](https://github.com/remoteoss/remote-flows/pull/1520)

#### Chores

- bump NLD contract_details schema version to 6 (#1524) [#1524](https://github.com/remoteoss/remote-flows/pull/1524)
- bump POL contract_details schema version to 5 (#1527) [#1527](https://github.com/remoteoss/remote-flows/pull/1527)
- bump IRL contract_details schema version to 4 (#1522) [#1522](https://github.com/remoteoss/remote-flows/pull/1522)
- stop bumping @remoteoss/json-schema-form on its own (#1546) [#1546](https://github.com/remoteoss/remote-flows/pull/1546)
- skip the report PR when main already has it (#1541) [#1541](https://github.com/remoteoss/remote-flows/pull/1541)
- bump SWE contract_details schema version to 5 (#1523) [#1523](https://github.com/remoteoss/remote-flows/pull/1523)
- copy .claude/settings.local.json into worktrees (#1535) [#1535](https://github.com/remoteoss/remote-flows/pull/1535)
- update contract details schema canary report (#1550) [#1550](https://github.com/remoteoss/remote-flows/pull/1550)
- bump NGA contract_details schema version to 5 (#1525) [#1525](https://github.com/remoteoss/remote-flows/pull/1525)
- update contract details schema canary report (#1553) [#1553](https://github.com/remoteoss/remote-flows/pull/1553)
- add dump-schema script (#1533) [#1533](https://github.com/remoteoss/remote-flows/pull/1533)
- update dependency dotenv to v18.0.6 (#1556) [#1556](https://github.com/remoteoss/remote-flows/pull/1556)
- update dependency oxfmt to v0.72.0 (#1548) [#1548](https://github.com/remoteoss/remote-flows/pull/1548)
- update dependency cn to v0.4.0 (#1552) [#1552](https://github.com/remoteoss/remote-flows/pull/1552)
- update actions/setup-node action to v7 (#1565) [#1565](https://github.com/remoteoss/remote-flows/pull/1565)
- update dependency msw to v3 (#1564) [#1564](https://github.com/remoteoss/remote-flows/pull/1564)
- update dependency vite to v8.3.3 (#1544) [#1544](https://github.com/remoteoss/remote-flows/pull/1544)
- fix flaky SaveDraftButton advance test (#1567) [#1567](https://github.com/remoteoss/remote-flows/pull/1567)
- bump IRL contract_details schema version to 5 (#1572) [#1572](https://github.com/remoteoss/remote-flows/pull/1572)
- bump ZAF contract_details schema version to 5 (#1563) [#1563](https://github.com/remoteoss/remote-flows/pull/1563)
- bump AUS contract_details schema version to 6 (#1562) [#1562](https://github.com/remoteoss/remote-flows/pull/1562)
- bump MYS contract_details schema version to 5 (#1561) [#1561](https://github.com/remoteoss/remote-flows/pull/1561)
- bump DOM contract_details schema version to 6 (#1560) [#1560](https://github.com/remoteoss/remote-flows/pull/1560)
- bump MEX contract_details schema version to 8 (#1558) [#1558](https://github.com/remoteoss/remote-flows/pull/1558)
- bump GBR contract_details schema version to 7 (#1571) [#1571](https://github.com/remoteoss/remote-flows/pull/1571)
- update contract details schema canary report (#1575) [#1575](https://github.com/remoteoss/remote-flows/pull/1575)

## 1.63.0

### Minor Changes

#### Features

- add --debug request/response logging to seed:onboarding (#1512) [#1512](https://github.com/remoteoss/remote-flows/pull/1512)
- build high-tier contract details once (#1507) [#1507](https://github.com/remoteoss/remote-flows/pull/1507)
- re-run job title check on mount (#1514) [#1514](https://github.com/remoteoss/remote-flows/pull/1514)

#### Fixes

- build the step form from saved values when returning to it (#1519) [#1519](https://github.com/remoteoss/remote-flows/pull/1519)
- seed start dates in the first ten days of the month (#1531) [#1531](https://github.com/remoteoss/remote-flows/pull/1531)
- refetch employment after basic information update (#1521) [#1521](https://github.com/remoteoss/remote-flows/pull/1521)

#### Chores

- update dependency lucide-react to v1.52.0 (#1227) [#1227](https://github.com/remoteoss/remote-flows/pull/1227)
- update dependency @vitejs/plugin-react to v6.1.2 (#1528) [#1528](https://github.com/remoteoss/remote-flows/pull/1528)
- update dependency dompurify to v3.4.16 [security] (#1445) [#1445](https://github.com/remoteoss/remote-flows/pull/1445)
- update dependency @tanstack/react-query to v5.104.1 (#1414) [#1414](https://github.com/remoteoss/remote-flows/pull/1414)
- update contract details schema canary report (#1536) [#1536](https://github.com/remoteoss/remote-flows/pull/1536)
- update react monorepo to v19.3.0 (#1237) [#1237](https://github.com/remoteoss/remote-flows/pull/1237)
- update dependency html-react-parser to v6.1.8 (#1362) [#1362](https://github.com/remoteoss/remote-flows/pull/1362)
- update dependency dotenv to v18.0.5 (#1537) [#1537](https://github.com/remoteoss/remote-flows/pull/1537)
- update vitest monorepo to v5.0.3 (#1539) [#1539](https://github.com/remoteoss/remote-flows/pull/1539)
- update dependency filesize to v11.0.25 (#1538) [#1538](https://github.com/remoteoss/remote-flows/pull/1538)
- update dependency chalk to v6.0.1 (#1532) [#1532](https://github.com/remoteoss/remote-flows/pull/1532)
- update dependency jsdom to v30.1.2 (#1392) [#1392](https://github.com/remoteoss/remote-flows/pull/1392)

## 1.62.0

### Minor Changes

#### Features

- show job title eligibility statements for maybe and not eligible roles (#1508) [#1508](https://github.com/remoteoss/remote-flows/pull/1508)
- add a contract details schema canary (#1481) [#1481](https://github.com/remoteoss/remote-flows/pull/1481)

#### Fixes

- open job_title_review read-only (#1502) [#1502](https://github.com/remoteoss/remote-flows/pull/1502)
- cache the proxy's OAuth tokens until they expire (#1494) [#1494](https://github.com/remoteoss/remote-flows/pull/1494)

#### Chores

- bump CAN contract_details schema version to 7 (#1506) [#1506](https://github.com/remoteoss/remote-flows/pull/1506)
- bump IND contract_details schema version to 6 (#1505) [#1505](https://github.com/remoteoss/remote-flows/pull/1505)
- bump USA contract_details schema version to 8 (#1504) [#1504](https://github.com/remoteoss/remote-flows/pull/1504)
- bump PHL contract_details schema version to 6 (#1503) [#1503](https://github.com/remoteoss/remote-flows/pull/1503)
- require braces on every control statement (#1490) [#1490](https://github.com/remoteoss/remote-flows/pull/1490)
- group changelog entries by commit type (#1500) [#1500](https://github.com/remoteoss/remote-flows/pull/1500)
- share the form build and validation outside React (#1480) [#1480](https://github.com/remoteoss/remote-flows/pull/1480)
- run the contract details canary nightly and on PRs (#1493) [#1493](https://github.com/remoteoss/remote-flows/pull/1493)
- update contract details schema canary report (#1509) [#1509](https://github.com/remoteoss/remote-flows/pull/1509)

## 1.61.0

### Minor Changes

#### Features

- wire onBlur events to job title eligibility check (#1406) [#1406](https://github.com/remoteoss/remote-flows/pull/1406)
- hide employer_acknowledges_risk by default (#1463) [#1463](https://github.com/remoteoss/remote-flows/pull/1463)
- pre-fill resumed tax steps from the employee's saved answers (#1498) [#1498](https://github.com/remoteoss/remote-flows/pull/1498)

#### Fixes

- stop requesting onboarding steps before the employment id is set (#1474) [#1474](https://github.com/remoteoss/remote-flows/pull/1474)
- pre-fill resumed steps from the employee's saved data (#1476) [#1476](https://github.com/remoteoss/remote-flows/pull/1476)
- disable submit while the job title eligibility check runs (#1413) [#1413](https://github.com/remoteoss/remote-flows/pull/1413)

#### Docs

- keep public JSDoc short and written for its real caller (#1488) [#1488](https://github.com/remoteoss/remote-flows/pull/1488)

#### Chores

- only surface failures in Playwright CI output (#1485) [#1485](https://github.com/remoteoss/remote-flows/pull/1485)
- bump GBR contract_details schema version to 6 (#1478) [#1478](https://github.com/remoteoss/remote-flows/pull/1478)
- cover the China annual gross salary conversion on contract details (#1473) [#1473](https://github.com/remoteoss/remote-flows/pull/1473)

## 1.60.0

### Minor Changes

#### Fixes

- show errors inside untouched fieldsets (#1464) [#1464](https://github.com/remoteoss/remote-flows/pull/1464)
- un-deprecate useCostCalculatorContext (#1467) [#1467](https://github.com/remoteoss/remote-flows/pull/1467)

#### Docs

- bump CHN contract_details schema version to 8 (#1462) [#1462](https://github.com/remoteoss/remote-flows/pull/1462)

#### Chores

- set type="button" on default trigger button (#1472) [#1472](https://github.com/remoteoss/remote-flows/pull/1472)
- remove BLR, KGZ, KHM and MNG from onboarding country lists (#1468) [#1468](https://github.com/remoteoss/remote-flows/pull/1468)
- fill schema contract details (#1466) [#1466](https://github.com/remoteoss/remote-flows/pull/1466)
- ban faked API responses in e2e specs (#1451) [#1451](https://github.com/remoteoss/remote-flows/pull/1451)

## 1.59.1

### Patch Changes

#### Fixes

- sign a contract document against the sandbox (#1450) [#1450](https://github.com/remoteoss/remote-flows/pull/1450)
- stable pricing plan schema (#1457) [#1457](https://github.com/remoteoss/remote-flows/pull/1457)

#### Chores

- declare lodash and @remoteoss/json-schema-form explicitly (#1454) [#1454](https://github.com/remoteoss/remote-flows/pull/1454)
- extract seed-onboarding's schema filler and pick holiday-free start dates (#1423) [#1423](https://github.com/remoteoss/remote-flows/pull/1423)
- add verify-sandbox-deployed-app skill (#1379) [#1379](https://github.com/remoteoss/remote-flows/pull/1379)

## 1.59.0

### Minor Changes

#### Features

- preview the contract document and render the signature form (#1374) [#1374](https://github.com/remoteoss/remote-flows/pull/1374)
- sign the contract document (#1438) [#1438](https://github.com/remoteoss/remote-flows/pull/1438)

#### Fixes

- don't offer invoice schedules for Contractor of Record (#1436) [#1436](https://github.com/remoteoss/remote-flows/pull/1436)
- use the API token's company in onboarding specs (#1437) [#1437](https://github.com/remoteoss/remote-flows/pull/1437)
- stop stripping the required `name` field from personal details (#1441) [#1441](https://github.com/remoteoss/remote-flows/pull/1441)
- add useHeadlessForm and move contract details and basic information onto it (#1433) [#1433](https://github.com/remoteoss/remote-flows/pull/1433)
- enforce useHeadlessForm over direct createHeadlessForm imports (#1439) [#1439](https://github.com/remoteoss/remote-flows/pull/1439)
- keep plan options on validate (#1446) [#1446](https://github.com/remoteoss/remote-flows/pull/1446)
- keep select options on validate (#1447) [#1447](https://github.com/remoteoss/remote-flows/pull/1447)

#### Chores

- sync COUNTRY_CONTRACT_VERSIONS with backend (#1435) [#1435](https://github.com/remoteoss/remote-flows/pull/1435)

## 1.58.0

### Minor Changes

#### Features

- block invite while employment is in job_title_review (#1403) [#1403](https://github.com/remoteoss/remote-flows/pull/1403)
- add job_title_eligibility feature flag (#1401) [#1401](https://github.com/remoteoss/remote-flows/pull/1401)

#### Fixes

- skip legacy contract details schema fetch for jsf v1 countries (#1419) [#1419](https://github.com/remoteoss/remote-flows/pull/1419)
- restore per-file ./flows/* subpath modules (#1431) [#1431](https://github.com/remoteoss/remote-flows/pull/1431)
- restore money conversion in createHeadlessForm when options are passed (#1429) [#1429](https://github.com/remoteoss/remote-flows/pull/1429)
- cover onboarding a Portugal employee through the jsf v0 contract details path (#1421) [#1421](https://github.com/remoteoss/remote-flows/pull/1421)

#### Chores

- surface the inline-comment convention in CLAUDE.md (#1405) [#1405](https://github.com/remoteoss/remote-flows/pull/1405)
- document import order convention (#1404) [#1404](https://github.com/remoteoss/remote-flows/pull/1404)
- update dependency @remoteoss/remote-json-schema-form-kit to v1.1.2 (#1409) [#1409](https://github.com/remoteoss/remote-flows/pull/1409)
- ignore CLAUDE.local.md (#1400) [#1400](https://github.com/remoteoss/remote-flows/pull/1400)
- update dependency dotenv to v18.0.1 (#1410) [#1410](https://github.com/remoteoss/remote-flows/pull/1410)
- update dependency tsx to v4.23.15 (#1411) [#1411](https://github.com/remoteoss/remote-flows/pull/1411)
- fail CI on deprecated API usage (#1418) [#1418](https://github.com/remoteoss/remote-flows/pull/1418)
- skip browser auth callback when proxy is passed (#1416) [#1416](https://github.com/remoteoss/remote-flows/pull/1416)
- combine seed-onboarding PRs and port to TypeScript (#1393) [#1393](https://github.com/remoteoss/remote-flows/pull/1393)

## 1.57.0

### Minor Changes

#### Features

- render the contract details and create the contract document (#1329) [#1329](https://github.com/remoteoss/remote-flows/pull/1329)

#### Fixes

- fix CBA categories fieldset in contract details (#1366) [#1366](https://github.com/remoteoss/remote-flows/pull/1366)

#### Docs

- add Germany onboarding flow through Contract Details (#1345) [#1345](https://github.com/remoteoss/remote-flows/pull/1345)
- extend Germany onboarding flow through Contract Details (#1347) [#1347](https://github.com/remoteoss/remote-flows/pull/1347)
- bump DEU contract_details schema version to 7 (#1356) [#1356](https://github.com/remoteoss/remote-flows/pull/1356)
- bump ESP onboarding contract_details schema to v5 (#1365) [#1365](https://github.com/remoteoss/remote-flows/pull/1365)
- fill onboarding Benefits step dynamically (#1361) [#1361](https://github.com/remoteoss/remote-flows/pull/1361)
- gate onboarding steps on save responses, set timeouts globally (#1381) [#1381](https://github.com/remoteoss/remote-flows/pull/1381)
- extract onboarding json-schema versioning into its own file (#1386) [#1386](https://github.com/remoteoss/remote-flows/pull/1386)
- extend Germany onboarding flow through Pre-Onboarding Requirements (#1370) [#1370](https://github.com/remoteoss/remote-flows/pull/1370)
- seed onboarding directly against a gateway env (#1371) [#1371](https://github.com/remoteoss/remote-flows/pull/1371)
- upload playwright-report from example/'s working directory (#1349) [#1349](https://github.com/remoteoss/remote-flows/pull/1349)
- allow remote tarball fetches during artifact updates (#1346) [#1346](https://github.com/remoteoss/remote-flows/pull/1346)
- disable lifecycle scripts during artifact updates (#1341) [#1341](https://github.com/remoteoss/remote-flows/pull/1341)
- send checkbox const value, not [true], in seed-onboarding (#1389) [#1389](https://github.com/remoteoss/remote-flows/pull/1389)

#### Chores

- update dependency dotenv to v18 (#1399) [#1399](https://github.com/remoteoss/remote-flows/pull/1399)
- fix native config-loader compatibility warnings (#1338) [#1338](https://github.com/remoteoss/remote-flows/pull/1338)
- add PR description template (#1342) [#1342](https://github.com/remoteoss/remote-flows/pull/1342)
- add pr-review skill (#1343) [#1343](https://github.com/remoteoss/remote-flows/pull/1343)
- add embedded-integration country importance tiers (#1348) [#1348](https://github.com/remoteoss/remote-flows/pull/1348)
- run PR checks on stacked PRs too (#1355) [#1355](https://github.com/remoteoss/remote-flows/pull/1355)
- update dependency jsdom to v30.0.1 (#1340) [#1340](https://github.com/remoteoss/remote-flows/pull/1340)
- update dependency filesize to v11.0.24 (#1339) [#1339](https://github.com/remoteoss/remote-flows/pull/1339)
- update vitest monorepo to v5.0.1 (#1357) [#1357](https://github.com/remoteoss/remote-flows/pull/1357)
- update dependency dompurify to v3.4.15 (#1358) [#1358](https://github.com/remoteoss/remote-flows/pull/1358)
- replace clsx + tailwind-merge with shadcn-ui/cn (#1359) [#1359](https://github.com/remoteoss/remote-flows/pull/1359)
- update dependency @vitejs/plugin-react to v6.1.1 (#1372) [#1372](https://github.com/remoteoss/remote-flows/pull/1372)
- update dependency @playwright/test to v1.63.0 (#1363) [#1363](https://github.com/remoteoss/remote-flows/pull/1363)
- update dependency oxfmt to v0.68.0 (#1373) [#1373](https://github.com/remoteoss/remote-flows/pull/1373)
- update dependency oxlint to v1.83.0 (#1375) [#1375](https://github.com/remoteoss/remote-flows/pull/1375)
- update dependency vite to v8.3.0 (#1376) [#1376](https://github.com/remoteoss/remote-flows/pull/1376)
- update dependency @tanstack/react-query to v5.103.0 (#1378) [#1378](https://github.com/remoteoss/remote-flows/pull/1378)
- update dependency axios to v1.20.0 (#1383) [#1383](https://github.com/remoteoss/remote-flows/pull/1383)
- update dependency zod to v4.6.5 (#1384) [#1384](https://github.com/remoteoss/remote-flows/pull/1384)
- update actions/cache action to v6 (#1388) [#1388](https://github.com/remoteoss/remote-flows/pull/1388)
- update dependency chalk to v6 (#1387) [#1387](https://github.com/remoteoss/remote-flows/pull/1387)
- update actions/setup-node action to v7 (#1390) [#1390](https://github.com/remoteoss/remote-flows/pull/1390)
- update dependency @tanstack/react-query to v5.103.1 (#1391) [#1391](https://github.com/remoteoss/remote-flows/pull/1391)
- update @hey-api/openapi-ts and regenerate client (TS7-compatible) (#1367) [#1367](https://github.com/remoteoss/remote-flows/pull/1367)
- add rule to catch unnecessary/excessive comments (#1369) [#1369](https://github.com/remoteoss/remote-flows/pull/1369)
- smoke-test that npm run openapi-ts still works on dependency bumps (#1368) [#1368](https://github.com/remoteoss/remote-flows/pull/1368)
- update actions/setup-node action to v7 (#1398) [#1398](https://github.com/remoteoss/remote-flows/pull/1398)
- rename vite config to .mts to silence native config loader warning (#1394) [#1394](https://github.com/remoteoss/remote-flows/pull/1394)

## 1.56.0

### Minor Changes

- migrate to typescript v7 && tsdown (#1325) [#1325](https://github.com/remoteoss/remote-flows/pull/1325)

## 1.55.0

### Minor Changes

#### Features

- take an employmentId and load the contractor (#1327) [#1327](https://github.com/remoteoss/remote-flows/pull/1327)

#### Fixes

- emit a string from the default country field for single-valued schemas (#1333) [#1333](https://github.com/remoteoss/remote-flows/pull/1333)
- use the user token for address_details when employment_id is set (PBYR-4836) (#1334) [#1334](https://github.com/remoteoss/remote-flows/pull/1334)

#### Chores

- upgrade vitest to v5 (#1324) [#1324](https://github.com/remoteoss/remote-flows/pull/1324)
- add docs about the architecture (#1322) [#1322](https://github.com/remoteoss/remote-flows/pull/1322)
- update country contract schema versions and add Italy onboarding step (#1331) [#1331](https://github.com/remoteoss/remote-flows/pull/1331)
- add seed:onboarding npm script to CLAUDE.md commands (#1330) [#1330](https://github.com/remoteoss/remote-flows/pull/1330)
- bump @remoteoss/remote-json-schema-form-kit to 1.1.1 (#1332) [#1332](https://github.com/remoteoss/remote-flows/pull/1332)

## 1.54.0

### Minor Changes

#### Features

- support partnerExternalId (#1326) [#1326](https://github.com/remoteoss/remote-flows/pull/1326)

#### Chores

- update dependency tsx to v4.23.13 (#1276) [#1276](https://github.com/remoteoss/remote-flows/pull/1276)

## 1.53.0

### Minor Changes

#### Features

- add edit dialog (#1304) [#1304](https://github.com/remoteoss/remote-flows/pull/1304)
- extract-weekly-hours utility (#1305) [#1305](https://github.com/remoteoss/remote-flows/pull/1305)
- refactor daily schedule api (#1306) [#1306](https://github.com/remoteoss/remote-flows/pull/1306)
- fix validation bug (#1314) [#1314](https://github.com/remoteoss/remote-flows/pull/1314)
- discard unsaved edits when the edit dialog closes (#1313) [#1313](https://github.com/remoteoss/remote-flows/pull/1313)
- replace formBag with headless editBag API (#1317) [#1317](https://github.com/remoteoss/remote-flows/pull/1317)
- scaffold the standalone ContractDocument flow (#1319) [#1319](https://github.com/remoteoss/remote-flows/pull/1319)
- support partnerExternalId on Onboarding flow (#1320) [#1320](https://github.com/remoteoss/remote-flows/pull/1320)
- export public API and add custom example (#1318) [#1318](https://github.com/remoteoss/remote-flows/pull/1318)

#### Chores

- close radiogroup re-query race in fillRadio helper (#1312) [#1312](https://github.com/remoteoss/remote-flows/pull/1312)
- API-first onboarding seed script (#1303) [#1303](https://github.com/remoteoss/remote-flows/pull/1303)
- run the select country step on the jsf v1 engine (#1310) [#1310](https://github.com/remoteoss/remote-flows/pull/1310)

## 1.52.0

### Minor Changes

#### Features

- silence expected FIELD_TO_CHANGE_NOT_FOUND, hide dev warnings from consumers (#1299) [#1299](https://github.com/remoteoss/remote-flows/pull/1299)
- add daily schedule summary days/hours (#1301) [#1301](https://github.com/remoteoss/remote-flows/pull/1301)
- add error component for daily schedule (#1302) [#1302](https://github.com/remoteoss/remote-flows/pull/1302)

## 1.51.0

### Minor Changes

#### Features

- release one step invoice schedule
- add feature flag and system to modify a fieldset (#1296) [#1296](https://github.com/remoteoss/remote-flows/pull/1296)

#### Chores

- add worktree creation helper and skill (#1284) [#1284](https://github.com/remoteoss/remote-flows/pull/1284)
- persist JSON Schema Playground selection in URL (#1285) [#1285](https://github.com/remoteoss/remote-flows/pull/1285)
- assign each worktree a distinct example dev server port (#1287) [#1287](https://github.com/remoteoss/remote-flows/pull/1287)
- wire germany-contract-details schema into JsonSchemaPlayground (#1286) [#1286](https://github.com/remoteoss/remote-flows/pull/1286)
- upgrade remote-json-schema-form-kit to 1.0.1
- keep the static schemas on the jsf v0 engine
- tolerate the job-title questions being on or off
- reuse Express server for Vite HMR websocket (#1297) [#1297](https://github.com/remoteoss/remote-flows/pull/1297)
- close race in OnboardingInvite reserve-status test (#1298) [#1298](https://github.com/remoteoss/remote-flows/pull/1298)

## 1.50.0

### Minor Changes

#### Features

- add a standalone create-invoice-schedule flow (#1275) [#1275](https://github.com/remoteoss/remote-flows/pull/1275)
- render the invoice preview PDF in a drawer (#1273) [#1273](https://github.com/remoteoss/remote-flows/pull/1273)

#### Fixes

- skip the initial ILA signature email (#1278) [#1278](https://github.com/remoteoss/remote-flows/pull/1278)

#### Chores

- move Termination, ContractorOnboarding and CreateCompany static schemas to v1 (#1271) [#1271](https://github.com/remoteoss/remote-flows/pull/1278)
- update testing-library monorepo (#1274) [#1274](https://github.com/remoteoss/remote-flows/pull/1274)
- enforce conventional commit format on PR titles (#1279) [#1279](https://github.com/remoteoss/remote-flows/pull/1279)

## 1.49.1

### Patch Changes

#### Fixes

- fix contract details validation by using the new way to validate/render fields (#1268) [#1268](https://github.com/remoteoss/remote-flows/pull/1268)
- set multiple to false explicitely to avoid multiple files (#1267) [#1267](https://github.com/remoteoss/remote-flows/pull/1267)

## 1.49.0

### Minor Changes

#### Features

- build intermeddiate step (#1249) [#1249](https://github.com/remoteoss/remote-flows/pull/1249)
- build next step to put the form in (#1252) [#1252](https://github.com/remoteoss/remote-flows/pull/1252)
- render form (#1253) [#1253](https://github.com/remoteoss/remote-flows/pull/1253)
- edit a previous scheduled invoice (#1254) [#1254](https://github.com/remoteoss/remote-flows/pull/1254)
- prefill selection (#1257) [#1257](https://github.com/remoteoss/remote-flows/pull/1257)
- add tests about scheduling an invoice (#1261) [#1261](https://github.com/remoteoss/remote-flows/pull/1261)
- Add customization support for ZendeskTriggerButton component (#1262) [#1262](https://github.com/remoteoss/remote-flows/pull/1262)

#### Fixes

- fix prefill contract origin (#1258) [#1258](https://github.com/remoteoss/remote-flows/pull/1258)

#### Docs

- extract contract details schema hook to common/api (#1245) [#1245](https://github.com/remoteoss/remote-flows/pull/1245)
- tentative flaky fix (#1248) [#1248](https://github.com/remoteoss/remote-flows/pull/1248)
- change e2e config to avoid flaky installs (#1256) [#1256](https://github.com/remoteoss/remote-flows/pull/1256)
- change main e2e pipeline (#1259) [#1259](https://github.com/remoteoss/remote-flows/pull/1259)

#### Chores

- setup for cloud agents (#1247) [#1247](https://github.com/remoteoss/remote-flows/pull/1247)
- add cursor rules (#1250) [#1250](https://github.com/remoteoss/remote-flows/pull/1250)
- more options example (#1260) [#1260](https://github.com/remoteoss/remote-flows/pull/1260)
- Add Cursor hooks for auto-format and validation (#1263) [#1263](https://github.com/remoteoss/remote-flows/pull/1263)
- add cursor rules for component customization patterns (#1264) [#1264](https://github.com/remoteoss/remote-flows/pull/1264)

## 1.48.0

### Minor Changes

#### Fixes

- preserve already-uploaded file references instead of re-encoding them (#1241) [#1241](https://github.com/remoteoss/remote-flows/pull/1241)

#### Docs

- add better examples on how to want partners want (#1242) [#1242](https://github.com/remoteoss/remote-flows/pull/1242)

## 1.47.1

### Patch Changes

#### Docs

- add docs about v4 (#1231) [#1231](https://github.com/remoteoss/remote-flows/pull/1231)
- fix field description (#1232) [#1232](https://github.com/remoteoss/remote-flows/pull/1232)
- fix login field jsfModify (#1239) [#1239](https://github.com/remoteoss/remote-flows/pull/1239)
- make force value a component that devs can override (#1238) [#1238](https://github.com/remoteoss/remote-flows/pull/1238)

#### Chores

- update dependency oxfmt to v0.61.0 (#1221) [#1221](https://github.com/remoteoss/remote-flows/pull/1221)
- update dependency oxlint to v1.76.0 (#1223) [#1223](https://github.com/remoteoss/remote-flows/pull/1223)
- update dependency vite to v8.1.5 (#1225) [#1225](https://github.com/remoteoss/remote-flows/pull/1225)
- update dependency tsx to v4.23.1 (#1224) [#1224](https://github.com/remoteoss/remote-flows/pull/1224)
- update dependency axios to v1.19.0
- update schneegans/dynamic-badges-action action to v1.9.0 (#1229) [#1229](https://github.com/remoteoss/remote-flows/pull/1229)
- update dependency @playwright/test to v1.62.1 (#1233) [#1233](https://github.com/remoteoss/remote-flows/pull/1233)
- update dependency dompurify to v3.4.13 [security] (#1234) [#1234](https://github.com/remoteoss/remote-flows/pull/1234)
- update dependency @vitejs/plugin-react to v6.0.5 (#1235) [#1235](https://github.com/remoteoss/remote-flows/pull/1235)
- update dependency tsx to v4.23.5 (#1236) [#1236](https://github.com/remoteoss/remote-flows/pull/1236)

## 1.47.0

### Minor Changes

#### Features

- make employment readonly when shouldFreezeEmploymentData is true (#1213) [#1213](https://github.com/remoteoss/remote-flows/pull/1213)

#### Fixes

- add explicit waits for datepicker calendar popup in e2e tests (#1214) [#1214](https://github.com/remoteoss/remote-flows/pull/1214)

#### Docs

- replace endpoint (#1210) [#1210](https://github.com/remoteoss/remote-flows/pull/1210)
- add test to make sure submission keeps working (#1206) [#1206](https://github.com/remoteoss/remote-flows/pull/1206)
- add contract details changelog (#1215) [#1215](https://github.com/remoteoss/remote-flows/pull/1215)

#### Chores

- remove build files (#1211) [#1211](https://github.com/remoteoss/remote-flows/pull/1211)
- update dependency html-react-parser to v6.1.5 (#1197) [#1197](https://github.com/remoteoss/remote-flows/pull/1197)
- update dependency @tanstack/react-query to v5.101.4 (#1196) [#1196](https://github.com/remoteoss/remote-flows/pull/1196)
- update dependency @arethetypeswrong/cli to v0.18.5 (#1128) [#1128](https://github.com/remoteoss/remote-flows/pull/1128)
- update dependency @vitejs/plugin-react to v6.0.4 (#1217) [#1217](https://github.com/remoteoss/remote-flows/pull/1217)
- update dependency postcss to v8.5.23 [security] (#1216) [#1216](https://github.com/remoteoss/remote-flows/pull/1216)
- update dependency @remoteoss/remote-json-schema-form-kit to v0.0.23 (#1218) [#1218](https://github.com/remoteoss/remote-flows/pull/1218)
- update dependency @playwright/test to v1.62.0 (#1219) [#1219](https://github.com/remoteoss/remote-flows/pull/1219)

## 1.46.0

### Minor Changes

#### Features

- split description, help center and conversion toggle into separate slots, behind the `split_salary_description` feature flag on `OnboardingFlow` and `CostCalculatorFlow` (#1209) [#1209](https://github.com/remoteoss/remote-flows/pull/1209)

#### Docs

- share the cost calculator feature flags in a general constant in the example app (#1209) [#1209](https://github.com/remoteoss/remote-flows/pull/1209)

## 1.45.0

### Minor Changes

#### Features

- Italy APL and France SAS applies new contract details architecture (#1199, #1203) [#1199](https://github.com/remoteoss/remote-flows/pull/1199) [#1203](https://github.com/remoteoss/remote-flows/pull/1203)

#### Fixes

- always call the latest checkFieldUpdates (#1198) [#1198](https://github.com/remoteoss/remote-flows/pull/1198)
- freeze basic information json schema (#1207) [#1207](https://github.com/remoteoss/remote-flows/pull/1207)
- keep invisible values when revalidating a jsf v1 form (#1203) [#1203](https://github.com/remoteoss/remote-flows/pull/1203)

#### Docs

- fix france arch problems only on playground (#1195) [#1195](https://github.com/remoteoss/remote-flows/pull/1195)
- add configurable schemas option with Italy APL example to the playground (#1190) [#1190](https://github.com/remoteoss/remote-flows/pull/1190)
- add sandbox payment approval (#1200) [#1200](https://github.com/remoteoss/remote-flows/pull/1200)
- example app demo for employee self-onboarding flow (PBYR-4044) (#1201) [#1201](https://github.com/remoteoss/remote-flows/pull/1201)
- render help center link on text, select, tel, time and file fields
- example app demo for admin onboarding flow (PBYR-4044) (#1171) [#1171](https://github.com/remoteoss/remote-flows/pull/1171)
- add some tests for FRA (#1205) [#1205](https://github.com/remoteoss/remote-flows/pull/1205)
- converge employee onboarding on a single RemoteFlows provider (PBYR-4044) (#1204) [#1204](https://github.com/remoteoss/remote-flows/pull/1204)

#### Chores

- update actions/checkout digest to 3d3c42e
- update dependency postcss to v8.5.18 [security] (#1191) [#1191](https://github.com/remoteoss/remote-flows/pull/1191)
- update dependency @playwright/test to v1.61.1 (#1192) [#1192](https://github.com/remoteoss/remote-flows/pull/1192)
- update vitest monorepo to v4.1.10 (#1194) [#1194](https://github.com/remoteoss/remote-flows/pull/1194)
- update dependency filesize to v11.0.22 (#1193) [#1193](https://github.com/remoteoss/remote-flows/pull/1193)
- update actions/setup-node digest to 2499707 (#1186) [#1186](https://github.com/remoteoss/remote-flows/pull/1186)

## 1.44.0

### Minor Changes

### Internal Features

- Playground for json schemas (#1176) [#1176](https://github.com/remoteoss/remote-flows/pull/1176)
- fix conditionals and fieldsets (#1177) [#1177](https://github.com/remoteoss/remote-flows/pull/1177)
- Add initial values to playground (#1180) [#1180](https://github.com/remoteoss/remote-flows/pull/1180)

### Fixes

- update dependency dompurify to v3.4.12 [security]
- fix conditionals by using inputType (#1175) [#1175](https://github.com/remoteoss/remote-flows/pull/1175)
- fix the step when devs skip country (#1184) [#1184](https://github.com/remoteoss/remote-flows/pull/1184)

## 1.43.0

### Minor Changes

#### Features

- refactor preonboarding requirements (#1170) [#1170](https://github.com/remoteoss/remote-flows/pull/1170)
- PayrollAdminOnboarding flow — mutations, schemas, and step components (PBYR-4044) (#1142) [#1142](https://github.com/remoteoss/remote-flows/pull/1142)
- PayrollEmployeeOnboarding flow — core steps, tax state machine, and tests (PBYR-4044) (#1168) [#1168](https://github.com/remoteoss/remote-flows/pull/1168)
- merge initialValues with saved step values in admin steps (#1172) [#1172](https://github.com/remoteoss/remote-flows/pull/1172)

## 1.42.2

### Patch Changes

#### Fixes

- rely on new property (#1166) [#1166](https://github.com/remoteoss/remote-flows/pull/1166)
- radio labels can come with html (#1164) [#1164](https://github.com/remoteoss/remote-flows/pull/1164)
- avoid refetching data on window focus (#1165) [#1165](https://github.com/remoteoss/remote-flows/pull/1165)

## 1.42.1

### Patch Changes

#### Fixes

- Fix steps order bug (eligibility questionnaire should be the next step after selecting pricing plan) [#1147](https://github.com/remoteoss/remote-flows/pull/1147)
- ContractOriginStep titles and options are now overridable by jsModify (see example here : https://github.com/remoteoss/remote-flows/blob/fa252eaa6ae065590bf00cacdf06debc70f516b1/example/src/ContractorOnboarding.tsx#L651-L671) [#1148](https://github.com/remoteoss/remote-flows/pull/1148)

#### Chores

- datepicker dropdown navigation + JSF logging + build heap (#1134) [#1134](https://github.com/remoteoss/remote-flows/pull/1134)

## 1.42.0

### Minor Changes

#### Features

- Onboarding contractor without contract [#1139] (https://github.com/remoteoss/remote-flows/pull/1139)

#### Fixes

- SDK can handle "active" status and redirect to Review step [#1135] (https://github.com/remoteoss/remote-flows/pull/1135)

#### Chores

- update lucide monorepo
- update actions/cache digest to caa2961
- setup nightly e2e (#1121) [#1121](https://github.com/remoteoss/remote-flows/pull/1121)
- upgrade v3 uk (#1116) [#1116](https://github.com/remoteoss/remote-flows/pull/1116)
- update dependency oxfmt to v0.56.0
- build the app and deploy it to vercel (#1123) [#1123](https://github.com/remoteoss/remote-flows/pull/1123)
- add GBR contract details v3 schema upgrade docs
- remove since/enforced metadata from GBR v3 docs

## 1.41.1

### Patch Changes

#### Fixes

- fix sandbox bug when request fails (#1117) [#1117](https://github.com/remoteoss/remote-flows/pull/1117)

#### Chores

- update actions/checkout action to v7 (#1113) [#1113](https://github.com/remoteoss/remote-flows/pull/1113)

## 1.41.0

### Minor Changes

#### Features

- Expose company open tasks flags on contractor onboarding review step [#1111](https://github.com/remoteoss/remote-flows/pull/1111)

## 1.40.1

### Patch Changes

- update dependency oxfmt to v0.54.0 (#1056) [#1056](https://github.com/remoteoss/remote-flows/pull/1056)
- update dependency tsx to v4.22.4 (#1059) [#1059](https://github.com/remoteoss/remote-flows/pull/1059)
- update dependency dompurify to v3.4.11 [security] (#1091) [#1091](https://github.com/remoteoss/remote-flows/pull/1091)
- update oxlint monorepo to v1.69.0 (#1057) [#1057](https://github.com/remoteoss/remote-flows/pull/1057)
- update react monorepo to v19.2.17 (#1093) [#1093](https://github.com/remoteoss/remote-flows/pull/1093)
- update tanstack-query monorepo to v5.101.0 (#1053) [#1053](https://github.com/remoteoss/remote-flows/pull/1053)
- update dependency @arethetypeswrong/cli to v0.18.3 (#1092) [#1092](https://github.com/remoteoss/remote-flows/pull/1092)
- update vitest monorepo to v4.1.8 (#1052) [#1052](https://github.com/remoteoss/remote-flows/pull/1052)
- update dependency @remoteoss/remote-json-schema-form-kit to v0.0.15 (#1094) [#1094](https://github.com/remoteoss/remote-flows/pull/1094)
- update radix-ui-primitives monorepo (#1096) [#1096](https://github.com/remoteoss/remote-flows/pull/1096)
- update dependency html-react-parser to v6.1.3 (#1095) [#1095](https://github.com/remoteoss/remote-flows/pull/1095)
- update dependency @hookform/resolvers to v5.4.0 (#1097) [#1097](https://github.com/remoteoss/remote-flows/pull/1097)
- update dependency axios to v1.17.0 (#1098) [#1098](https://github.com/remoteoss/remote-flows/pull/1098)
- update dependency axios to v1.18.0 (#1102) [#1102](https://github.com/remoteoss/remote-flows/pull/1102)
- add time demo (#1103) [#1103](https://github.com/remoteoss/remote-flows/pull/1103)
- fix punctuation (#1104) [#1104](https://github.com/remoteoss/remote-flows/pull/1104)
- update vitest monorepo to v4.1.9 (#1105) [#1105](https://github.com/remoteoss/remote-flows/pull/1105)
- update dependency oxfmt to v0.55.0 (#1107) [#1107](https://github.com/remoteoss/remote-flows/pull/1107)
- update playwright monorepo to v1.61.0 (#1106) [#1106](https://github.com/remoteoss/remote-flows/pull/1106)
- update oxlint monorepo (#1109) [#1109](https://github.com/remoteoss/remote-flows/pull/1109)

## 1.40.0

### Minor Changes

#### Features

- Add employment agreement content modal (#1088) [#1088](https://github.com/remoteoss/remote-flows/pull/1088)

#### Chores

- add demo tel implementation (#1089) [#1089](https://github.com/remoteoss/remote-flows/pull/1089)

## 1.39.0

### Minor Changes

#### Features

- add dummy logic to show the preview employment step (#1073) [#1073](https://github.com/remoteoss/remote-flows/pull/1073)
- preview the pdf and download it (#1085) [#1085](https://github.com/remoteoss/remote-flows/pull/1085)

#### Fixes

- rely on secure properties && add fallbacks (#1086) [#1086](https://github.com/remoteoss/remote-flows/pull/1086)

#### Chores

- update dependency vite to v8.0.16 [security] (#1083) [#1083](https://github.com/remoteoss/remote-flows/pull/1083)
- update dependency dompurify to v3.4.9 [security] (#1084) [#1084](https://github.com/remoteoss/remote-flows/pull/1084)

## 1.38.0

### Minor Changes

#### Refactors

- Change default title when using Cost Calculator stand alone https://github.com/remoteoss/remote-flows/pull/1081

#### Fixes

- handle array-wrapped AI validation error from backend https://github.com/remoteoss/remote-flows/pull/1079

#### CI

- add standalone cost calculator Vercel deployment (ADP) https://github.com/remoteoss/remote-flows/pull/1075

## 1.37.0

### Minor Changes

#### Features

- add pre onboarding requirements block (#1064) [#1064](https://github.com/remoteoss/remote-flows/pull/1064)

#### Fixes

- handle empty pricing plans (#1069) [#1069](https://github.com/remoteoss/remote-flows/pull/1069)

#### Refactors

- migrate to v2 engagement agreement endpoints (#1070) [#1070](https://github.com/remoteoss/remote-flows/pull/1070)

## 1.36.1

### Patch Changes

#### Fixes

- fix state to avoid having the AI endpoint response getting resubmitted (#1066) [#1066](https://github.com/remoteoss/remote-flows/pull/1066)
- fix error when selecting regions or sub-regions [#1065]https://github.com/remoteoss/remote-flows/pull/1065

#### Chores

- update CHANGELOG.md (#1063) [#1063](https://github.com/remoteoss/remote-flows/pull/1063)
- fix onboarding e2e tests with new JSON schema [#1067]https://github.com/remoteoss/remote-flows/pull/1067

## 1.36.0

### Minor Changes

#### Features

- add time field input (#1046) [#1046](https://github.com/remoteoss/remote-flows/pull/1046)

#### Chores

- add e2e tests for onboarding (#1010) [#1010](https://github.com/remoteoss/remote-flows/pull/1010)
- update dependency vite to v8.0.13 (#1036) [#1036](https://github.com/remoteoss/remote-flows/pull/1036)
- update dependency lucide-react to v1.16.0 (#983) [#983](https://github.com/remoteoss/remote-flows/pull/983)
- update dependency @types/jsdom to v28.0.3 (#1047) [#1047](https://github.com/remoteoss/remote-flows/pull/1047)
- update dependency dompurify to v3.4.5 (#1023) [#1023](https://github.com/remoteoss/remote-flows/pull/1023)
- update dependency html-react-parser to v6.1.1 (#1029) [#1029](https://github.com/remoteoss/remote-flows/pull/1029)
- update dependency react-day-picker to v8.10.2 (#1024) [#1024](https://github.com/remoteoss/remote-flows/pull/1024)
- update dependency @types/node to v24.12.4 (#1048) [#1048](https://github.com/remoteoss/remote-flows/pull/1048)
- update dependency postcss to v8.5.14 (#988) [#988](https://github.com/remoteoss/remote-flows/pull/988)
- update dependency axios to v1.16.1 (#1054) [#1054](https://github.com/remoteoss/remote-flows/pull/1054)
- update dependency @vitejs/plugin-react to v6.0.2 (#1050) [#1050](https://github.com/remoteoss/remote-flows/pull/1050)
- update dependency msw to v2.14.6 (#1051) [#1051](https://github.com/remoteoss/remote-flows/pull/1051)
- update dependency @playwright/test to v1.60.0 (#1055) [#1055](https://github.com/remoteoss/remote-flows/pull/1055)
- update dependency @remoteoss/remote-json-schema-form-kit to v0.14.0 (#1060) [#1060](https://github.com/remoteoss/remote-flows/pull/1060)

## 1.35.0

### Minor Changes

#### Features

- add employer of record information for pricingPlanDetails (#1043) [#1043](https://github.com/remoteoss/remote-flows/pull/1043)

#### Fixes

- strip html tags for meta.fields (#1044) [#1044](https://github.com/remoteoss/remote-flows/pull/1044)
- fix maxDate for contractor of record (#1042) [#1042](https://github.com/remoteoss/remote-flows/pull/1042)

#### Chores

- update remote-json-schema-form-kit to v0.0.12

## 1.34.0

### Minor Changes

#### Features

- if status is initiated move the user to review step (#1003) [#1003](https://github.com/remoteoss/remote-flows/pull/1003)

#### Fixes

- fix computed values on Germany form (#1032) [#1032](https://github.com/remoteoss/remote-flows/pull/1032)

## 1.33.2

### Patch Changes

#### Fixes

- handle empty contractor subscriptions (#1016) [#1016](https://github.com/remoteoss/remote-flows/pull/1016)
- fix disabled button state in contract-preview (#1022) [#1022](https://github.com/remoteoss/remote-flows/pull/1022)

#### Chores

- update dependency oxlint to v1.63.0 (#999) [#999](https://github.com/remoteoss/remote-flows/pull/999)
- update dependency filesize to v11.0.17 (#997) [#997](https://github.com/remoteoss/remote-flows/pull/997)
- update dependency jsdom to v29.1.1 (#989) [#989](https://github.com/remoteoss/remote-flows/pull/989)
- update dependency @tanstack/react-query to v5.100.9 (#967) [#967](https://github.com/remoteoss/remote-flows/pull/967)
- update dependency @types/node to v24.12.3 (#1020) [#1020](https://github.com/remoteoss/remote-flows/pull/1020)
- update dependency oxfmt to v0.48.0 (#998) [#998](https://github.com/remoteoss/remote-flows/pull/998)
- update dependency vite to v8.0.11 (#1021) [#1021](https://github.com/remoteoss/remote-flows/pull/1021)
- update dependency msw to v2.14.5 (#985) [#985](https://github.com/remoteoss/remote-flows/pull/985)
- update dependency axios to v1.16.0 (#1027) [#1027](https://github.com/remoteoss/remote-flows/pull/1027)
- update amondnet/vercel-action action to v42.3.0 (#1026) [#1026](https://github.com/remoteoss/remote-flows/pull/1026)
- regenerate openapi spec and fix imports (#1019) [#1019](https://github.com/remoteoss/remote-flows/pull/1019)
- add openapi-ts:local script for local API development (#1025) [#1025](https://github.com/remoteoss/remote-flows/pull/1025)

## 1.33.1

### Patch Changes

#### Fixes

- handle not nested errors (#1012) [#1012](https://github.com/remoteoss/remote-flows/pull/1012)
- fix arabia saudi non-national submission (#1017) [#1017](https://github.com/remoteoss/remote-flows/pull/1017)
- fix eor card appear when subscriptions returned by BE is less than 3 (#1015) [#1015](https://github.com/remoteoss/remote-flows/pull/1015)

#### Chores

- migrate to oxlint comments (#1008) [#1008](https://github.com/remoteoss/remote-flows/pull/1008)
- remove stale prettier files (#1007) [#1007](https://github.com/remoteoss/remote-flows/pull/1007)

## 1.33.0

### Minor Changes

#### Features

- add `transformHTMLToComponents` to RemoteFlows (#993) [#993](https://github.com/remoteoss/remote-flows/pull/993)

#### Chores

- static analyze github actions (#1005) [#1005](https://github.com/remoteoss/remote-flows/pull/1005)

## 1.32.0

### Minor Changes

- surface benefits x-jsf-presentation (#1000) [#1000](https://github.com/remoteoss/remote-flows/pull/1000)

## 1.31.0

### Minor Changes

#### Features

- Add transformer hook (#986) [#986](https://github.com/remoteoss/remote-flows/pull/986)
- add transformHtml prop to let custom components transform html to components (#992) [#992](https://github.com/remoteoss/remote-flows/pull/992)

#### Chores

- use shared description component for fieldsets (#995) [#995](https://github.com/remoteoss/remote-flows/pull/995)

#### Docs

- add netherlands changelog (#990) [#990](https://github.com/remoteoss/remote-flows/pull/990)

#### Fixes

- parse values before prettifying for the review step (#1001) [#1001](https://github.com/remoteoss/remote-flows/pull/1001)

## 1.30.0

### Minor Changes

#### Features

- update dependency react-hook-form to v7.73.1 (#974) [#974](https://github.com/remoteoss/remote-flows/pull/974)
- update dependency dompurify to v3.4.1 (#977) [#977](https://github.com/remoteoss/remote-flows/pull/977)
- update tailwindcss monorepo to v4.2.4 (#976) [#976](https://github.com/remoteoss/remote-flows/pull/976)
- implement recommended badge (#978) [#978](https://github.com/remoteoss/remote-flows/pull/978)

#### Fixes

- avoid rendering statements without a description (#964) [#964](https://github.com/remoteoss/remote-flows/pull/964)

- fix tel field props (#980) [#980](https://github.com/remoteoss/remote-flows/pull/980)
- improve force fields to use shared form description component (#984) [#984](https://github.com/remoteoss/remote-flows/pull/984)

#### Chores

- update dependency vite to v8.0.9 (#970) [#970](https://github.com/remoteoss/remote-flows/pull/970)
- update dependency filesize to v11.0.16 (#969) [#969](https://github.com/remoteoss/remote-flows/pull/969)
- update dependency oxfmt to v0.46.0 (#972) [#972](https://github.com/remoteoss/remote-flows/pull/972)
- update dependency oxlint to v1.61.0 (#973) [#973](https://github.com/remoteoss/remote-flows/pull/973)
- update vitest monorepo to v4.1.5 (#975) [#975](https://github.com/remoteoss/remote-flows/pull/975)
- update dependency axios to v1.15.2 (#968) [#968](https://github.com/remoteoss/remote-flows/pull/968)
- update dependency vite to v8.0.10 (#982) [#982](https://github.com/remoteoss/remote-flows/pull/982)
- update dependency msw to v2.13.5 (#981) [#981](https://github.com/remoteoss/remote-flows/pull/981)

## 1.29.1

### Patch Changes

#### Fixes

- revert date-fns and react-day-picker to previous version (#965) [#965](https://github.com/remoteoss/remote-flows/pull/965)

## 1.29.0

### Minor Changes

#### Features

- highlight errors on fields in contractor onboarding (#961) [#961](https://github.com/remoteoss/remote-flows/pull/961)

#### Fixes

- avoid signing the document if it was already signed (#960) [#960](https://github.com/remoteoss/remote-flows/pull/960)

#### Chores

- update dependency node to v24.15.0 (#957) [#957](https://github.com/remoteoss/remote-flows/pull/957)
- update dependency msw to v2.13.4 (#958) [#958](https://github.com/remoteoss/remote-flows/pull/958)
- update dependency typescript to v6.0.3 (#959) [#959](https://github.com/remoteoss/remote-flows/pull/959)
- make cursor run tasks (#962) [#962](https://github.com/remoteoss/remote-flows/pull/962)

## 1.28.0

### Minor Changes

#### Features

- add engagement step for Germany (#946) [#946](https://github.com/remoteoss/remote-flows/pull/946)

#### Chores

- remove vercel deployment (#952) [#952](https://github.com/remoteoss/remote-flows/pull/952)
- update amondnet/vercel-action action to v42 (#940) [#940](https://github.com/remoteoss/remote-flows/pull/940)
- update dependency postcss to v8.5.10 (#954) [#954](https://github.com/remoteoss/remote-flows/pull/954)

## 1.27.0

### Minor Changes

#### Features

- use useJSONSchemaForm abstraction (#943) [#943](https://github.com/remoteoss/remote-flows/pull/943)
- make some improvements to the diff tool (#941) [#941](https://github.com/remoteoss/remote-flows/pull/941)
- upgrade to npm release remote-json-schema-form-kit (#918) [#918](https://github.com/remoteoss/remote-flows/pull/918)
- remove package.json carets (#936) [#936](https://github.com/remoteoss/remote-flows/pull/936)

#### Chores

- update dependency @tanstack/react-query to ^5.99.0 (#939) [#939](https://github.com/remoteoss/remote-flows/pull/939)
- update dependency oxfmt to ^0.45.0 (#948) [#948](https://github.com/remoteoss/remote-flows/pull/948)
- update opeanpi types (#942) [#942](https://github.com/remoteoss/remote-flows/pull/942)
- update dependency msw to ^2.13.3 (#949) [#949](https://github.com/remoteoss/remote-flows/pull/949)
- update dependency oxlint to ^1.60.0 (#947) [#947](https://github.com/remoteoss/remote-flows/pull/947)
- update dependency dotenv to v17.4.2 (#950) [#950](https://github.com/remoteoss/remote-flows/pull/950)

## 1.26.0

### Minor Changes

#### Features

- add dynamic steps (#922) [#922](https://github.com/remoteoss/remote-flows/pull/922)
- update dependency dompurify to v3.4.0 [security] (#928) [#928](https://github.com/remoteoss/remote-flows/pull/928)
- add help center article in textarea (#921) [#921](https://github.com/remoteoss/remote-flows/pull/921)
- fix submission contract-details in contractor-onboarding as switcher component wasn't working correctly (#932) [#932](https://github.com/remoteoss/remote-flows/pull/932)

#### Fixes

- nested fields are parsed in the error messages (#930) [#930](https://github.com/remoteoss/remote-flows/pull/930)

#### Chores

- paralelize jobs and improve CI (#923) [#923](https://github.com/remoteoss/remote-flows/pull/923)
- update dependency vite to ^8.0.8 (#929) [#929](https://github.com/remoteoss/remote-flows/pull/929)
- update vitest monorepo to ^4.1.4 (#931) [#931](https://github.com/remoteoss/remote-flows/pull/931)
- update actions/cache action to v5 (#933) [#933](https://github.com/remoteoss/remote-flows/pull/933)
- update actions/upload-artifact action to v7 (#934) [#934](https://github.com/remoteoss/remote-flows/pull/934)
- update actions/github-script action to v9 (#935) [#935](https://github.com/remoteoss/remote-flows/pull/935)

## 1.25.0

### Minor Changes

#### Features

- add support for new tel field (#858) [#858](https://github.com/remoteoss/remote-flows/pull/858)
- update react-hook-form to v7.72.1 and @hookform/resolvers to v5.2.2 (#902) [#902](https://github.com/remoteoss/remote-flows/pull/902)
- update dependency lucide-react to v1 (#896) [#896](https://github.com/remoteoss/remote-flows/pull/896)

#### Chores

- add renovate (#840) [#840](https://github.com/remoteoss/remote-flows/pull/840)
- move to typescript v6 (#845) [#845](https://github.com/remoteoss/remote-flows/pull/845)
- move to oxlint (#838) [#838](https://github.com/remoteoss/remote-flows/pull/838)
- update dependency axios to v1.15.0 [SECURITY] (#866) [#866](https://github.com/remoteoss/remote-flows/pull/866)
- update dependency dompurify to ^3.3.3 (#872) [#872](https://github.com/remoteoss/remote-flows/pull/872)
- update dependency tailwind-merge to ^3.5.0 (#880) [#880](https://github.com/remoteoss/remote-flows/pull/880)
- update tailwindcss monorepo to ^4.2.2 (#883) [#883](https://github.com/remoteoss/remote-flows/pull/883)
- upgrade react-day-picker from v8 to v9 with improved styling (#903) [#903](https://github.com/remoteoss/remote-flows/pull/903)
- update dependency oxfmt to ^0.44.0 (#912) [#912](https://github.com/remoteoss/remote-flows/pull/912)
- remove lodash deprecated packages (#917) [#917](https://github.com/remoteoss/remote-flows/pull/917)
- fix any linter (#920) [#920](https://github.com/remoteoss/remote-flows/pull/920)

## 1.24.1

### Patch Changes

#### Fixes

- run audit scan for security purposes (#826) [#826](https://github.com/remoteoss/remote-flows/pull/826)

#### Chore

- migrate to oxfmt (#825) [#825](https://github.com/remoteoss/remote-flows/pull/825)

#### Docs

- add eor onboarding docs about migrating countries (#821) [#821](https://github.com/remoteoss/remote-flows/pull/821)

## 1.24.0

### Minor Changes

#### Features

- add json-schema onboarding visualization tool (#809) [#809](https://github.com/remoteoss/remote-flows/pull/809)

#### Docs

- add docs about basic information (#807) [#807](https://github.com/remoteoss/remote-flows/pull/807)
- add docs about v2 notice period (#810) [#810](https://github.com/remoteoss/remote-flows/pull/810)
- add uk versioning docs (#811) [#811](https://github.com/remoteoss/remote-flows/pull/811)
- add portugal versioning docs (#812) [#812](https://github.com/remoteoss/remote-flows/pull/812)
- add china version docs (#813) [#813](https://github.com/remoteoss/remote-flows/pull/813)
- add india docs (#814) [#814](https://github.com/remoteoss/remote-flows/pull/814)
- add mex docs (#815) [#815](https://github.com/remoteoss/remote-flows/pull/815)
- add pakistan contract details versioning (#816) [#816](https://github.com/remoteoss/remote-flows/pull/816)
- update docs uae (#817) [#817](https://github.com/remoteoss/remote-flows/pull/817)

#### Chores

- add tests for onboarding basic information v3 (#802) [#802](https://github.com/remoteoss/remote-flows/pull/802)
- centralize mocks (#804) [#804](https://github.com/remoteoss/remote-flows/pull/804)
- proxy requests (#818) [#818](https://github.com/remoteoss/remote-flows/pull/818)

## 1.23.0

### Minor Changes

#### Features

- let users load dynamic versions of basic_information or benefits (#800) [#800](https://github.com/remoteoss/remote-flows/pull/800)

#### Fixes

- fix force value fields and x-jsf-fieldsets (#801) [#801](https://github.com/remoteoss/remote-flows/pull/801)

## 1.22.0

### Minor Changes

#### Features

- create reserves when COR is selected (#760) [#760](https://github.com/remoteoss/remote-flows/pull/760)

#### Fixes

- fix mark review button making input to hide after first character (#796) [#796](https://github.com/remoteoss/remote-flows/pull/796)

## 1.21.1

### Minor Changes

#### Fixes

- change how we render conditional fields (#793) [#793](https://github.com/remoteoss/remote-flows/pull/793)

## 1.21.0

### Minor Changes

#### Features

- add magic link demo (#792) [#792](https://github.com/remoteoss/remote-flows/pull/792)
- add save draft button functionality (#791) [#791](https://github.com/remoteoss/remote-flows/pull/791)
- enable onboarding reserves (#795) [#795](https://github.com/remoteoss/remote-flows/pull/795)
- move OnboardingInvite canInvite disabled flag inside the component (#794) [#794](https://github.com/remoteoss/remote-flows/pull/794)

#### Chores

- remove accordion dependency (#782) [#782](https://github.com/remoteoss/remote-flows/pull/782)

## 1.20.0

### Minor Changes

#### Features

- support skippable errors (#787) [#787](https://github.com/remoteoss/remote-flows/pull/787)

#### Chores

- remove react-slot (#781) [#781](https://github.com/remoteoss/remote-flows/pull/781)

## 1.19.0

### Minor Changes

#### Features

- mark contract as reviewed (#778) [#778](https://github.com/remoteoss/remote-flows/pull/778)

#### Fixes

- refetch employment after click continue (#772) [#772](https://github.com/remoteoss/remote-flows/pull/772)
- create contractor of record intent when eligibility was answered in the past (#779) [#779](https://github.com/remoteoss/remote-flows/pull/779)
- move to latest step when the employment.status is in a certain transitive state (#788) [#788](https://github.com/remoteoss/remote-flows/pull/788)
- disable onboarding reserves to unblock releases (#786) [#786](https://github.com/remoteoss/remote-flows/pull/786)

#### Chores

- remove react-label dependency (#780) [#780](https://github.com/remoteoss/remote-flows/pull/780)
- pass page_size=100 to the legal entities endpoint (#776) [#776](https://github.com/remoteoss/remote-flows/pull/776)

## 1.18.0

### Minor Changes

#### Features

- onboarding handle onboarding status reserves (#767) [#767](https://github.com/remoteoss/remote-flows/pull/767)

#### Chores

- drop unused radix packages (#771) [#771](https://github.com/remoteoss/remote-flows/pull/771)

## 1.17.0

### Minor Changes

#### Features

- use pricing plan to render the EOR card (#763) [#763](https://github.com/remoteoss/remote-flows/pull/763)
- show eor when there are no subscriptions (#764) [#764](https://github.com/remoteoss/remote-flows/pull/764)
- show eor card when only cm is available (#766) [#766](https://github.com/remoteoss/remote-flows/pull/766)

#### Fixes

- parse benefits values before sending them in the onboarding flow (#769) [#769](https://github.com/remoteoss/remote-flows/pull/769)

#### Miscellaneous

- update ci yml files to get correct coverage (#765) [#765](https://github.com/remoteoss/remote-flows/pull/765)

## 1.16.0

### Minor Changes

#### Features

- retrieve correct price for eor (#750) [#750](https://github.com/remoteoss/remote-flows/pull/750)
- add eor product card when COR is available (#752) [#752](https://github.com/remoteoss/remote-flows/pull/752)
- add send_create_password_email to query parameters (company flow) (#755) [#755](https://github.com/remoteoss/remote-flows/pull/755)
- skip contract_review for COR (#761) [#761](https://github.com/remoteoss/remote-flows/pull/761)

#### Refactors

- use factory queryOptions pattern (#756) [#756](https://github.com/remoteoss/remote-flows/pull/756)
- use new mutation method in the OnboardingInvite (#757) [#757](https://github.com/remoteoss/remote-flows/pull/757)

#### Fixes

- fetch the contract details only when we're on the step (#758) [#758](https://github.com/remoteoss/remote-flows/pull/758)
- fix state form bug related to network request failing when creating an employment (#759) [#759](https://github.com/remoteoss/remote-flows/pull/759)

## 1.15.0

### Minor Changes

#### Features

- add company creation flow (#717) [#717](https://github.com/remoteoss/remote-flows/pull/717)
- override compensation currencies (#748) [#748](https://github.com/remoteoss/remote-flows/pull/748)

## 1.14.0

### Minor Changes

#### Features

- modify `useStepState` to support dynamic steps (#743) [#744](https://github.com/remoteoss/remote-flows/pull/743)
- unlock more countries in the contractor onboarding && add KWT, Oman, Qatar, Bahrain edge cases to contractor onboarding (#729) [#729](https://github.com/remoteoss/remote-flows/pull/729)
- make cor and cm+ disabled when eligibility questionnaire is blocked (#740) [#740](https://github.com/remoteoss/remote-flows/pull/740)
- choose different product when eligibility is blocked (#742) [#742](https://github.com/remoteoss/remote-flows/pull/742)

## 1.13.0

### Minor Changes

#### Features

- add eligibility questionnaire to the review step (#737) [#737](https://github.com/remoteoss/remote-flows/pull/737)

## 1.12.0

### Minor Changes

#### Features

- remove setting provisional_start_date by default in contractor management (#733) [#733](https://github.com/remoteoss/remote-flows/pull/733)
- create eligibility step for contractor of record (#732) [#732](https://github.com/remoteoss/remote-flows/pull/732)

## 1.11.0

### Minor Changes

#### Features

- add zendesk pricing plan section links (#725) [#725](https://github.com/remoteoss/remote-flows/pull/725)
- add defaultLegalEntity property to contractorOnboardingBag (#727) [#727](https://github.com/remoteoss/remote-flows/pull/727)
- add onboarding workflows, pricingPlanDetails constants (#726) [#726](https://github.com/remoteoss/remote-flows/pull/726)
- add prices to the pricing cards (#730) [#730](https://github.com/remoteoss/remote-flows/pull/730)

## 1.10.0

### Minor Changes

#### Features

- allow any versioning in the Onboarding with jsonSchemaVersionByCountry (#721) [#721](https://github.com/remoteoss/remote-flows/pull/721)

#### Fixes

- fix cost calculator currency bug, ARG currency will show as ARS instead of using only $ (#718) [#718](https://github.com/remoteoss/remote-flows/pull/718)
- exclude files from the employment/:id call [#719](https://github.com/remoteoss/remote-flows/pull/719)
- fix bug related to the pricing plan radio card input (#722) [#722](https://github.com/remoteoss/remote-flows/pull/722)
- render help center links correctly in the description field (#720) [#720](https://github.com/remoteoss/remote-flows/pull/720)

## 1.9.0

### Minor Changes

#### Features

- populate pricing plan and contract preview sections for readonly employments (#715) [#715](https://github.com/remoteoss/remote-flows/pull/715)

#### Fixes

- transform correctly base64 files (#712) [#712](https://github.com/remoteoss/remote-flows/pull/712)
- handle exempt case that doesn't present file uploads (#714) [#714](https://github.com/remoteoss/remote-flows/pull/714)
- handle file uploads in the review step and fix performance degradation (#713) [#713](https://github.com/remoteoss/remote-flows/pull/713)

## 1.8.0

### Minor Changes

#### Features

- handle UK and Saudi Arabia edge cases for contractor onboarding (#705) [#705](https://github.com/remoteoss/remote-flows/pull/705)

#### Chore

- mock select field to make easier asserts (#706) [#706](https://github.com/remoteoss/remote-flows/pull/706)
- downgrade node engine to v20 (#710) [#710](https://github.com/remoteoss/remote-flows/pull/710)
- update remote-json-form-kit to latest version (#709) [#709](https://github.com/remoteoss/remote-flows/pull/709)

## 1.7.0

### Minor Changes

#### Features

- add statement informing users about contractor services agreement in the statement of work (#702) [#702](https://github.com/remoteoss/remote-flows/pull/702)
- add custom pricing plan cards with component override support and move product plans to step 2 [#687](https://github.com/remoteoss/remote-flows/pull/687)
- add Remote Payments setup section in the review step (#700) [#700](https://github.com/remoteoss/remote-flows/pull/700)
- implement update basic information (#703) [#703](https://github.com/remoteoss/remote-flows/pull/703)
- recover select pricing plan selected, add warning about backdating and add minDate to provisionalStartDate if CM+ is chosen (#691) [#691](https://github.com/remoteoss/remote-flows/pull/691)

#### Other

- improve internal form logic to enable the pdf viewer (#701) [#701](https://github.com/remoteoss/remote-flows/pull/701)

## 1.6.0

### Minor Changes

- add size prop to inline button variant (#695) [#695](https://github.com/remoteoss/remote-flows/pull/695)
- improve contract preview step (#697) [#697](https://github.com/remoteoss/remote-flows/pull/697)
- add customizable PDF viewer component (#698) [#698](https://github.com/remoteoss/remote-flows/pull/698)

## 1.5.1

### Patch Changes

- replace 'we' pronouns with 'Remote' for clarity (#694) [#694](https://github.com/remoteoss/remote-flows/pull/694)

## 1.5.0

### Minor Changes

- add automated coverage tracking with badge reporting (#618) [#618](https://github.com/remoteoss/remote-flows/pull/618)
- add hotfix release workflow with npm tag management (#676) [#676](https://github.com/remoteoss/remote-flows/pull/676)
- use secrets for gist configuration (#686) [#686](https://github.com/remoteoss/remote-flows/pull/686)
- lazy load form components with suspense boundaries (#661) [#661](https://github.com/remoteoss/remote-flows/pull/661)
- skip telemetry when enviroment is not local and in localhost (#688) [#688](https://github.com/remoteoss/remote-flows/pull/688)
- render statement and extra fields in JSON schema form (#692) [#692](https://github.com/remoteoss/remote-flows/pull/692)
- add content property to the helpCenter types (#690) [#690](https://github.com/remoteoss/remote-flows/pull/690)
- increase request size limit and add explicit button type (#689) [#689](https://github.com/remoteoss/remote-flows/pull/689)

## 1.4.3

### Patch Changes

- exclude zero-hour days from booked days calculation (#684) [#684](https://github.com/remoteoss/remote-flows/pull/684)

## 1.4.2

### Patch Changes

- improve error handling with typed error objects (#678) [#678](https://github.com/remoteoss/remote-flows/pull/678)
- prefill form with employment.basic_information.personal_email (#679) [#679](https://github.com/remoteoss/remote-flows/pull/679)
- fix timezone issues (#681) [#681](https://github.com/remoteoss/remote-flows/pull/681)
- fix duration summary (#682) [#682](https://github.com/remoteoss/remote-flows/pull/682)

## 1.4.1

### Patch Changes

- add jsonSchemaVersion to form configuration (#673) [#673](https://github.com/remoteoss/remote-flows/pull/673)
- handle timesheet file parsing and validation (#675) [#675](https://github.com/remoteoss/remote-flows/pull/675)

## 1.4.0

### Minor Changes

- implement comprehensive error telemetry and reporting system (#591) [#591](https://github.com/remoteoss/remote-flows/pull/591)

## 1.3.1

### Patch Changes

- simplify form values memoization to solve form state bug (#669) [#669](https://github.com/remoteoss/remote-flows/pull/669)
- prevent double submission (#666) [#666](https://github.com/remoteoss/remote-flows/pull/666)
- add inline variant support for ButtonDefault component (#667) [#667](https://github.com/remoteoss/remote-flows/pull/667)
- replace generic pronouns with Remote company name for clarity (#668) [#668](https://github.com/remoteoss/remote-flows/pull/668)
- extract headless form creation logic into reusable utility (#654) [#654](https://github.com/remoteoss/remote-flows/pull/654)
- calculate booked days from timeoff array length (#670) [#670](https://github.com/remoteoss/remote-flows/pull/670)

## 1.3.0

### Minor Changes

- simplify currency conversion to have same data that estimation (#662) [#662](https://github.com/remoteoss/remote-flows/pull/662)
- add new style export (#651) [#651](https://github.com/remoteoss/remote-flows/pull/651)
- expose setValue prop to custom JSF components (#655) [#655](https://github.com/remoteoss/remote-flows/pull/655)
- fix Components type (#660) [#660](https://github.com/remoteoss/remote-flows/pull/660)
- add provisional start date inside the contractor onboarding flow (#663) [#663](https://github.com/remoteoss/remote-flows/pull/663)
- add warning in contract details when dates are different (#664) [#664](https://github.com/remoteoss/remote-flows/pull/664)

## 1.2.2

### Patch Changes

- add manual release triggering and simplify version detection (#642) [#642](https://github.com/remoteoss/remote-flows/pull/642)
- extract checkbox and work schedule field defaults into separate components (#626) [#626](https://github.com/remoteoss/remote-flows/pull/626)
- replace wildcard exports with explicit named exports (#652) [#652](https://github.com/remoteoss/remote-flows/pull/652)
- consolidate helpCenter meta type into FieldDataProps (#650) [#650](https://github.com/remoteoss/remote-flows/pull/650)

## 1.2.1

### Patch Changes

- extract default component implementations (#624) [#624](https://github.com/remoteoss/remote-flows/pull/624)
- avoid sending not a number (#641) [#641](https://github.com/remoteoss/remote-flows/pull/641)
- make sure updateEmployment follows the same rules than the GET (#646) [#646](https://github.com/remoteoss/remote-flows/pull/646)
- fix json_schema_form params in updateEmployment (#644) [#644](https://github.com/remoteoss/remote-flows/pull/644)

## 1.2.0

### Minor Changes

- extract default field components into separate modules (#619) [#619](https://github.com/remoteoss/remote-flows/pull/619)
- extract default field components and simplify button logic (#623) [#623](https://github.com/remoteoss/remote-flows/pull/623)
- add help center drawer support to country and date picker fields (#638) [#638](https://github.com/remoteoss/remote-flows/pull/638)

## 1.1.4

### Patch Changes

- move PDF dependencies to main package (#635) [#635](https://github.com/remoteoss/remote-flows/pull/635)

## 1.1.3

### Patch Changes

- extract default field components and improve modularity (#617) [#617](https://github.com/remoteoss/remote-flows/pull/617)
- deep clone initialValues object to prevent mutations (#633) [#633](https://github.com/remoteoss/remote-flows/pull/633)

## 1.1.2

### Patch Changes

- implement lazy loading for PDF preview component (#611) [#611](https://github.com/remoteoss/remote-flows/pull/611)
- improve nested error handling in validation (#631) [#631](https://github.com/remoteoss/remote-flows/pull/631)

## 1.1.1

### Patch Changes

- fix form values and checkbox logic (#625) [#625](https://github.com/remoteoss/remote-flows/pull/625)
- ensure day is zero-padded in getYearMonthDate (#628) [#628](https://github.com/remoteoss/remote-flows/pull/628)
- reorder handleCheckboxChange parameters for consistency (#629) [#629](https://github.com/remoteoss/remote-flows/pull/629)

## 1.1.0

### Minor Changes

- consolidate test setup with shared TestProviders wrapper (#592) [#592](https://github.com/remoteoss/remote-flows/pull/592)
- add date picker input component and update tests (#612) [#612](https://github.com/remoteoss/remote-flows/pull/612)
- migrate to json-schema-form-next library (#596) [#596](https://github.com/remoteoss/remote-flows/pull/596)
- configure vitest globals and remove explicit imports (#590) [#590](https://github.com/remoteoss/remote-flows/pull/590)
- upgrade dev dependencies (#583) [#583](https://github.com/remoteoss/remote-flows/pull/583)
- add a fielset to be more similar to Remote's (#621) [#621](https://github.com/remoteoss/remote-flows/pull/621)
- add automated bundle size tracking and monitoring (#616) [#616](https://github.com/remoteoss/remote-flows/pull/616)
- add country-specific contract schema versioning (#614) [#614](https://github.com/remoteoss/remote-flows/pull/614)

## 1.0.0

### Major Changes

- Remove `ZendeskTriggerButton` from `remoteoss/remote-flows/internals` (#599) [#599](https://github.com/remoteoss/remote-flows/pull/599)
- Remove `CostCalculatorResults`, `CostCalculatorDisclaimer`, `CostCalculatorDisclaimer` (#600) [#600](https://github.com/remoteoss/remote-flows/pull/600)
- Fix `FileUploadField`, `handleValidation` and `parseFormValues` are async (#604) [#604](https://github.com/remoteoss/remote-flows/pull/604)
- remove `authId` from `RemoteFlows` (#608) [#608][https://github.com/remoteoss/remote-flows/pull/608]

## 0.32.0

### Minor Changes

- export FileUploader component and add file field support (#584) [#584](https://github.com/remoteoss/remote-flows/pull/584)
- consolidate validation resolvers and add form error iteration support (#585) [#585](https://github.com/remoteoss/remote-flows/pull/585)
- add support for next version of json-schema-form (#586) [#586](https://github.com/remoteoss/remote-flows/pull/586)
- add test to validate the select country step when it's empty (#597) [#597](https://github.com/remoteoss/remote-flows/pull/597)
- migrate internally from field.type to field.inputType, FieldsetField if it doesn't found the component to render we show a fallback (#595) [#595](https://github.com/remoteoss/remote-flows/pull/595)
- Deprecate `authId` and create a factory to create the `httpClient` (#594) [#594](https://github.com/remoteoss/remote-flows/pull/594)
- Add `errorBoundary` prop to `RemoteFlows` and setup an ErrorBoundary internally as default (#589) [#589](https://github.com/remoteoss/remote-flows/pull/589)

## 0.31.0

### Minor Changes

- Add termination success example (#573) [#573](https://github.com/remoteoss/remote-flows/pull/573)
- standardize onChange callback to accept File[] array (#574) [#574](https://github.com/remoteoss/remote-flows/pull/574)
- move termination-specific utilities to dedicated module and clamp negative values (#577) [#577](https://github.com/remoteoss/remote-flows/pull/577)
- expose fieldValues and isDirty state from useTermination hook (#576) [#576](https://github.com/remoteoss/remote-flows/pull/576)
- add provisional start date validation and payroll calendar support (#578) [#578](https://github.com/remoteoss/remote-flows/pull/578)
- add feedback message statements for termination flow (#579) [#579](https://github.com/remoteoss/remote-flows/pull/579)
- simplify contract details schema version logic (#580) [#580](https://github.com/remoteoss/remote-flows/pull/580)

## 0.30.0

### Minor Changes

- feat(contractor-management): add plan selection (#553)(https://github.com/remoteoss/remote-flows/pull/553)
- add maxDate support to DatePickerField component (#568) [#568](https://github.com/remoteoss/remote-flows/pull/568)
- fix files value (#569) [#569](https://github.com/remoteoss/remote-flows/pull/569)

## 0.29.0

### Minor Changes

- add JSDoc comments to component props (#558) [#558](https://github.com/remoteoss/remote-flows/pull/558)
- improve type safety and remove requesterName prop (#560) [#560](https://github.com/remoteoss/remote-flows/pull/560)
- Override json_schema_version for DEU contract details (#564) [#564](https://github.com/remoteoss/remote-flows/pull/564)
- fix failed termination tests (#566) [#566](https://github.com/remoteoss/remote-flows/pull/566)
- improve UX copy and date formatting (#565) [#565](https://github.com/remoteoss/remote-flows/pull/565)

## 0.28.2

### Fixes

- fix updateEmployment mutation, passing incorrect param [0.28.2](https://github.com/remoteoss/remote-flows/releases/tag/v0.28.2)

## 0.28.1

### Fixes

- deep clone initialValues object to prevent mutations (#633) [#633](https://github.com/remoteoss/remote-flows/pull/633)

## 0.28.0

### Minor Changes

- expand accepted file types and add file size validation (#557) [#557](https://github.com/remoteoss/remote-flows/pull/557)
- prevent runtime exceptions (#561) [#561](https://github.com/remoteoss/remote-flows/pull/561)

## 0.27.0

### Minor Changes

- add acknowledge information step to termination flow (#554) [#554](https://github.com/remoteoss/remote-flows/pull/554)
- add external link mode to ZendeskTriggerButton (#555) [#555](https://github.com/remoteoss/remote-flows/pull/555)

## 0.26.0

### Minor Changes

- handle unlimited time off (#547) [#547](https://github.com/remoteoss/remote-flows/pull/547)
- empty state (#551) [#551](https://github.com/remoteoss/remote-flows/pull/551)
- add table as a component (#550) [#550](https://github.com/remoteoss/remote-flows/pull/550)
- add current entitlement days calculation and enhance drawer (#549) [#549](https://github.com/remoteoss/remote-flows/pull/549)

## 0.25.0

### Minor Changes

- add helpCenter link support to FieldSetField component (#545) [#545](https://github.com/remoteoss/remote-flows/pull/545)
- parse minDate as ISO string to ensure correct date handling (#544) [#544](https://github.com/remoteoss/remote-flows/pull/544)

## 0.24.0

### Minor Changes

- extract PaidTimeOff logic into a container component (#538) [#538](https://github.com/remoteoss/remote-flows/pull/538)
- format errors for contractor onboarding (#540) [#540](https://github.com/remoteoss/remote-flows/pull/540)
- normalize drawer component with shared implementation (#539) [#539](https://github.com/remoteoss/remote-flows/pull/539)
- correct time off API to reflect user-requested dates (#541) [#541](https://github.com/remoteoss/remote-flows/pull/541)

## 0.23.0

### Minor Changes

- improve UI layout and standardize button labels (#534) [#534](https://github.com/remoteoss/remote-flows/pull/534)
- use contractor basic info (#536)[#536](https://github.com/remoteoss/remote-flows/pull/536)
- simplify version checking output (#532) [#532](https://github.com/remoteoss/remote-flows/pull/532)
- create new paid_time_off field (#530) [#530](https://github.com/remoteoss/remote-flows/pull/530)
- add paid time off breakdown drawer with detailed view (#535) [#535](https://github.com/remoteoss/remote-flows/pull/535)

## 0.22.0

### Minor Changes

- fix proxy links (#526) [#526](https://github.com/remoteoss/remote-flows/pull/526)
- add image error handling (#527) [#527](https://github.com/remoteoss/remote-flows/pull/527)
- remove changesets dependency and bump version (#528) [#528](https://github.com/remoteoss/remote-flows/pull/528)
- add statement (#529) [#529](https://github.com/remoteoss/remote-flows/pull/529)
- Add initial values support to Termination flow component (#524) [#524](https://github.com/remoteoss/remote-flows/pull/524)

## 0.22.0

### Minor Changes

- fix proxy links (#526) [#526](https://github.com/remoteoss/remote-flows/pull/526)
- add image error handling (#527) [#527](https://github.com/remoteoss/remote-flows/pull/527)
- remove changesets dependency and bump version (#528) [#528](https://github.com/remoteoss/remote-flows/pull/528)
- add statement (#529) [#529](https://github.com/remoteoss/remote-flows/pull/529)
- Add initial values support to Termination flow component (#524) [#524](https://github.com/remoteoss/remote-flows/pull/524)

## 0.21.1

### Patch Changes

- skip internal links (#520) [#520](https://github.com/remoteoss/remote-flows/pull/520)
- add tests (#522) [#522](https://github.com/remoteoss/remote-flows/pull/522)

## 0.21.0

### Minor Changes

- Add jsonSchemaVersion support to onboarding forms (#500) [#500](https://github.com/remoteoss/remote-flows/pull/500)
- Refactor API to add JWT authentication support (#499) [#499](https://github.com/remoteoss/remote-flows/pull/499)
- Sanitize the description for the statements (#510)[#510](https://github.com/remoteoss/remote-flows/pull/510)
- Fix change country in both onboardings (#514)[#514](https://github.com/remoteoss/remote-flows/pull/514)
- Add disabled attribute to select.option field (#513)[#513](https://github.com/remoteoss/remote-flows/pull/513)
- Sanitize benefit tooltips in the `ÈstimateResults`(#517)[#517](https://github.com/remoteoss/remote-flows/pull/517)

## 0.20.1

### Patch Changes

- c160ced: - Fix bug in the salary field on the `CostCalculatorFlow` when changing country or billing currency [#493](https://github.com/remoteoss/remote-flows/pull/493)

## 0.20.0

### Minor Changes

- 4d36458: - Enable CSV Downloads [#486](https://github.com/remoteoss/remote-flows/pull/486)
  - Fix estimation result labels [#487](https://github.com/remoteoss/remote-flows/pull/487)
  - Improve CostCalculator error handling [#488](https://github.com/remoteoss/remote-flows/pull/488)
  - Improve css selectors for the `EstimateResults` and `SummaryResults` [#489](https://github.com/remoteoss/remote-flows/pull/489)

## 0.19.0

### Minor Changes

- a11e218: - Improvements to the termination json schema [#478](https://github.com/remoteoss/remote-flows/pull/478)
  - Add `TerminationDialogInfoContent` for the first modal that opens the termination [#479](https://github.com/remoteoss/remote-flows/pull/479)
  - Fix `management_fee` when you edit [#481](https://github.com/remoteoss/remote-flows/pull/481)
  - Fix `region` when you edit [#482](https://github.com/remoteoss/remote-flows/pull/482)
  - Fix `age` or `contract_duration_type` when you edit [#483](https://github.com/remoteoss/remote-flows/pull/483)

## 0.18.1

### Patch Changes

- 29c9d4e: - fix hiring budget jsfModify override [#474](https://github.com/remoteoss/remote-flows/pull/474)

## 0.18.0

### Minor Changes

- afefb52: - Hide management field value with a toggle [#471](https://github.com/remoteoss/remote-flows/pull/471)

## 0.17.0

### Minor Changes

- 37349ae: - Introduce `estimateOptions.showManagementFee` to control the visibility of the management field [#461](https://github.com/remoteoss/remote-flows/pull/461)
  - Fix a bug related to the management field when exporting several estimations [#463](https://github.com/remoteoss/remote-flows/pull/463)
  - Fix a bug related to conversions when the `CostCalculator` flow uses `version='marketing'`[#466](https://github.com/remoteoss/remote-flows/pull/466)
  - Fix estimations copy in the `EstimateResults` component [#467](https://github.com/remoteoss/remote-flows/pull/467)
  - `CostCalculatorFlow` defaultValues accepts now hiring hiringBudget prop to initialize the form [#468](https://github.com/remoteoss/remote-flows/pull/468)

## 0.16.0

### Minor Changes

- 078723d: - Add hiring budget option [#439](https://github.com/remoteoss/remote-flows/pull/439)
  - Add the posibility to edit the estimation title [#450](https://github.com/remoteoss/remote-flows/pull/450)
  - Fix estimate results regional amounts [#454](https://github.com/remoteoss/remote-flows/pull/454)
  - Fix uk flag for the estimate results [#456](https://github.com/remoteoss/remote-flows/pull/456)

## 0.15.0

### Minor Changes

- 39373b5: - Fix hiring guides links [#440](https://github.com/remoteoss/remote-flows/pull/440)
  - Add annual gross salary in header [#441](https://github.com/remoteoss/remote-flows/pull/441)
  - Hide minimumOnboarding if it's null [#442](https://github.com/remoteoss/remote-flows/pull/442)
  - Filter countries if they're not prepared to do onboarding or estimations [#445](https://github.com/remoteoss/remote-flows/pull/445)
  - Add edit functionality to the estimation form [#446](https://github.com/remoteoss/remote-flows/pull/446)
  - Add key to onboarding form to see if a reflow bug disappears [#451](https://github.com/remoteoss/remote-flows/pull/451)

## 0.14.0

### Minor Changes

- db2f477: - Override ZendeskDrawer component through the components prop [#435](https://github.com/remoteoss/remote-flows/pull/435)

## 0.13.0

### Minor Changes

- 2ad10ad: - feat: fieldsets support an inset variant [#425](https://github.com/remoteoss/remote-flows/pull/425)
  - feat: add management fieldset [#423](https://github.com/remoteoss/remote-flows/pull/423)
  - feat: add css classes to the EstimationResults [#431](https://github.com/remoteoss/remote-flows/pull/431)
  - feat: add managementFees option to the estimationOptions [#428](https://github.com/remoteoss/remote-flows/pull/428)

## 0.12.0

### Minor Changes

- 4cac729: - fix: Group summary results by country to correctly sum annual cost && monthly cost [#417](https://github.com/remoteoss/remote-flows/pull/417)
  - feat: use employer billing currency in the salary field [#410](https://github.com/remoteoss/remote-flows/pull/410)
  - feat: add includeManagement fee option to include it inside the estimation [#420](https://github.com/remoteoss/remote-flows/pull/420)

## 0.11.0

### Minor Changes

- 0005041: - Release results component [#397](https://github.com/remoteoss/remote-flows/pull/397)
  - Add region and flag to the results component [#413](https://github.com/remoteoss/remote-flows/pull/413)
  - Customize header, onboarding timeline, hiring and footer inside the results component [#412](https://github.com/remoteoss/remote-flows/pull/412)
  - Add delete functionality to the results component [#400](https://github.com/remoteoss/remote-flows/pull/400)
  - Add export functionality to the results component [#401](https://github.com/remoteoss/remote-flows/pull/401)
  - Call new conversion endpoints in the cost calculator to get a better experience in the onboarding [#405](https://github.com/remoteoss/remote-flows/pull/405)
  - Create a SummaryResults component [#404](https://github.com/remoteoss/remote-flows/pull/404)
  - If the user uses the conversion field the estimate should have the same value in USD [#408](https://github.com/remoteoss/remote-flows/pull/408)
  - Fix types in json-schema-version [#398](https://github.com/remoteoss/remote-flows/pull/398)
  - Fix default values in cost calculator as the region field wasn't getting loaded correctly [#407](https://github.com/remoteoss/remote-flows/pull/407)

## 0.10.0

### Minor Changes

- 9931ab5: - Export `EstimateError` type from the source [#386](https://github.com/remoteoss/remote-flows/pull/386/)
  - buildCostCalculatorEstimationPayload accepts now an array and we're able to export multiple estimations [#391](https://github.com/remoteoss/remote-flows/pull/391)
  - Fix `ForceValueField` if statement.description is not available, we'll use the the description [#393](https://github.com/remoteoss/remote-flows/pull/393)
  - Expose an `internals` file, this file should be only used in demo apps [#392](https://github.com/remoteoss/remote-flows/pull/392)

## 0.9.0

### Minor Changes

- 7d18549: add external_id as an option [#378](https://github.com/remoteoss/remote-flows/pull/378)

### Patch Changes

- dce7a84: Added support for initialValues [#382](https://github.com/remoteoss/remote-flows/pull/382)

## 0.8.1

### Patch Changes

- d7acc29: - fixes title in ForceValueField when `statement?.title` is undefined [#377](https://github.com/remoteoss/remote-flows/pull/377)

## 0.8.0

### Minor Changes

- c52e85e: - Add authId property to the RemoteFlows to fix a bug that was happening when navigating between demos with different authentication [#373](https://github.com/remoteoss/remote-flows/pull/373)
  - Ensure consistent results when using the conversion fields [#372](https://github.com/remoteoss/remote-flows/pull/372)
  - Add learn more links in the cost calculator that shows the content of the zendesk articlesd [#370](https://github.com/remoteoss/remote-flows/pull/370)

## 0.7.5

### Patch Changes

- c5b0466: - Fix hidden fields that were rendering by mistake [#368](https://github.com/remoteoss/remote-flows/pull/368)

## 0.7.4

### Patch Changes

- 3a6e99b: - Fix react keys warnings [#364](https://github.com/remoteoss/remote-flows/pull/364)

## 0.7.3

### Patch Changes

- 79a67e3: - fix fieldset field key fragment [#361](https://github.com/remoteoss/remote-flows/pull/361)

## 0.7.2

### Patch Changes

- 7ea2eac: - Remove suspicious code that it's breaking the onboarding [#358](https://github.com/remoteoss/remote-flows/pull/358)

## 0.7.1

### Patch Changes

- 1a4d461: - Fix tooltips in the cost calculator results [#354](https://github.com/remoteoss/remote-flows/pull/354)
  - Add extra statuory payments and local indirect tax section [#353](https://github.com/remoteoss/remote-flows/pull/353)

## 0.7.0

### Minor Changes

- 94fd723: - Add resetFields property to reset determined fields in the CostCalculator [#350](https://github.com/remoteoss/remote-flows/pull/350)

## 0.6.0

### Minor Changes

- fe82ce1: Add equity banner under the equity_compensation field [#331](https://github.com/remoteoss/remote-flows/pull/331)

## 0.5.1

### Patch Changes

- e8171aa: Fix select onChange casting, we'll only cast when jsonType is `number` [#345](https://github.com/remoteoss/remote-flows/pull/345)

## 0.5.0

### Minor Changes

- a1ab9a9: - Add canInvite property to the onboardingBag [#342](https://github.com/remoteoss/remote-flows/pull/342)

## 0.4.2-alpha.0

### Patch Changes

- dc9405a: - bundle react-hook-form dependencies to fix behavior of the fieldsets when you download the package [#339](https://github.com/remoteoss/remote-flows/pull/339)

## 0.4.1

### Patch Changes

- 4a954c7: - Fixed radio options to ensure they are properly disabled when needed [#330](https://github.com/remoteoss/remote-flows/pull/330)
  - Fixed multi-select components inside fieldsets that were incorrectly rendering as single-select elements [#332](https://github.com/remoteoss/remote-flows/pull/332)
  - Added window.RemoteFlowsSDK exposure in non-production environments to help identifing which version is being used [#334](https://github.com/remoteoss/remote-flows/pull/334)
  - Improvement on how fieldsets are invalidated, before if you touched a fielset the whole form was invalidated, now only after a submission is done [#337](https://github.com/remoteoss/remote-flows/pull/337)

## 0.4.0

### Patch Changes

- 74d3dc6: - Fix infinity loop in contract details related to the annual gross salary [#326](https://github.com/remoteoss/remote-flows/pull/326)
  - Fix money fields only allowing 15 characters of length [#327](https://github.com/remoteoss/remote-flows/pull/327)
  - Fix ack fields that weren't checked before after the values were submitted [#322](https://github.com/remoteoss/remote-flows/pull/322)
  - Fix provisional_start date field, now the onboarding considers the mot variable [#321](https://github.com/remoteoss/remote-flows/pull/321)

## 0.4.0-alpha.25

### Patch Changes

- 7f18e50: fix(select): Fix onchange value in a custom select

## 0.4.0-alpha.24

### Patch Changes

- 0d13274: - feat(flat fieldsets): Support to flat fieldsets
  - fix(fieldsets): Trigger manual validation
  - fix(onboarding): Support to multi select and bug fixing
  - fix(onboarding): Fix selected benefits
  - feat(cost-calculator): Add version parameter to CostCalculatorFlow
  - fix(currency-conversion): Reset conversion field on source currency changes

## 0.4.0-alpha.23

### Patch Changes

- b6c568c: Update contract eligibility after creating an employment

## 0.4.0-alpha.22

### Patch Changes

- 5b6c71e: Fix estimation payload when selecting benefits as none

## 0.4.0-alpha.21

### Patch Changes

- fe8a323: Add property metadata to fieldData and fix types

## 0.4.0-alpha.20

### Patch Changes

- 2d93892: Drop VITE_API_URL in favor of location.origin

## 0.4.0-alpha.19

### Patch Changes

- a987085: add some logging

## 0.4.0-alpha.18

### Patch Changes

- ce47040: Add conversion functionality to the salary field

## 0.4.0-alpha.17

### Patch Changes

- 3d31c2a: Use currency conversion from the backend

## 0.4.0-alpha.16

### Patch Changes

- b2b7fac: Trigger validation from the save draft button

## 0.4.0-alpha.15

### Patch Changes

- 7824696: Add SaveDraftButton and fix meta currency

## 0.4.0-alpha.14

### Patch Changes

- 601baa4: Improve meta fields and annual gross salary

## 0.4.0-alpha.13

### Minor Changes

- 9a85609: Remove isTestingMode and support new environment prop

## 0.4.0-alpha.12

### Patch Changes

- 76ca70c: - Improve errors in the onboarding flow
  - Add Onboarding readme
  - Improve recovery of an employment

## 0.4.0-alpha.11

### Minor Changes

- c8a0cf3: - Add conversion feature for the annual gross salary
  - Fix json-schema-version for onboarding && contract amendment flows

## 0.4.0-alpha.10

### Minor Changes

- 13c2803: - Add property `isEmploymentReadOnly` to use it in the review step
  - Remove reset from the SDK

## 0.4.0-alpha.9

### Minor Changes

- c360410: - Buttons can be replaced with the components prop
  - Fix flickering state when an employment is invited and we're moving the user to the review step
  - Fix skip to review when a countryCode is not passed
  - Fix meta property to be properly set when we move the user to the review step
  - Create FieldComponentProps, ButtonComponentProps and StatementComponentProps types for custom components

## 0.4.0-alpha.8

### Minor Changes

- d16f1fc: - Create a ReviewStep component to handle the Onboarding credit flows
  - Move to the latest step if the employee is invited or waiting for a reserve invoice to be paid

## 0.4.0-alpha.7

### Minor Changes

- 278e485: - Change onSubmit argument on the CostCalculatorForm
  - Fix invitation process, the invite didn't work if you tried to complete the onboarding in one go

## 0.4.0-alpha.6

### Minor Changes

- 20c86ba: - Fix lodash imports for webpack
  - You can use the `shouldResetForm` in the `<CostCalculatorForm>` to reset after you submit

## 0.4.0-alpha.5

### Minor Changes

- 797e279: - Ability to skip the country step
  - Add work-schedule field

## 0.4.0-alpha.4

### Minor Changes

- 81fe6de: - Add new step to the onboarding flow to select country
  - Add support to the OnboardingInvite button to create a reserve invoice if creditRiskStatus is "deposit_required"
  - Fix money values passed to the json schema form

## 0.4.0-alpha.3

### Minor Changes

- db506de: - Locked benefits statement
  - Mapped labels in the review step
  - Fix benefits as they were included the results in each step
  - Allow jumping to previous step
  - Add hidden field
  - Handle undefined statements

## 0.4.0-alpha.2

### Minor Changes

- 66b5872: - Export some missing types for our partners
  - Improve contract amendments and onboarding examples
  - Empty strings are removed and the params are not sent to the API endpoints
  - Benefit card selection is available in our examples
  - Support promises inside onSuccess callbacks for our flows
  - Fix invite button
  - Add tests for the onboarding flow

## 0.4.0-alpha.1

### Minor Changes

- 9333ec4: - Submit benefits to the Remote API server and retrieve the benefits selected
  - Handle field visibility in fieldsets
  - Fix submission basic information step values
  - Fix money field transformation for the contract details step
  - Fix custom components prop for fieldsets

## 0.4.0-alpha.0

### Minor Changes

- 9dbe4c1: Add onboarding flow (WIP)

## 0.3.0

### Minor Changes

- ff85a18: - New Termination Architecture
  - Contract Amendment release
  - json-schema versioning

## 0.2.2

### Patch Changes

- 668577e: Fix formValues state for the termination form as conditional fields weren't working correctly

## 0.2.1

### Patch Changes

- 0c60bdb: - Fixes file upload component preventing the submission of the form
  - Fixes conditional fields not appearing after selecting radio fields
  - Fixes payload submission

## 0.2.0

### Minor Changes

- 55a43cc: Add TerminationFlow and inner components. Includes documentation and examples.

## 0.1.2

### Patch Changes

- fa6ec03: - Support proxying request
  - Contract Amendments (WIP)
  - Offboarding (WIP)

## 0.1.1

### Patch Changes

- 9e54e4f: fix reset onClick on the cost calculator flow

## 0.1.0

### Minor Changes

- 9e8e5a1: Support for custom field components

## 0.0.6

### Patch Changes

- bdc696c: Fix handleValidation and add example about rendering flags

## 0.0.5

### Patch Changes

- aeac164: Support options.jsfModify to allow customization of cost calculator form labels and other schema properties

## 0.0.4

### Patch Changes

- 48544df: Add `CostCalculatorFlow` and related components to build the CostCalculator in a more flexible way
- 8af7ae7: Assign label as placeholders

## 0.0.3

### Patch Changes

- 2eb1183: - Add include_premium_benefits to the cost calculator flow
- ce8dec3: - Export useCostCalculator hook to consumers

## 0.0.2

### Patch Changes

- 79d97c4: Append field name to CSS classes

## 0.0.1

### Patch Changes

- 09a7cfd: Updated peerDependencies

## 0.0.1

### Patch Changes

- 926f2b0: Initial release
