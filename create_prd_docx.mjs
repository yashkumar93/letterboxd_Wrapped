import fs from 'fs';
import JSZip from 'jszip';

const out = 'C:/Users/Asus/Downloads/letterboxd_Wrapped-main/letterboxd_Wrapped-main/Letterboxd_Wrapped_PRD.docx';
const esc = (s) => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const run = (text, bold=false, color='000000', size=20) => `<w:r><w:rPr>${bold?'<w:b/>':''}<w:color w:val="${color}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
const p = (text='', style='Normal', opts={}) => {
  const align = opts.align ? `<w:jc w:val="${opts.align}"/>` : '';
  const keep = opts.keep ? '<w:keepNext/>' : '';
  const page = opts.pageBreak ? '<w:br w:type="page"/>' : '';
  const prefix = opts.prefix ? run(opts.prefix,true,'243B53',20) : '';
  return `<w:p><w:pPr><w:pStyle w:val="${style}"/>${align}${keep}</w:pPr>${page}${prefix}${run(text,false,'000000',opts.size||20)}</w:p>`;
};
const richP = (parts, style='Normal') => `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${parts.map(x=>run(x[0],x[1]||false,x[2]||'000000',x[3]||20)).join('')}</w:p>`;
const bullet = (text, level=0) => `<w:p><w:pPr><w:pStyle w:val="ListBullet${level?'2':''}"/></w:pPr>${run(text,false,'000000',20)}</w:p>`;
const numbered = (text) => `<w:p><w:pPr><w:pStyle w:val="ListNumber"/></w:pPr>${run(text,false,'000000',20)}</w:p>`;
const table = (headers, rows) => {
  const cols = headers.length;
  const widths = cols===2 ? [2200,7600] : cols===3 ? [1800,4200,3400] : [1200,2100,2900,2800];
  const grid = widths.map(w=>`<w:gridCol w:w="${w}"/>`).join('');
  const row = (cells, header=false, idx=0) => `<w:tr>${cells.map((c,i)=>`<w:tc><w:tcPr><w:tcW w:w="${widths[i]||2200}" w:type="dxa"/><w:shd w:fill="${header?'243B53':(idx%2?'F3F6F9':'FFFFFF')}"/><w:tcMar><w:top w:w="90" w:type="dxa"/><w:start w:w="110" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:end w:w="110" w:type="dxa"/></w:tcMar></w:tcPr><w:p><w:rPr></w:rPr>${run(c,header,'FFFFFF',17)}</w:p></w:tc>`).join('')}</w:tr>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="9800" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="6" w:color="D9D9D9"/><w:left w:val="single" w:sz="6" w:color="D9D9D9"/><w:bottom w:val="single" w:sz="6" w:color="D9D9D9"/><w:right w:val="single" w:sz="6" w:color="D9D9D9"/><w:insideH w:val="single" w:sz="6" w:color="D9D9D9"/><w:insideV w:val="single" w:sz="6" w:color="D9D9D9"/></w:tblBorders></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${row(headers,true,0)}${rows.map((r,i)=>row(r,false,i)).join('')}</w:tbl>${p('','Normal')}`;
};
const req = (id,title,desc,accept) => p(`${id}  ${title}\n${desc}\nAcceptance criteria: ${accept}`,'Req');
const blocks = [];
const H1 = t=>blocks.push(p(t,'Heading1',{keep:true}));
const H2 = t=>blocks.push(p(t,'Heading2',{keep:true}));
const H3 = t=>blocks.push(p(t,'Heading3',{keep:true}));
const P = t=>blocks.push(p(t));
const BP = (arr)=>arr.forEach(x=>blocks.push(bullet(x)));
const NP = (arr)=>arr.forEach(x=>blocks.push(numbered(x)));
const T = (h,r)=>blocks.push(table(h,r));
const BR = ()=>blocks.push(p('', 'Normal', {pageBreak:true}));

blocks.push(p('Letterboxd Wrapped Product Requirements Document','Title',{keep:true}));
blocks.push(richP([['A cinematic year in review generated from Letterboxd data',false,'40BCF4',28]],'Subtitle'));
P('Version 1.0  |  Product baseline derived from the current Next.js implementation  |  4 December 2026');
H2('Purpose');
P('This PRD describes the product behavior, user experience, data contracts, analytics, integrations, constraints, and delivery requirements for Letterboxd Wrapped. It is written from the current codebase so it can serve both as a product specification and as a shared reference for future improvements.');
H2('Product thesis');
P('Turn a raw Letterboxd export into a private, emotionally resonant, shareable story about a person’s year in cinema. The product should make the user feel understood as a viewer, not merely counted as a viewer.');
H2('Document status');
T(['Attribute','Value'],[['Product','Letterboxd Wrapped'],['Primary surface','Responsive web application'],['Current stack','Next.js 16, React 19, TypeScript, Tailwind CSS, Framer Motion'],['Data sources','Letterboxd CSV or ZIP export; TMDB enrichment; optional Gemini review analysis'],['Primary output','Full-screen animated story sequence and downloadable recap PNG'],['Audience','Letterboxd users and cinephiles']]);
BR();

H1('Contents');
['1. Executive summary','2. Product context and problem','3. Goals and non goals','4. Users and use cases','5. End to end experience','6. Functional requirements','7. Data and analytics specification','8. Integrations and technical behavior','9. Non functional requirements','10. Error handling and edge cases','11. Success metrics','12. Delivery plan','13. Risks and open questions','Appendix A. Codebase traceability'].forEach((x,i)=>blocks.push(numbered(x)));
BR();

H1('1. Executive summary');
P('Letterboxd Wrapped is a client-led web experience that accepts a Letterboxd diary export, identifies the user’s most active calendar year, calculates a set of viewing statistics, enriches selected movies with TMDB artwork and genre metadata, optionally analyzes written reviews with Gemini, and presents the result as an animated, full-screen story sequence.');
P('The current implementation is intentionally lightweight: it has no account system, no persistent user data store, no server-side profile, and no product-level sharing service. The user supplies an export, the browser processes the diary, API routes proxy third-party lookups, and the final recap can be saved locally as a PNG. The main product opportunity is to preserve this low-friction privacy model while making the analytical rules more explicit, resilient, and testable.');

H1('2. Product context and problem');
P('Letterboxd exports are rich but operationally awkward. Users can see individual diary entries, ratings, reviews, and watchlist items, but the export is not itself a narrative artifact. A year-end reflection requires manual sorting, calculation, and interpretation. The product addresses that gap by converting structured activity into a sequence of visual moments: identity, volume, time spent, taste, rhythm, personality, written voice, unfinished watchlist, and a final keepsake.');
H2('The product must solve three user problems');
BP(['I have the data but do not want to clean or analyze it manually.','I want more than totals; I want an interpretation of my taste and viewing habits.','I want an experience that feels cinematic and is easy to revisit or share.']);
H2('Product principles');
BP(['Low friction: one upload should be enough to start.','Private by default: do not require an account or persist exports.','Narrative first: numbers should be staged as a story rather than a dashboard.','Graceful degradation: missing enrichment or optional files should not prevent a recap.','Earned personalization: labels and AI output must be grounded in the supplied data.']);

H1('3. Goals and non goals');
H2('Goals');
BP(['Accept a standard Letterboxd diary CSV and full ZIP export.','Automatically identify the year with the most diary entries.','Generate reliable core statistics from the selected year.','Add recognizable film posters and top genre context when TMDB is available.','Generate a personal cinema archetype from deterministic rules.','Use written reviews to generate an optional review persona.','Present results as an animated, navigable story with pause, audio, keyboard, click, and close controls.','Allow the user to download a recap card locally.']);
H2('Non goals for the current product');
BP(['Replacing Letterboxd as a diary, rating, or social network.','Editing or writing back to the user’s Letterboxd account.','Guaranteeing exact runtime totals; the current implementation estimates two hours per film.','Building a persistent user profile, login, subscription, or multi-year archive.','Providing a complete TMDB catalog or a comprehensive genre taxonomy.','Using AI to make high-stakes decisions; the AI output is entertainment and reflection only.']);

H1('4. Users and use cases');
T(['User','Need','Expected outcome'],[['Annual cinephile','Reflect on a year of watching','A polished personal recap with memorable stats and a shareable image'],['Casual Letterboxd user','Understand what they watched without manual analysis','A simple upload-to-story flow with plain-language insights'],['Review writer','See a pattern in their critical voice','A review persona grounded in their written reviews'],['Product or design team','Use the existing behavior as a stable baseline','Clear requirements, rules, states, and acceptance tests']]);
H2('Primary use case');
NP(['User downloads a Letterboxd export.','User opens Letterboxd Wrapped and uploads a ZIP or diary CSV.','The app validates the file, parses available datasets, and selects the target year.','The app enriches selected films and calculates the recap.','The user watches the story, navigates at their own pace, and downloads the summary card.','The user closes the experience or resets to upload another export.']);

H1('5. End to end experience');
T(['Phase','User sees','System behavior','Exit condition'],[['Upload','Hero, explanation, upload CTA, export instructions','Accept ZIP or CSV; show local validation errors','Valid diary found and processing begins'],['Processing','Processing label and cinematic transition','Parse diary, detect year, calculate stats, call TMDB, optionally call Gemini','Data object assembled or error shown'],['Countdown','Film countdown animation','Preload poster images where available','Countdown completes'],['Curtains','Theatrical curtain opening','Transition only','Stories become visible'],['Stories','Full-screen slides, progress bars, controls','Auto-advance every 5 seconds; pause and navigation supported','Final slide reached or user closes'],['Recap','Summary card and download CTA','Render card to PNG at 2x scale using html2canvas','PNG download begins or error alert shown'],['Outro','Year-end sign-off and next-year prompt','Display closing animation and creator link','User resets or leaves']]);
H2('Story slide inventory');
T(['Order','Slide','Condition','Content'],[['1','Title','Always','Username when available, Year in Cinema, selected year'],['2','Total films','Always','Films watched in the selected year'],['3','Hours','Always','Estimated hours using two hours per film'],['4','Top rated films','When TMDB/top-rated data exists','Up to four poster cards'],['5','Genre distribution','When TMDB returns genres','Top five genre donut chart'],['6','Favorite day','Always','Weekday bar chart and busiest weekday'],['7','Rating style','Always','Average rating, generous/balanced/harsh label, highest-rated list'],['8','Cinema archetype','Always','Deterministic archetype, emoji, tagline'],['9','Review persona or reviews','Persona if AI succeeds; otherwise top reviews if present','AI persona or up to three review excerpts'],['10','Watchlist','When watchlist data exists','Count and five oldest watchlist entries'],['11','Recap card','Always','Downloadable summary card'],['12','Outro','Always','Closing message and next-year prompt']]);

H1('6. Functional requirements');
H2('6.1 Import and validation');
blocks.push(req('FR-01','Upload Letterboxd export','The product shall accept a .zip export or a standalone .csv file through the upload control. The ZIP path shall locate diary.csv by filename suffix, allowing nested folders in the archive.','A valid ZIP containing diary.csv begins processing; a valid CSV is read directly; other extensions are rejected with a clear message.'));
blocks.push(req('FR-02','Extract optional datasets','When present in a ZIP, the product shall parse profile.csv for a display name, reviews.csv for written reviews and rewatch flags, and watchlist.csv for unwatched items.','Missing optional files do not block the recap and simply remove dependent slides or fields.'));
blocks.push(req('FR-03','Validate minimum diary volume','The product shall reject an empty diary and shall require at least five entries in the detected target year.','The user sees an actionable error naming the year and count and can upload another file.'));
blocks.push(req('FR-04','Handle malformed or unsupported files','The product shall show a non-blocking inline error for unreadable ZIP files, missing diary.csv, unsupported extensions, or parse failures.','The page remains usable and the upload control can be retried without a reload.'));
H2('6.2 Year selection and core insights');
blocks.push(req('FR-05','Detect target year','The product shall select the calendar year with the greatest number of valid diary dates. The year shall be inferred from Date, not from the film release year.','All downstream stats and story copy use the inferred diary year.'));
blocks.push(req('FR-06','Calculate core statistics','The product shall calculate total films, unique films, rewatches, rewatch percentage, average rating, and estimated hours.','The recap displays the same values consistently across all slides and the summary card.'));
blocks.push(req('FR-07','Calculate viewing rhythm','The product shall count views by month and day of week and identify the busiest month and busiest weekday.','The favorite day slide renders seven weekday bars and highlights the maximum.'));
blocks.push(req('FR-08','Identify highly rated films','The product shall select rated entries at or above the configured threshold, sort them descending by rating, and use the top subset for the rating slide and poster enrichment.','The rating slide never shows more than five titles; poster enrichment never requires more than four top titles.'));
H2('6.3 Personalization and enrichment');
blocks.push(req('FR-09','Assign cinema archetype','The product shall assign one of five archetypes using deterministic precedence: Marathoner at 100+ films; Comfort Rewinder at 30%+ rewatches; Chaos Curator at rating volatility above 0.5; Prestige Purist at average rating 4.0+; Emotional Explorer otherwise.','The same input produces the same archetype and evidence text.'));
blocks.push(req('FR-10','Enrich movies with TMDB','The product shall request poster and genre metadata for up to 20 movies, using the supplied film year first and retrying without the year when necessary.','A TMDB miss returns a null poster/empty genre list and does not block the experience.'));
blocks.push(req('FR-11','Calculate genre distribution','The product shall aggregate returned genre labels, keep the top five, and normalize displayed percentages to exactly 100% after rounding.','The donut chart and summary card use the same top genre.'));
blocks.push(req('FR-12','Analyze review persona','When valid reviews exist and Gemini is configured, the product shall request a structured persona containing a title, summary, and three to five signals.','Successful AI output adds a persona slide; invalid or unavailable AI output falls back to reviews or omits the optional slide.'));
H2('6.4 Story interaction and export');
blocks.push(req('FR-13','Run full-screen story','The product shall present slides in a full-screen black canvas with animated transitions, progress indicators, and subtle particle background.','The story is readable on desktop and mobile widths and does not scroll horizontally.'));
blocks.push(req('FR-14','Auto-advance and pause','The active story slide shall advance automatically after approximately five seconds. The user shall be able to pause and resume the timer.','Paused state freezes progress and slide changes until resumed.'));
blocks.push(req('FR-15','Navigate slides','The user shall navigate backward and forward through click zones and ArrowLeft/ArrowRight keys. Escape shall return to upload.','Navigation respects first/last slide bounds and resets progress on slide change.'));
blocks.push(req('FR-16','Control soundtrack','The story shall expose a music toggle using the supplied remote audio source, with autoplay enabled where browser policy allows.','Audio can be toggled independently of slide timing; failure to load audio does not block stories.'));
blocks.push(req('FR-17','Download recap image','The user shall be able to render the summary card to a PNG named for the selected year.','The download uses a 2x render scale, CORS-safe image handling, and an understandable failure alert.'));
blocks.push(req('FR-18','Reset and repeat','The user shall be able to close the story and return to the initial upload experience.','All derived state is cleared and a new export can be processed in the same session.'));

H1('7. Data and analytics specification');
H2('7.1 Input contracts');
T(['Dataset','Required fields','Used for','Notes'],[['diary.csv','Date, Name, Year, Rating, Rewatch','Core stats, year, rhythm, archetype','Rating may be blank; Rewatch is interpreted as yes/no'],['profile.csv','Given Name or Username','Personalized title and recap card','Given Name takes precedence'],['reviews.csv','Date, Name, Year, Rating, Review, Rewatch','Review slide, rewatch highlights, AI persona','Reviews shorter than 10 characters are excluded from analysis'],['watchlist.csv','Date, Name, Year','Watchlist slide','The five oldest entries are retained']]);
H2('7.2 Metric definitions');
T(['Metric','Definition','Known limitation'],[['Total films','Count of diary entries in selected year','Multiple diary rows count as separate viewing events'],['Unique films','Count of distinct Name values','Title normalization is not performed'],['Estimated hours','Total films multiplied by 2','Not based on actual film runtimes'],['Average rating','Mean of non-null diary ratings, rounded to two decimals','Ratings are assumed to be on a five-point scale'],['Rewatch percentage','Rewatch entries divided by total entries, rounded to whole percent','Only explicit yes values are counted'],['Busiest day','Weekday with the greatest number of entries','Ties resolve by the existing sort order'],['Top genre','Most frequent genre among returned TMDB sample','Genre coverage is based on up to 20 enriched films, not the full diary'],['Rating volatility','Standard deviation of rated entries normalized by 2.5 and capped at 1','Requires at least five rated films for a meaningful profile']]);
H2('7.3 Derived data object');
P('The assembled recap object contains: filtered diary entries, selected year, MovieStats, ViewingDistribution, Archetype, highly rated films, top movies with poster URLs, genre distribution, optional username, optional top reviews, optional rewatched films, optional watchlist items, and optional ReviewPersona. This object is the single source of truth for slide rendering.');

H1('8. Integrations and technical behavior');
T(['Integration','Purpose','Request behavior','Failure behavior'],[['TMDB API','Poster and genre enrichment','Server route supports single GET and batch POST; batch limited to 20 movies','Null posters and empty genres; story continues'],['Gemini 2.5 Flash','Review persona generation','Server route filters short reviews and requests strict JSON','Fallback persona or regular review slide; no user-facing hard failure'],['Vercel Analytics','Anonymous product analytics','Analytics component mounted in root layout','Should not affect core experience if unavailable'],['Cloudinary audio','Background soundtrack','Remote FLAC source loaded by music control','User can continue without audio']]);
H2('Environment variables');
BP(['TMDB_API_KEY: required for poster and genre enrichment.','GEMINI_API_KEY: required for AI review persona generation.','No client-side exposure of these keys is permitted; calls must remain behind server routes.']);
H2('Privacy behavior');
P('Diary and optional export files are read in the browser. The current implementation sends only the selected movie lookup payload to the TMDB route and, when reviews exist, sends review content to the Gemini route for analysis. The product should communicate this distinction clearly: the export is not stored by the app, but written reviews may be transmitted to the configured AI provider when the persona feature is used.');

H1('9. Non functional requirements');
T(['Category','Requirement'],[['Performance','Initial upload processing should show immediate feedback; poster requests should be bounded; image preloading must not prevent the story from starting if an image fails.'],['Reliability','Optional integrations must degrade gracefully. A TMDB or Gemini outage must not prevent core stats and deterministic slides.'],['Accessibility','Use semantic headings and buttons, keyboard navigation, visible focus states, alt text for posters, reduced-motion support, and readable contrast.'],['Responsive design','Support mobile portrait story viewing and desktop upload/recap layouts without horizontal overflow.'],['Security','Keep API keys server-side, validate request shapes, limit batch size, and avoid logging raw review content in production.'],['Maintainability','Centralize metric definitions, add automated tests for parsing and archetype precedence, and keep slide conditions explicit.'],['Brand','Use the Letterboxd-inspired green, orange, and blue dot motif while retaining the non-affiliation disclaimer.']]);

H1('10. Error handling and edge cases');
T(['Scenario','Expected result','Priority'],[['ZIP has no diary.csv','Inline error; remain on upload','P0'],['Diary parses to zero rows','Error; no story transition','P0'],['Detected year has fewer than five entries','Error naming the year and count','P0'],['No valid dates','Fallback year is current year, then minimum-volume validation applies','P1'],['No ratings','Average rating is 0; rating style still renders; highest-rated list is empty','P1'],['No TMDB key or service failure','Poster slide may be omitted; genre slide omitted; core story remains','P0'],['No reviews or short reviews only','No AI request; optional persona/review slide omitted','P1'],['Gemini returns malformed JSON','Use fallback persona; do not break story','P1'],['Poster URL fails to load','Use missing-image treatment and continue','P1'],['Audio blocked by browser','Show control; allow manual playback or silent experience','P2'],['User presses Escape during story','Reset all state to upload','P1'],['Tie for busiest weekday or year','Use deterministic existing order and document behavior','P2']]);

H1('11. Success metrics');
P('The product should be evaluated on whether users can reach a meaningful recap quickly and whether the result feels worth sharing. Recommended instrumentation and targets are below; the current codebase only mounts Vercel Analytics and does not yet emit these product events.');
T(['Metric','Definition','Initial target'],[['Upload completion rate','Valid uploads that reach first story slide divided by upload attempts','>= 90% for valid exports'],['Time to first story','Seconds from file selection to story start','Median <= 8 seconds excluding external outage'],['Story completion rate','Sessions reaching recap slide divided by story starts','>= 60%'],['Recap download rate','Sessions downloading PNG divided by story starts','>= 25%'],['Optional feature coverage','Share of ZIP uploads with profile, reviews, or watchlist data','Track baseline'],['Integration fallback rate','TMDB/Gemini failures divided by integration attempts','Track and alert on regressions'],['Accessibility defect rate','Critical issues found in keyboard, contrast, motion, and screen reader QA','0 known P0/P1 issues at release']]);
H2('Recommended events');
BP(['upload_started','upload_rejected with reason','processing_completed with optional-data flags','story_started','slide_viewed with slide key','story_paused and story_resumed','recap_download_succeeded or recap_download_failed','story_reset']);

H1('12. Delivery plan');
T(['Phase','Scope','Exit criteria'],[['Phase 1: Baseline hardening','Parser tests, metric tests, archetype precedence tests, request validation, encoding cleanup','Core calculations are deterministic and regression-tested'],['Phase 2: Experience quality','Loading states, accessibility pass, reduced-motion validation, mobile layout QA, better missing-poster treatment','Story is usable across supported browsers and screen sizes'],['Phase 3: Trust and privacy','Clear data handling copy, production-safe logging, AI disclosure, retention review','User understands what stays local and what leaves the browser'],['Phase 4: Sharing and growth','Shareable image improvements, optional direct share, richer event instrumentation, annual comparison','Users can save/share results and the team can measure the funnel']]);

H1('13. Risks and open questions');
H2('Risks');
BP(['Runtime estimation is intentionally approximate and may be interpreted as factual.','Genre analysis samples only a subset of the diary and can misrepresent the full year.','AI persona output may feel generic or overconfident if review volume is low.','Third-party APIs introduce latency, rate limits, cost, and availability risk.','Remote audio and poster assets can be blocked by browser policy or network conditions.','Some CSV parsing paths use lightweight custom parsing for optional files and may be sensitive to unusual quoting or line endings.']);
H2('Open questions');
BP(['Should the user choose a year instead of always using the most active year?','Should estimated hours be replaced with TMDB runtime data when available?','Should genre percentages be computed from the complete diary through a larger enrichment pipeline?','Should the AI persona require an explicit opt-in because review text is sent to an external provider?','Should users be able to share individual slides, not only the recap card?','Should the product support multiple exports or compare years in a future version?','What is the supported browser matrix and minimum device performance for particle and animation effects?']);

H1('Appendix A. Codebase traceability');
P('The following implementation areas are the source of the requirements in this document:');
T(['Area','Implementation evidence','PRD coverage'],[['Experience orchestration','src/app/page.tsx','Phases, story navigation, slide inventory, recap download'],['File import','src/components/FileUpload.tsx','ZIP/CSV support, optional datasets, validation behavior'],['Analytics logic','src/lib/analytics.ts','Parsing, year detection, stats, distribution, archetypes, taste profile'],['Data contracts','src/lib/types.ts','DiaryEntry, MovieStats, GenreCount, ViewingDistribution, Archetype, TasteProfile'],['Genre visualization','src/components/GenreDonutChart.tsx','Top-five genre normalization, colors, donut chart'],['TMDB proxy','src/app/api/tmdb/route.ts','Single and batch lookup, genre map, fallback behavior'],['Review analysis proxy','src/app/api/analyze-reviews/route.ts','Gemini prompt, JSON contract, fallback persona'],['Styling and accessibility hooks','src/app/globals.css and src/app/layout.tsx','Dark theme, reduced motion, skip link, metadata, analytics']]);
P('Implementation note: this PRD captures current behavior and product intent together. Where the code uses an approximation or a graceful fallback, the limitation is explicitly called out so future changes can be prioritized rather than mistaken for a guaranteed product promise.');

const body = blocks.join('');
const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos"/><w:sz w:val="20"/></w:rPr></w:rPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:after="120" w:line="270" w:lineRule="auto"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="240"/></w:pPr><w:rPr><w:rFonts w:ascii="Aptos Display" w:hAnsi="Aptos Display"/><w:b/><w:color w:val="000000"/><w:sz w:val="50"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:rPr><w:color w:val="40BCF4"/><w:sz w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="260" w:after="100"/></w:pPr><w:rPr><w:b/><w:color w:val="000000"/><w:sz w:val="32"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="80"/></w:pPr><w:rPr><w:b/><w:color w:val="1F2937"/><w:sz w:val="25"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="150" w:after="50"/></w:pPr><w:rPr><w:b/><w:color w:val="243B53"/><w:sz w:val="21"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Req"><w:name w:val="Requirement"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="160" w:after="80"/></w:pPr><w:rPr><w:color w:val="000000"/><w:sz w:val="20"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListBullet"><w:name w:val="List Bullet"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="360" w:hanging="180"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="ListBullet2"><w:name w:val="List Bullet 2"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="720" w:hanging="180"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="ListNumber"><w:name w:val="List Number"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="360" w:hanging="180"/></w:pPr></w:style>
</w:styles>`;
const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>${body}
<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1037" w:right="1181" w:bottom="1008" w:left="1181" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr>
</w:body></w:document>`;
const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`;
const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;
const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Letterboxd Wrapped Product Requirements Document</dc:title><dc:subject>Detailed PRD derived from the Letterboxd Wrapped codebase</dc:subject><dc:creator>OpenAI</dc:creator><cp:keywords>Letterboxd, Wrapped, PRD</cp:keywords></cp:coreProperties>`;
const zip = new JSZip();
zip.file('[Content_Types].xml',contentTypes); zip.folder('_rels').file('.rels',rels); zip.folder('word').file('document.xml',documentXml).file('styles.xml',styles); zip.folder('word').folder('_rels').file('document.xml.rels',docRels); zip.folder('docProps').file('core.xml',core);
zip.generateNodeStream({type:'nodebuffer',streamFiles:true}).pipe(fs.createWriteStream(out)).on('finish',()=>console.log(out));

