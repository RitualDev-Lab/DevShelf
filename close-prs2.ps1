$env:GH_TOKEN = gh auth token
# #454 / #436: benchmark telemetry syncs - superseded by nightly runs on main; close with note
foreach ($n in @(454,436)) {
  gh api -X POST "repos/RitualDev-Lab/DevShelf/issues/$n/comments" -f body="Closing as superseded: nightly benchmark syncs run from main now; this branch predates current main and its metrics snapshot is stale. New nightly runs will regenerate benchmarks.json. Thanks!" 2>&1 | Out-Null
  gh api -X PATCH "repos/RitualDev-Lab/DevShelf/pulls/$n" -f state=closed 2>&1 | Out-Null
  "#$n closed (superseded benchmark sync)"
}
# #457: bad entry (Pandora Station, url '_no response_') - close asking for valid URL
gh api -X POST "repos/RitualDev-Lab/DevShelf/issues/457/comments" -f body="Closing pending fix: the Pandora Station entry has url '_no response_', which fails catalog validation (URL must begin with http:// or https://). Please reopen with a corrected submission containing a valid URL - happy to merge it then. Thanks!" 2>&1 | Out-Null
gh api -X PATCH "repos/RitualDev-Lab/DevShelf/pulls/457" -f state=closed 2>&1 | Out-Null
"#457 closed (invalid URL, reopenable)"
