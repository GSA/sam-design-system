# GitHub Actions Pages proof of concept (#1766)

The legacy `gh-pages` branch build is failing. Its tree contains about 13.5 GB,
mostly old PR previews. This proof of concept publishes an assembled artifact,
not the branch tree. It does not confirm that size caused the legacy failure.

## Publication

`Deploy Master` runs on pushes to `master`, manual dispatch **on master**, and
completion of `Deploy PRs` (including failed runs, so removal/other successful
preview updates are still reflected). It always builds trusted current master,
never the triggering PR SHA or a PR-run artifact. Only master workflow code runs
with Pages permissions. The deploy job has `pages: write`, `id-token: write`, and
uses the `github-pages` environment. Publications are serialized without
cancelling an in-flight deployment; pending runs may be coalesced by GitHub.

The fresh master Storybook is combined with `pr-preview/pr-N/` directories for
currently open PRs from a shallow, blobless, non-cone sparse checkout of
`gh-pages`. No other previews or root files are checked out. The published preview
URLs remain `https://gsa.github.io/sam-design-system/pr-preview/pr-N/`.
`Deploy PRs` still writes/removes preview folders via `rossjrw/pr-preview-action`.
A preview's public site refresh waits for that whole workflow to complete, then
for the fresh master build and Pages deployment. Fork PR write-token limitations
are unchanged; this is not a new fork-preview publishing mechanism. Preview
HTML/JS is still PR-authored, same-origin public content; do not treat preview
code as trusted or include secrets in builds. Assembly never executes preview
content. A preview containing symlinks or non-regular files is skipped with a
warning so it cannot block the public site; the same in the master build fails
the run.

