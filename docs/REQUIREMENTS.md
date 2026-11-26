# XOOMOTION requirements

XOOMOTION turns a website or a PPT/PDF deck into a narrated explainer. Each rendered style is one video, in 16:9 and 9:16, and costs one credit. Script text stays private until that style is paid for.

## Background music

The new-video page includes a background-music picker. It uses the same card pattern as the narration-style picker: a name, one line of description, and a single selection. Copy exists in English, Simplified Chinese, and Traditional Chinese.

### Choices

1. Tech upbeat (科技轻快 / 科技輕快), for product demos and SaaS.
2. Warm storytelling (温暖叙事 / 溫暖敘事), for brand stories and lifestyle products.
3. Calm corporate (沉稳商务 / 沉穩商務), for B2B and company intros.
4. No music (不要音乐 / 不要音樂). Narration only.

**Default:** Tech upbeat is already selected when the page opens. The customer can switch to another bed, or to no music, before drafting. The hidden form value is `tech` even if the picker script does not run.

Music does not cost an extra credit. The choice is stored on the draft and copied onto every style rendered from that submission, so one order of three styles shares one bed.

Each licensed card has a Preview button. The button points at a placeholder path (`/audio/placeholders/...`). No audio file is committed in the repo. If the file is missing, the button reports that the preview is not on the server yet.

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
| fileKey | Future R2 object key, not a file in git |

The admin page **Music** lists these rows with the library, license, proof link, duration, and file key. "No music" is a customer choice, not a track, so it has no license row.

### Where the choice is saved

`Job.musicId` is `tech`, `warm`, `corporate`, or `none`. The customer video page shows it. The admin render queue shows it on each job. Sibling videos created from one style selection keep the same `musicId`.

## Plan tiers

Prices stay one-time USD packs: 1 video $9.90, 3 videos $24.90, 8 videos $59.90. The $59.90 product id in code stays `pack6`.

Each credit remembers the pack it came from. `CreditLedger.tier` is `pack1`, `pack3`, or `pack6`. The workspace looks at the highest tier still unused:

| Available credit | Narration styles | Video language | Voice | Background music |
| --- | --- | --- | --- | --- |
| $9.90 only | Locked. Professional is used. | English or Simplified Chinese (`en`, `zh-CN`). Traditional Chinese is not included. | Female or male. | Locked. Tech upbeat is used. Up to 60 seconds. |
| $24.90 | The three styles can be chosen. | English, Simplified Chinese, Japanese, Korean, and Spanish. | Young woman, young man, deep male, mature female, with a sample before render. | Tech upbeat, Warm storytelling, Calm corporate, or No music. Up to 60 seconds. |
| $59.90 | Same as $24.90. | All 12 languages. | Same as $24.90. | Same as $24.90. Up to 90 seconds. |

Japanese, Korean, and Spanish require a $24.90 or $59.90 credit. The other languages require a $59.90 credit. English and Simplified Chinese stay on $9.90 when the style is Professional and the music is Tech upbeat. The check is `requiredTier(style, music, language)` and the same rule is what `allocateCredits` spends. The new-video form greys the locked languages and links them to pricing. The draft API rejects a locked language before a job is created.

Music other than Tech upbeat, including No music, requires a $24.90 or $59.90 credit. The $59.90 pack includes everything in the $24.90 pack.

### Length

| Pack | Maximum, including the end card |
| --- | --- |
| $9.90 and $24.90 | 60 seconds |
| $59.90 | 90 seconds |

The draft targets that cap (`maxVideoSeconds` of the highest credit the account holds). A script estimated over 60 seconds can only be paid with a $59.90 credit. The render reads the credit that was actually spent and stops if the spoken audio, opening card, and end card pass that pack's cap. Nothing may pass 90 seconds.

The $9.90 pack stores `female` or `male`. The $24.90 and $59.90 packs store `young-woman`, `young-man`, `deep-male`, or `mature-female`. At draft time the server resolves that choice to a HeyGen id and saves it on `Job.voice`. Names are `HEYGEN_VOICE_EN_FEMALE`, `HEYGEN_VOICE_EN_YOUNG_WOMAN`, and the same pattern for each language. Chinese can share `HEYGEN_VOICE_ZH_FEMALE` and the other suffixes. A language-only id such as `HEYGEN_VOICE_EN` is still accepted when the specific name is unset. The render uses the stored id.

Sample clips live at `voices/<voiceId>/<language>.mp3` in R2. The new-video form plays `/api/voices/sample` for the selected language before a video is made. The sample line names XOOMOTION so the pronunciation map is what the customer hears.

Locked cards stay on screen, greyed, with a lock and an Upgrade to unlock link to pricing.

Rendering spends a credit that is allowed to pay for that video. A default style with default music can spend a $9.90 credit. A different narration style spends a $24.90 credit, or a $59.90 credit if that is all that qualifies. Any music choice other than Tech upbeat, including No music, spends a $59.90 credit. The cheaper qualifying credit is used first. One order can mix credits: Professional on a $9.90 credit and Friendly on a $24.90 credit, while both keep the same default music.
