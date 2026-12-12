$env:GH_TOKEN = gh auth token
$integrated = @(459,442,438,435,430,428,426)
$duplicates = @(453,452,451,450,449)
foreach ($n in $integrated) {
  gh api -X POST "repos/RitualDev-Lab/DevShelf/issues/$n/comments" -f body="Integrated into main via maintainer replay PR #462 (entry regenerated onto current main). Closing as completed - thank you!" 2>&1 | Out-Null
  gh api -X PATCH "repos/RitualDev-Lab/DevShelf/pulls/$n" -f state=closed 2>&1 | Out-Null
  "#$n closed (integrated via #462)"
}
foreach ($n in $duplicates) {
  gh api -X POST "repos/RitualDev-Lab/DevShelf/issues/$n/comments" -f body="Closing as duplicate: this submission's entry is already present on main (verified by maintainer replay audit). No changes needed. Thank you!" 2>&1 | Out-Null
  gh api -X PATCH "repos/RitualDev-Lab/DevShelf/pulls/$n" -f state=closed 2>&1 | Out-Null
  "#$n closed (duplicate, already on main)"
}
