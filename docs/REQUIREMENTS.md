# XOOMOTION requirements

XOOMOTION turns a website or a PPT/PDF deck into a narrated explainer. Each rendered style is one video, in 16:9 and 9:16, and costs one credit. Script text stays private until that style is paid for.

## Background music

The new-video page lists six beds, grouped by style, plus Random (auto). Random is the default. The server picks one track the account's tier allows and stores that track id on the job, so a re-render keeps the same bed. Locked tracks stay on screen with a lock and the pack price, the same pattern as locked languages. Each card has a preview button. The files are in `public/audio/music/` and the attribution is `public/audio/music/CREDITS.md`.

### Tracks

| Id | Title | Style | Pack |
| --- | --- | --- | --- |
| tech-arpent | Arpent, Kevin MacLeod | Tech | $9.90 and up |
| tech-chronos | Chronos, Alexander Nakarada | Tech | $9.90 and up |
| warm-city-sunshine | City Sunshine, Kevin MacLeod | Warm | $24.90 and up |
| warm-advertime | Advertime, Rafael Krux | Warm | $24.90 and up |
| corporate-inspiration | Inspiration, Rafael Krux | Corporate | $59.90 |
| corporate-tech-talk | Tech Talk, Kevin MacLeod | Corporate | $59.90 |

So the packs include 2, 4, and 6 tracks. R2 keys are `music/<style>/<id>.mp3`. `scripts/upload-music-r2.ts` uploads the previews. Do not run it against production until this change is approved.

Jobs saved as `tech` or `tech-upbeat` render Arpent. `warm` and `warm-story` render City Sunshine. `corporate` and `calm-corporate` render Inspiration. `none` stays narration only.

The bed starts at 0, is trimmed or crossfade-looped to the picture, and fades out over the last 1.8 seconds. The render fails if the fitted bed is more than 0.1 seconds off the video.

### Auto-ducking

When a track is chosen, the render mixes it under the narration. The spec lives in `worker/music.ts` and is exported for the encoder as `musicMixFilter` in `worker/encode.ts`.

- Narration is the sidechain key.
- The music bed is lowered to about **-18 dB** under speech, and no quieter than **-20 dB**.
- Attack is 80 ms and release is 400 ms, so the bed comes back in the gaps without covering the voice.
- The ffmpeg graph uses `sidechaincompress`, then `amix`.
- "No music" skips the music input.

The worker does not fetch a track until a licensed file exists at that job's R2 key. The filter is the contract for that step.

### Licensing

Only royalty-free tracks with a commercial-use license. Nothing copyrighted is downloaded or bundled.

`MusicTrack` stores the license record:

| Field | Meaning |
| --- | --- |
| id | Stable catalog id |
| mood | `tech`, `warm`, or `corporate` |
| title | Catalog title |
| sourceLibrary | Where the track is licensed from |
| licenseType | The license name |
| licenseUrl | Public proof of that license |
| durationSec | Length in seconds |
| fileKey | R2 object key. The same audio is also committed for preview. |

The admin page **Music** lists these rows with the library, license, proof link, duration, and file key. "No music" is a customer choice, not a track, so it has no license row.

### Where the choice is saved

`Job.musicId` is a track id, or `none`. The customer video page shows the title. The admin render queue shows it on each job. Sibling videos created from one style selection keep the same `musicId`.

## Plan tiers

Prices stay one-time USD packs: 1 video $9.90, 3 videos $24.90, 8 videos $59.90. The $59.90 product id in code stays `pack6`.

Each credit remembers the pack it came from. `CreditLedger.tier` is `pack1`, `pack3`, or `pack6`. The workspace looks at the highest tier still unused:

| Available credit | Narration styles | Video language | Voice | Background music |
| --- | --- | --- | --- | --- |
| $9.90 only | Locked. Professional is used. | English or Simplified Chinese (`en`, `zh-CN`). Traditional Chinese is not included. | Female or male. | 2 tech tracks, or Random among those two. Up to 60 seconds. |
| $24.90 | The three styles can be chosen. | English, Simplified Chinese, Japanese, Korean, and Spanish. | Young woman, young man, deep male, mature female, with a sample before render. | 4 tracks: the tech pair and the warm pair. Up to 60 seconds. |
| $59.90 | Same as $24.90. | All 12 languages. | Same as $24.90. | All 6 tracks. Up to 90 seconds. |

Japanese, Korean, and Spanish require a $24.90 or $59.90 credit. The other languages require a $59.90 credit. English and Simplified Chinese stay on $9.90 when the style is Professional and the music is a tech track. The check is `requiredTier(style, music, language)` and the same rule is what `allocateCredits` spends. The new-video form locks languages and music the pack does not include. The draft API rejects a locked language or a locked track before a job is created.

A warm track needs a $24.90 or $59.90 credit. A corporate track needs a $59.90 credit. The $59.90 pack includes the $24.90 tracks as well.

### Length

| Pack | Maximum, including the end card |
| --- | --- |
| $9.90 and $24.90 | 60 seconds |
| $59.90 | 90 seconds |

The draft targets that cap (`maxVideoSeconds` of the highest credit the account holds). A script estimated over 60 seconds can only be paid with a $59.90 credit. The script generator trims to stay under the cap. It does not pad a short script up to a floor.

A superadmin can choose a target up to 15 minutes, and can grant that privilege to one account with a max of 15 minutes. Customer packs stay at 60–70 seconds, or 90–120 seconds on the $59.90 pack. See `docs/long-video.md`. A superadmin long video spends no credit and creates no order.

The render measures the finished file and will not deliver it outside this window: 60–70 seconds for a $9.90 or $24.90 credit, and 90–120 seconds for a $59.90 credit. A file outside the window fails the job, returns the credit, emails the customer, and alerts an admin. The voice must be HeyGen. Loudness must be within 1 LU of -14 LUFS. A block or captcha frame is not delivered. A chosen music bed must be present. `none` is still an explicit customer choice.

The $9.90 pack stores `female` or `male`. The $24.90 and $59.90 packs store `young-woman`, `young-man`, `deep-male`, or `mature-female`. At draft time the server resolves that choice to a HeyGen id and saves it on `Job.voice`. Names are `HEYGEN_VOICE_EN_FEMALE`, `HEYGEN_VOICE_EN_YOUNG_WOMAN`, and the same pattern for each language. Chinese can share `HEYGEN_VOICE_ZH_FEMALE` and the other suffixes. A language-only id such as `HEYGEN_VOICE_EN` is still accepted when the specific name is unset. The render uses the stored id.

Sample clips live at `voices/<voiceId>/<language>.mp3` in R2. The new-video form plays `/api/voices/sample` for the selected language before a video is made. The sample line names XOOMOTION so the pronunciation map is what the customer hears.

Locked cards stay on screen, greyed, with a lock and an Upgrade to unlock link to pricing.

Rendering spends a credit that is allowed to pay for that video. A Professional video with a tech track can spend a $9.90 credit. A different narration style, a warm track, or a longer language list spends a higher credit. A corporate track spends a $59.90 credit. The cheaper qualifying credit is used first.
