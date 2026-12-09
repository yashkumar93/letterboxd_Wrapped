# Credits for Letterboxd users

Run `npm ci` and `npm run dev` to open the app locally. Use `npm run build` and `npm start` for production.

Enter a Letterboxd username for a shareable recap based on recent public diary entries. The preview shows the dates it covers. To include the rest of the diary, open “Want to know more about your year?” and choose a Letterboxd export ZIP or diary.csv. The app keeps the diary in browser memory, uses Watched Date when present and offers every available year plus an all-time edition for uploaded data. Reloading clears the recap.

Use **Cinema music** in the header to start the original ambient score. It plays from the landing page through the recap and changes with each act. The browser synthesizes the music locally. Calm mode and hidden tabs pause playback.

## Optional server features

| Setting | Purpose |
| --- | --- |
| `SHARE_SIGNING_KEY` | Set a stable random server secret for signed summary links and their preview images. Rotating the key invalidates existing links. |
| `ENABLE_REVIEW_AI=true` and `GEMINI_API_KEY` | Enable optional server review analysis. The viewer must turn off No-AI mode and approve the displayed payload. |
| `NEXT_PUBLIC_ENABLE_VIDEO=false` | Disable video export at build time. PNG export remains available. |
| `ENABLE_FUNNEL=true` | Record consented event names in the application logs. Events are counted once per browser session in the open page. |

The opt-in funnel counts imports, reveals, completed stories, exports, invitations and referred reveals. Divide exported sessions by completed sessions for a share-rate proxy. Divide referred reveals by reveals in the same period for a referral conversion estimate. A downloaded image provides no evidence of an actual social post.

## Catalog and artwork

Every browser fetches the same eight static film-index shards and a shared sheet of real poster thumbnails. A title missing from the index still contributes to diary counts, ratings and viewing dates. Runtime totals include matched screenings only. Original language describes the indexed production and cannot establish which audio or subtitle track a viewer used.

The historical TMDB snapshot comes from [The Movies Dataset](https://www.kaggle.com/datasets/rounakbanik/the-movies-dataset). The index uses its [movie metadata](https://github.com/sachinmasti/movie-data-cleaning/blob/main/movies_metadata.csv) and [film credits](https://huggingface.co/datasets/gaygaaa/TheMoviesDataset/blob/main/credits.csv), with supplemental [TMDB box-office records by ashen97](https://huggingface.co/datasets/ashen97/TMDB-box-office) adapted under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The additional poster references come from [eka416’s TMDB snapshot](https://huggingface.co/datasets/eka416/movies). Artwork uses real TMDB poster thumbnails. The catalog has limited recent-release and poster coverage. Crowd ratings represent the snapshot. Obscurity uses the percentile of TMDB vote counts in the catalog. Card rarity is a deterministic estimate.

Taste links carry aggregate scores, a 32-value MinHash sketch and optionally four titles in the URL fragment. Comparison runs locally. Signed public cards use a separate endpoint that accepts only the edition, archetype, screening count and serial number.

## Year-round editions

The edition picker includes January–June and monthly recaps. The production app has an installable web manifest and an offline shell. Monthly history and reminders are optional. Stored history contains local counts. Reminders appear inside Credits when it opens. Time Capsule exports an editable local file and uses the device date to gate the reveal in the app.

Quick Peek requests only the public Letterboxd RSS feed. Creator Kit accepts taste links directly and shares aggregate results. The awards edition uses the [98th Academy Awards nominees](https://www.oscars.org/oscars/ceremonies/2026) for its first ballot. Cinema Passport uses [Natural Earth country boundaries](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_110m_admin_0_countries.geojson). The optional on-device review persona uses the browser's local Prompt API when available.