The assembly script enforces a **900,000,000-byte** uncompressed content budget
(below GitHub's 1 GB published-site limit). Oldest **PR creation date** previews
are omitted first with warnings. This is not last-preview-update ordering.
An oversized master fails publication rather than replacing it with a partial
master. Missing/incomplete preview folders are skipped. A preview can disappear
when the budget is exceeded, even while its PR remains open; its old bot comment
will not be updated to explain this. The budget reserves room for packaging
metadata, but does not guarantee GitHub will accept an artifact; a live Pages run
is required. Existing preview folders can still be large until rebuilt.

PR builds skip `demo:stackblitzes`. `generateStackblitzLink` normally emits
relative `./assets/stackblitzes/.../stackblitz.html` links, which would break if
examples were simply omitted. The Storybook webpack config instead supplies
`/sam-design-system/` as the StackBlitz base for GitHub Pages PR builds.
Thus preview StackBlitz links open **published master examples**, not PR examples.
New/renamed PR-only examples will have no published target until merged. This is
an explicit fidelity tradeoff; other assets remain preview-local. Local Storybook
and master links stay relative. Both `pr` (existing workflow variable) and `PR`
(documented local build variable) are supported. The published StackBlitz HTML is
kept on master. Source maps are removed from build/assembled artifacts: they are
not needed to serve JS/CSS, but browser source-level debugging loses fidelity.
Existing `sourceMappingURL` comments can cause developer-tools map requests to
404; no runtime JS dependency is removed.

## Manual cutover (not performed by this change)

1. Review/merge this proof of concept to `master`. Coordinate a window: until the
   setting changes, the old branch build remains the selected Pages source, and
   the new workflow may fail configuration/deployment.
2. In **Settings → Pages → Build and deployment → Source**, select
   **GitHub Actions**. Do not enable automatic Pages source creation in the action.
3. Check the `github-pages` environment deployment branch policy allows
   **master**. Apply the team's required reviewers/protection rules as desired.
   Workflow dispatches on other refs are intentionally skipped.
4. Run `Deploy Master` via workflow dispatch on master. Check its budget warnings,
   artifact size, environment deployment URL, public Storybook, StackBlitz links,
   and at least one existing PR preview. Open/update/close a test PR and verify
   refresh/removal at the unchanged URL after `Deploy PRs` completes.
5. Ensure there is no other Pages artifact publisher competing with this workflow.

Nothing here changes repository settings, force-pushes, cleans the remote branch,
or retroactively repairs previous deployments. GitHub Pages deployment, environment
policies, bot preview comments, and URL/browser behavior require live verification.

## Preview storage and cleanup

`gh-pages` becomes **preview storage only**: master deployments no longer write
there. Its old root site files and closed-PR directories are ignored for publication
but remain stored. Blobless checkout reduces fetched content, not remote history.
The remote branch may therefore still exceed repository recommendations.

Read-only stale-directory inventory (no checkout, fetch, deletion, or push):

```sh
GH_HOST=github.com gh api --paginate \
  'repos/GSA/sam-design-system/pulls?state=open&per_page=100' \
  --jq '.[] | {number, created_at}' > /tmp/open-prs.ndjson
python3 scripts/assemble-pages.py --open-prs /tmp/open-prs.ndjson \
  --preview-ref origin/gh-pages --list-stale
```

This helper is deliberately **dry-run only**. The existing local ref may be stale;
refreshing it requires separately authorized fetching. The team still must decide
whether to delete stale folders and/or squash `gh-pages` history, coordinate active
preview writers, retain backups, and agree how much preview history to preserve.
No branch rewrite is included in this proof of concept.

Local assembly from an existing local ref (no fetch; output must not exist):

```sh
python3 scripts/assemble-pages.py --open-prs /tmp/open-prs.ndjson \
  --master storybook-static --preview-ref origin/gh-pages --output /tmp/pages-site
python3 -m unittest discover -s scripts -p 'test_assemble_pages.py'
```

## Local proof-of-concept measurements

Measured with installed dependencies on Node 24.19.0; these are file-content byte
counts (not filesystem allocation or compressed artifact sizes). `demo:docs`
completed in 4.707 seconds. Results depend on machine/cache and are not CI timing
predictions.

| Build                         |       Bytes | Files | Wall time |
| ----------------------------- | ----------: | ----: | --------: |
| Master, no StackBlitz         | 104,093,557 | 2,785 | 2m 43.04s |
| Pages PR #1766, no StackBlitz | 104,084,415 | 2,785 | 2m 43.45s |
| Master, with StackBlitz       | 367,218,667 | 3,024 | 1m 48.80s |

StackBlitz generation took 7.290 seconds, producing 239 HTML files totaling
263,105,593 bytes (largest 4,013,770 bytes). Master source maps total 33,659,211
bytes across 65 files. Removing maps leaves the full master at 333,559,456 bytes;
the lean PR is 70,440,301 bytes. Compiled PR output contains master-site
StackBlitz paths; compiled master output retains relative paths. No browser
smoke test or live deployment was performed.

The local `origin/gh-pages` snapshot used for assembly is
`4d9fba91b3ab5b87f91f8da9769d8eab7fd5ae97`. The current open-PR API list includes
nine PRs, six with folders in that snapshot. A dry-run inventory lists 72 stale
closed-PR folders without modifying them. Assembly with the no-StackBlitz master
and existing preview storage produced 741,013,713 bytes / 8,637 files / two
previews (#1720 and #1768); older previews were omitted by the budget. Existing
preview storage is **not** representative of future lean rebuilt PRs. The full
master + existing preview assembly produced **667,099,820 bytes / 5,918 files**,
retaining only #1768 under the 900 MB budget (also omitting #1720). No fetch or
remote mutation was used for either assembly.

## Rollback

Disable the new artifact publisher before switching Pages back to
**Deploy from a branch → gh-pages → /(root)**. Restore the previous JamesIves
master-deploy workflow from the pre-cutover revision, then publish a fresh master
build to `gh-pages` using the team's approved process. The root branch site will
otherwise be stale. Do not reset/rewrite `gh-pages` blindly: preserve preview
storage and concurrent writers. Rolling back does **not** resolve the original
branch-build failure or size problem; the legacy build can still fail. A smaller
branch tree/history or a different host may be necessary.
