# Long video privilege

Customer packs do not change.

| Pack | Finished length |
| --- | --- |
| $9.90 and $24.90 | 60–70 seconds |
| $59.90 | 90–120 seconds |

A `superadmin` can choose a target up to 15 minutes (900 seconds) on website, PowerPoint/PDF, and Word jobs. A superadmin can also grant the same privilege to one account, with a max-minutes field from 1 to 15. Grant and revoke are written to `Event` in the same transaction as the user update (`long_video_grant`, `long_video_revoke`).

A request above the account ceiling is rejected. The check is `decideTargetSeconds` on create and `planRenderCharge` on render.

## Credits and orders

A long video whose owner is a superadmin is internal. The job is stored with `internal = true`. The worker renders it without a credit ledger row and without an order. Granted accounts still spend one credit of the tier the style, voice, and language already require. Showcase mode is unchanged.

## Scripts

Above 120 seconds, `durationBand` aims at the chosen length. The floor is 80 percent of that length, so a 15-minute request must land between 720 and 900 seconds. It cannot be delivered as a 60-second customer video.

Scene count, word budget, and the copy-type beat list all scale with that target. Beats split into scenes of about 8 seconds. The source must still support a normal 60-second explainer (`admissionFloor`). The writer elaborates only those facts. A source that cannot fill the long floor is refused. Numbers stay as the source states them: the existing rule that rejects merged figures still runs.

Long drafts call `gpt-4o-mini`. Customer drafts keep the configured model.

`estimateLongScriptUsd(900)` is about $0.04 at gpt-4o-mini list rates ($0.15 / 1M input, $0.60 / 1M output), assuming three styles and two repair passes. One hundred such scripts are about $4, inside the shared $5 monthly cap. Kokoro and the HeyGen free voice add $0.

## Render on the current machine

The Fly worker stays `shared-cpu-1x` with 2048MB in `sin`. This change does not resize it.

`estimateRenderMinutes(900, 1)` is 89 minutes for one 1080p aspect: speech at about 2× realtime, about 25 seconds to encode each 8-second scene, screenshots, then the loudness pass. Both aspects are 144 minutes. A machine restart starts the job again. While it runs, progress is saved after every scene, and a rendering long job that has not updated for 20 minutes can be claimed again.

TTS is chunked at 400 characters so one call stays inside the 60-second HeyGen timeout. When `KOKORO_ENDPOINT` is set, an internal job tries that free local voice first (`POST` JSON `{text, voice, speed}`, response body is audio). If it is missing or fails, the job uses the free HeyGen voice already configured on the worker. Customers still receive only HeyGen.

Scenes are concatenated in groups of 8, then the groups are joined without a second full-size filter graph. Subtitles, the end card, loudness of -14 LUFS, and the number rule are the same passes the short jobs use.

The migration is `prisma/migrations/20261129200000_long_video_privilege/migration.sql`. It only adds columns. It is not applied from this branch.
