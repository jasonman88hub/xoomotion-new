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

Prices stay one-time USD packs: 1 video $9.90, 3 videos $24.90, 6 videos $39.90.

Each credit remembers the pack it came from. `CreditLedger.tier` is `pack1`, `pack3`, or `pack6`. The workspace looks at the highest tier still unused:

| Available credit | Narration styles | Background music |
| --- | --- | --- |
| $9.90 only | Locked. The default style (Professional) is used. | Locked. Tech upbeat is used. |
| $24.90 | The three styles can be chosen. | Locked. Tech upbeat is used. |
| $39.90 | The three styles can be chosen. | Tech upbeat, Warm storytelling, Calm corporate, or No music. |

Locked cards stay on screen, greyed, with a lock and an Upgrade to unlock link to pricing.

Rendering spends a credit that is allowed to pay for that video. A default style with default music can spend a $9.90 credit. A different narration style spends a $24.90 credit, or a $39.90 credit if that is all that qualifies. Any music choice other than Tech upbeat, including No music, spends a $39.90 credit. The cheaper qualifying credit is used first. One order can mix credits: Professional on a $9.90 credit and Friendly on a $24.90 credit, while both keep the same default music.
