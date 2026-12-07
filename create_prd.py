from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.style import WD_STYLE_TYPE
from pathlib import Path

BASE = Path(r"C:\Users\Asus\Downloads\letterboxd_Wrapped-main\letterboxd_Wrapped-main")
OUT = BASE / "Letterboxd_Wrapped_PRD.docx"

def set_cell_shading(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = tcPr.find(qn('w:shd'))
    if shd is None:
        shd = OxmlElement('w:shd'); tcPr.append(shd)
    shd.set(qn('w:fill'), fill)

def set_cell_border(cell, color="D9D9D9", sz="6"):
    tcPr = cell._tc.get_or_add_tcPr()
    borders = tcPr.first_child_found_in('w:tcBorders')
    if borders is None:
        borders = OxmlElement('w:tcBorders'); tcPr.append(borders)
    for edge in ('top','left','bottom','right','insideH','insideV'):
        tag='w:'+edge; el=borders.find(qn(tag))
        if el is None: el=OxmlElement(tag); borders.append(el)
        el.set(qn('w:val'),'single'); el.set(qn('w:sz'),sz); el.set(qn('w:space'),'0'); el.set(qn('w:color'),color)

def set_cell_margins(cell, top=100, start=120, bottom=100, end=120):
    tcPr=cell._tc.get_or_add_tcPr(); tcMar=tcPr.first_child_found_in('w:tcMar')
    if tcMar is None: tcMar=OxmlElement('w:tcMar'); tcPr.append(tcMar)
    for m,v in [('top',top),('start',start),('bottom',bottom),('end',end)]:
        el=tcMar.find(qn('w:'+m))
        if el is None: el=OxmlElement('w:'+m); tcMar.append(el)
        el.set(qn('w:w'),str(v)); el.set(qn('w:type'),'dxa')

def set_repeat_table_header(row):
    trPr=row._tr.get_or_add_trPr(); el=OxmlElement('w:tblHeader'); el.set(qn('w:val'),'true'); trPr.append(el)

def set_keep_with_next(p):
    p._p.get_or_add_pPr().append(OxmlElement('w:keepNext'))

def add_page_number(p):
    p.alignment=WD_ALIGN_PARAGRAPH.RIGHT
    run=p.add_run('Page ')
    a=OxmlElement('w:fldChar'); a.set(qn('w:fldCharType'),'begin')
    b=OxmlElement('w:instrText'); b.set(qn('xml:space'),'preserve'); b.text=' PAGE '
    c=OxmlElement('w:fldChar'); c.set(qn('w:fldCharType'),'end')
    run._r.extend([a,b,c])

def add_table(doc, headers, rows, widths=None):
    table=doc.add_table(rows=1, cols=len(headers)); table.alignment=WD_TABLE_ALIGNMENT.CENTER; table.style='Table Grid'
    hdr=table.rows[0]; set_repeat_table_header(hdr)
    for i,h in enumerate(headers):
        c=hdr.cells[i]; c.text=h; set_cell_shading(c,'243B53'); c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER; set_cell_margins(c)
        for p in c.paragraphs:
            for r in p.runs: r.font.bold=True; r.font.color.rgb=RGBColor(255,255,255); r.font.size=Pt(9)
    for ridx,row in enumerate(rows):
        cells=table.add_row().cells
        for i,val in enumerate(row):
            cells[i].text=str(val); set_cell_shading(cells[i],'F3F6F9' if ridx%2 else 'FFFFFF'); cells[i].vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER; set_cell_margins(cells[i])
            for p in cells[i].paragraphs:
                p.paragraph_format.space_after=Pt(2)
                for r in p.runs: r.font.size=Pt(8.5)
            set_cell_border(cells[i])
    for c in hdr.cells: set_cell_border(c,'B8C4CE')
    if widths:
        for row in table.rows:
            for i,w in enumerate(widths): row.cells[i].width=Inches(w)
    doc.add_paragraph().paragraph_format.space_after=Pt(2)
    return table

def add_bullets(doc, items, level=0):
    for item in items:
        p=doc.add_paragraph(style='List Bullet' if level==0 else 'List Bullet 2'); p.add_run(item)

def add_numbered(doc, items):
    for item in items: doc.add_paragraph(item, style='List Number')

def add_req(doc, rid, title, desc, accept):
    p=doc.add_paragraph(style='Heading 3'); p.add_run(f'{rid}  {title}'); set_keep_with_next(p)
    doc.add_paragraph(desc)
    p=doc.add_paragraph(); r=p.add_run('Acceptance criteria: '); r.bold=True; p.add_run(accept)

doc=Document(); sec=doc.sections[0]
sec.top_margin=Inches(0.72); sec.bottom_margin=Inches(0.7); sec.left_margin=Inches(0.82); sec.right_margin=Inches(0.82)
styles=doc.styles
styles['Normal'].font.name='Aptos'; styles['Normal'].font.size=Pt(10); styles['Normal']._element.rPr.rFonts.set(qn('w:ascii'),'Aptos'); styles['Normal']._element.rPr.rFonts.set(qn('w:hAnsi'),'Aptos')
styles['Normal'].paragraph_format.space_after=Pt(6); styles['Normal'].paragraph_format.line_spacing=1.08
for name,size,color in [('Title',25,'000000'),('Heading 1',16,'000000'),('Heading 2',12.5,'1F2937'),('Heading 3',10.5,'243B53')]:
    st=styles[name]; st.font.name='Aptos Display' if name!='Heading 3' else 'Aptos'; st.font.size=Pt(size); st.font.bold=True; st.font.color.rgb=RGBColor.from_string(color)
    st._element.rPr.rFonts.set(qn('w:ascii'),st.font.name); st._element.rPr.rFonts.set(qn('w:hAnsi'),st.font.name); st.paragraph_format.space_before=Pt(12 if name!='Title' else 0); st.paragraph_format.space_after=Pt(5)
if 'Small Note' not in styles:
    st=styles.add_style('Small Note',WD_STYLE_TYPE.PARAGRAPH); st.font.name='Aptos'; st.font.size=Pt(8); st.font.italic=True; st.font.color.rgb=RGBColor(90,100,110)
footer=sec.footer.paragraphs[0]; footer.text='Letterboxd Wrapped Product Requirements Document  |  Implementation baseline'; footer.runs[0].font.size=Pt(8); footer.runs[0].font.color.rgb=RGBColor(110,120,130); add_page_number(sec.footer.add_paragraph())

p=doc.add_paragraph(style='Title'); p.add_run('Letterboxd Wrapped Product Requirements Document')
p=doc.add_paragraph(); p.paragraph_format.space_after=Pt(18); r=p.add_run('A cinematic year in review generated from Letterboxd export data'); r.font.size=Pt(14); r.font.color.rgb=RGBColor(64,188,244)
doc.add_paragraph('Version 1.0  |  Product baseline derived from the current Next.js implementation  |  4 December 2026',style='Small Note')
doc.add_paragraph()
doc.add_paragraph('Purpose',style='Heading 2')
doc.add_paragraph('This PRD describes the product behavior, user experience, data contracts, analytics, integrations, constraints, and delivery requirements for Letterboxd Wrapped. It is written from the current codebase so it can serve both as a product specification and as a shared reference for future improvements.')
doc.add_paragraph('Product thesis',style='Heading 2')
doc.add_paragraph('Turn a raw Letterboxd export into a private, emotionally resonant, shareable story about a person’s year in cinema. The product should make the user feel understood as a viewer, not merely counted as a viewer.')
doc.add_paragraph('Document status',style='Heading 2')
add_table(doc,['Attribute','Value'],[('Product','Letterboxd Wrapped'),('Primary surface','Responsive web application'),('Current stack','Next.js 16, React 19, TypeScript, Tailwind CSS, Framer Motion'),('Data sources','Letterboxd CSV or ZIP export; TMDB enrichment; optional Gemini review analysis'),('Primary output','Full-screen animated story sequence and downloadable recap PNG'),('Audience','Letterboxd users and cinephiles')],[1.5,5.2])
doc.add_page_break()

doc.add_paragraph('Contents',style='Heading 1')
for item in ['1. Executive summary','2. Product context and problem','3. Goals and non goals','4. Users and use cases','5. End to end experience','6. Functional requirements','7. Data and analytics specification','8. Integrations and technical behavior','9. Non functional requirements','10. Error handling and edge cases','11. Success metrics','12. Delivery plan','13. Risks and open questions','Appendix A. Codebase traceability']: doc.add_paragraph(item,style='List Number')
doc.add_page_break()

doc.add_paragraph('1. Executive summary',style='Heading 1')
doc.add_paragraph('Letterboxd Wrapped is a client-led web experience that accepts a Letterboxd diary export, identifies the user’s most active calendar year, calculates a set of viewing statistics, enriches selected movies with TMDB artwork and genre metadata, optionally analyzes written reviews with Gemini, and presents the result as an animated, full-screen story sequence.')
doc.add_paragraph('The current implementation is intentionally lightweight: it has no account system, no persistent user data store, no server-side profile, and no product-level sharing service. The user supplies an export, the browser processes the diary, API routes proxy third-party lookups, and the final recap can be saved locally as a PNG. The main product opportunity is to preserve this low-friction privacy model while making the analytical rules more explicit, resilient, and testable.')

doc.add_paragraph('2. Product context and problem',style='Heading 1')
doc.add_paragraph('Letterboxd exports are rich but operationally awkward. Users can see individual diary entries, ratings, reviews, and watchlist items, but the export is not itself a narrative artifact. A year-end reflection requires manual sorting, calculation, and interpretation. The product addresses that gap by converting structured activity into a sequence of visual moments: identity, volume, time spent, taste, rhythm, personality, written voice, unfinished watchlist, and a final keepsake.')
doc.add_paragraph('The product must solve three user problems:',style='Heading 2')
add_bullets(doc,['I have the data but do not want to clean or analyze it manually.','I want more than totals; I want an interpretation of my taste and viewing habits.','I want an experience that feels cinematic and is easy to revisit or share.'])
doc.add_paragraph('Product principles',style='Heading 2')
add_bullets(doc,['Low friction: one upload should be enough to start.','Private by default: do not require an account or persist exports.','Narrative first: numbers should be staged as a story rather than a dashboard.','Graceful degradation: missing enrichment or optional files should not prevent a recap.','Earned personalization: labels and AI output must be grounded in the supplied data.'])

doc.add_paragraph('3. Goals and non goals',style='Heading 1')
doc.add_paragraph('Goals',style='Heading 2')
add_bullets(doc,['Accept a standard Letterboxd diary CSV and full ZIP export.','Automatically identify the year with the most diary entries.','Generate reliable core statistics from the selected year.','Add recognizable film posters and top genre context when TMDB is available.','Generate a personal cinema archetype from deterministic rules.','Use written reviews to generate an optional review persona.','Present results as an animated, navigable story with pause, audio, keyboard, click, and close controls.','Allow the user to download a recap card locally.'])
doc.add_paragraph('Non goals for the current product',style='Heading 2')
add_bullets(doc,['Replacing Letterboxd as a diary, rating, or social network.','Editing or writing back to the user’s Letterboxd account.','Guaranteeing exact runtime totals; the current implementation estimates two hours per film.','Building a persistent user profile, login, subscription, or multi-year archive.','Providing a complete TMDB catalog or a comprehensive genre taxonomy.','Using AI to make high-stakes decisions; the AI output is entertainment and reflection only.'])

doc.add_paragraph('4. Users and use cases',style='Heading 1')
add_table(doc,['User','Need','Expected outcome'],[('Annual cinephile','Reflect on a year of watching','A polished personal recap with memorable stats and a shareable image'),('Casual Letterboxd user','Understand what they watched without manual analysis','A simple upload-to-story flow with plain-language insights'),('Review writer','See a pattern in their critical voice','A review persona grounded in their written reviews'),('Product or design team','Use the existing behavior as a stable baseline','Clear requirements, rules, states, and acceptance tests')],[1.4,2.45,2.85])
doc.add_paragraph('Primary use case',style='Heading 2')
add_numbered(doc,['User downloads a Letterboxd export.','User opens Letterboxd Wrapped and uploads a ZIP or diary CSV.','The app validates the file, parses available datasets, and selects the target year.','The app enriches selected films and calculates the recap.','The user watches the story, navigates at their own pace, and downloads the summary card.','The user closes the experience or resets to upload another export.'])

doc.add_paragraph('5. End to end experience',style='Heading 1')
add_table(doc,['Phase','User sees','System behavior','Exit condition'],[('Upload','Hero, explanation, upload CTA, export instructions','Accept ZIP or CSV; show local validation errors','Valid diary found and processing begins'),('Processing','Processing label and cinematic transition','Parse diary, detect year, calculate stats, call TMDB, optionally call Gemini','Data object assembled or error shown'),('Countdown','Film countdown animation','Preload poster images where available','Countdown completes'),('Curtains','Theatrical curtain opening','Transition only','Stories become visible'),('Stories','Full-screen slides, progress bars, controls','Auto-advance every 5 seconds; pause and navigation supported','Final slide reached or user closes'),('Recap','Summary card and download CTA','Render card to PNG at 2x scale using html2canvas','PNG download begins or error alert shown'),('Outro','Year-end sign-off and next-year prompt','Display closing animation and creator link','User resets or leaves')],[1.0,2.0,2.8,1.7])
doc.add_paragraph('Story slide inventory',style='Heading 2')
add_table(doc,['Order','Slide','Condition','Content'],[('1','Title','Always','Username when available, “Year in Cinema”, selected year'),('2','Total films','Always','Films watched in the selected year'),('3','Hours','Always','Estimated hours using two hours per film'),('4','Top rated films','When TMDB/top-rated data exists','Up to four poster cards'),('5','Genre distribution','When TMDB returns genres','Top five genre donut chart'),('6','Favorite day','Always','Weekday bar chart and busiest weekday'),('7','Rating style','Always','Average rating, generous/balanced/harsh label, highest-rated list'),('8','Cinema archetype','Always','Deterministic archetype, emoji, tagline'),('9','Review persona or reviews','Persona if AI succeeds; otherwise top reviews if present','AI persona or up to three review excerpts'),('10','Watchlist','When watchlist data exists','Count and five oldest watchlist entries'),('11','Recap card','Always','Downloadable summary card'),('12','Outro','Always','Closing message and next-year prompt')],[0.55,1.35,2.0,3.6])

doc.add_paragraph('6. Functional requirements',style='Heading 1')
doc.add_paragraph('6.1 Import and validation',style='Heading 2')
add_req(doc,'FR-01','Upload Letterboxd export','The product shall accept a .zip export or a standalone .csv file through the upload control. The ZIP path shall locate diary.csv by filename suffix, allowing nested folders in the archive.','A valid ZIP containing diary.csv begins processing; a valid CSV is read directly; other extensions are rejected with a clear message.')
add_req(doc,'FR-02','Extract optional datasets','When present in a ZIP, the product shall parse profile.csv for a display name, reviews.csv for written reviews and rewatch flags, and watchlist.csv for unwatched items.','Missing optional files do not block the recap and simply remove dependent slides or fields.')
add_req(doc,'FR-03','Validate minimum diary volume','The product shall reject an empty diary and shall require at least five entries in the detected target year.','The user sees an actionable error such as “Only N films found for YEAR” and can upload another file.')
add_req(doc,'FR-04','Handle malformed or unsupported files','The product shall show a non-blocking inline error for unreadable ZIP files, missing diary.csv, unsupported extensions, or parse failures.','The page remains usable and the upload control can be retried without a reload.')

doc.add_paragraph('6.2 Year selection and core insights',style='Heading 2')
add_req(doc,'FR-05','Detect target year','The product shall select the calendar year with the greatest number of valid diary dates. The year shall be inferred from Date, not from the film release year.','All downstream stats and story copy use the inferred diary year.')
add_req(doc,'FR-06','Calculate core statistics','The product shall calculate total films, unique films, rewatches, rewatch percentage, average rating, and estimated hours.','The recap displays the same values consistently across all slides and the summary card.')
add_req(doc,'FR-07','Calculate viewing rhythm','The product shall count views by month and day of week and identify the busiest month and busiest weekday.','The favorite day slide renders seven weekday bars and highlights the maximum.')
add_req(doc,'FR-08','Identify highly rated films','The product shall select rated entries at or above the configured threshold, sort them descending by rating, and use the top subset for the rating slide and poster enrichment.','The rating slide never shows more than five titles; poster enrichment never requires more than four top titles.')

doc.add_paragraph('6.3 Personalization and enrichment',style='Heading 2')
add_req(doc,'FR-09','Assign cinema archetype','The product shall assign one of five archetypes using deterministic precedence: Marathoner at 100+ films; Comfort Rewinder at 30%+ rewatches; Chaos Curator at rating volatility above 0.5; Prestige Purist at average rating 4.0+; Emotional Explorer otherwise.','The same input produces the same archetype and evidence text.')
add_req(doc,'FR-10','Enrich movies with TMDB','The product shall request poster and genre metadata for up to 20 movies, using the supplied film year first and retrying without the year when necessary.','A TMDB miss returns a null poster/empty genre list and does not block the experience.')
add_req(doc,'FR-11','Calculate genre distribution','The product shall aggregate returned genre labels, keep the top five, and normalize displayed percentages to exactly 100% after rounding.','The donut chart and summary card use the same top genre.')
add_req(doc,'FR-12','Analyze review persona','When valid reviews exist and Gemini is configured, the product shall request a structured persona containing a title, summary, and three to five signals.','Successful AI output adds a persona slide; invalid or unavailable AI output falls back to reviews or omits the optional slide.')

doc.add_paragraph('6.4 Story interaction and export',style='Heading 2')
add_req(doc,'FR-13','Run full-screen story','The product shall present slides in a full-screen black canvas with animated transitions, progress indicators, and subtle particle background.','The story is readable on desktop and mobile widths and does not scroll horizontally.')
add_req(doc,'FR-14','Auto-advance and pause','The active story slide shall advance automatically after approximately five seconds. The user shall be able to pause and resume the timer.','Paused state freezes progress and slide changes until resumed.')
add_req(doc,'FR-15','Navigate slides','The user shall navigate backward and forward through click zones and ArrowLeft/ArrowRight keys. Escape shall return to upload.','Navigation respects first/last slide bounds and resets progress on slide change.')
add_req(doc,'FR-16','Control soundtrack','The story shall expose a music toggle using the supplied remote audio source, with autoplay enabled where browser policy allows.','Audio can be toggled independently of slide timing; failure to load audio does not block stories.')
add_req(doc,'FR-17','Download recap image','The user shall be able to render the summary card to a PNG named for the selected year.','The download uses a 2x render scale, CORS-safe image handling, and an understandable failure alert.')
add_req(doc,'FR-18','Reset and repeat','The user shall be able to close the story and return to the initial upload experience.','All derived state is cleared and a new export can be processed in the same session.')

doc.add_paragraph('7. Data and analytics specification',style='Heading 1')
doc.add_paragraph('7.1 Input contracts',style='Heading 2')
add_table(doc,['Dataset','Required fields','Used for','Notes'],[('diary.csv','Date, Name, Year, Rating, Rewatch','Core stats, year, rhythm, archetype','Rating may be blank; Rewatch is interpreted as yes/no'),('profile.csv','Given Name or Username','Personalized title and recap card','Given Name takes precedence'),('reviews.csv','Date, Name, Year, Rating, Review, Rewatch','Review slide, rewatch highlights, AI persona','Reviews shorter than 10 characters are excluded from analysis'),('watchlist.csv','Date, Name, Year','Watchlist slide','The five oldest entries are retained')],[1.05,2.2,2.2,2.0])
doc.add_paragraph('7.2 Metric definitions',style='Heading 2')
add_table(doc,['Metric','Definition','Known limitation'],[('Total films','Count of diary entries in selected year','Multiple diary rows count as separate viewing events'),('Unique films','Count of distinct Name values','Title normalization is not performed'),('Estimated hours','Total films multiplied by 2','Not based on actual film runtimes'),('Average rating','Mean of non-null diary ratings, rounded to two decimals','Ratings are assumed to be on a five-point scale'),('Rewatch percentage','Rewatch entries divided by total entries, rounded to whole percent','Only explicit “yes” values are counted'),('Busiest day','Weekday with the greatest number of entries','Ties resolve by the existing sort order'),('Top genre','Most frequent genre among returned TMDB sample','Genre coverage is based on up to 20 enriched films, not the full diary'),('Rating volatility','Standard deviation of rated entries normalized by 2.5 and capped at 1','Requires at least five rated films for a meaningful profile')],[1.3,3.4,2.75])
doc.add_paragraph('7.3 Derived data object',style='Heading 2')
doc.add_paragraph('The assembled recap object contains: filtered diary entries, selected year, MovieStats, ViewingDistribution, Archetype, highly rated films, top movies with poster URLs, genre distribution, optional username, optional top reviews, optional rewatched films, optional watchlist items, and optional ReviewPersona. This object is the single source of truth for slide rendering.')

doc.add_paragraph('8. Integrations and technical behavior',style='Heading 1')
add_table(doc,['Integration','Purpose','Request behavior','Failure behavior'],[('TMDB API','Poster and genre enrichment','Server route supports single GET and batch POST; batch limited to 20 movies','Null posters and empty genres; story continues'),('Gemini 2.5 Flash','Review persona generation','Server route filters short reviews and requests strict JSON','Fallback persona or regular review slide; no user-facing hard failure'),('Vercel Analytics','Anonymous product analytics','Analytics component mounted in root layout','Should not affect core experience if unavailable'),('Cloudinary audio','Background soundtrack','Remote FLAC source loaded by music control','User can continue without audio')],[1.25,2.0,2.6,1.9])
doc.add_paragraph('Environment variables',style='Heading 2')
add_bullets(doc,['TMDB_API_KEY: required for poster and genre enrichment.','GEMINI_API_KEY: required for AI review persona generation.','No client-side exposure of these keys is permitted; calls must remain behind server routes.'])
doc.add_paragraph('Privacy behavior',style='Heading 2')
doc.add_paragraph('Diary and optional export files are read in the browser. The current implementation sends only the selected movie lookup payload to the TMDB route and, when reviews exist, sends review content to the Gemini route for analysis. The product should communicate this distinction clearly: the export is not stored by the app, but written reviews may be transmitted to the configured AI provider when the persona feature is used.')

doc.add_paragraph('9. Non functional requirements',style='Heading 1')
add_table(doc,['Category','Requirement'],[('Performance','Initial upload processing should show immediate feedback; poster requests should be bounded; image preloading must not prevent the story from starting if an image fails.'),('Reliability','Optional integrations must degrade gracefully. A TMDB or Gemini outage must not prevent core stats and deterministic slides.'),('Accessibility','Use semantic headings and buttons, keyboard navigation, visible focus states, alt text for posters, reduced-motion support, and readable contrast. The reduced-motion CSS path must remain functional.'),('Responsive design','Support mobile portrait story viewing and desktop upload/recap layouts without horizontal overflow.'),('Security','Keep API keys server-side, validate request shapes, limit batch size, and avoid logging raw review content in production.'),('Maintainability','Centralize metric definitions, add automated tests for parsing and archetype precedence, and keep slide conditions explicit.'),('Brand','Use the Letterboxd-inspired green, orange, and blue dot motif while retaining the non-affiliation disclaimer.')],[1.35,5.9])

doc.add_paragraph('10. Error handling and edge cases',style='Heading 1')
add_table(doc,['Scenario','Expected result','Priority'],[('ZIP has no diary.csv','Inline error; remain on upload','P0'),('Diary parses to zero rows','Error; no story transition','P0'),('Detected year has fewer than five entries','Error naming the year and count','P0'),('No valid dates','Fallback year is current year, then minimum-volume validation applies','P1'),('No ratings','Average rating is 0; rating style still renders; highest-rated list is empty','P1'),('No TMDB key or service failure','Poster slide may be omitted; genre slide omitted; core story remains','P0'),('No reviews or short reviews only','No AI request; optional persona/review slide omitted','P1'),('Gemini returns malformed JSON','Use fallback persona; do not break story','P1'),('Poster URL fails to load','Use missing-image treatment and continue','P1'),('Audio blocked by browser','Show control; allow manual playback or silent experience','P2'),('User presses Escape during story','Reset all state to upload','P1'),('Tie for busiest weekday or year','Use deterministic existing order and document behavior','P2')],[2.0,4.4,0.85])

doc.add_paragraph('11. Success metrics',style='Heading 1')
doc.add_paragraph('The product should be evaluated on whether users can reach a meaningful recap quickly and whether the result feels worth sharing. Recommended instrumentation and targets are below; the current codebase only mounts Vercel Analytics and does not yet emit these product events.')
add_table(doc,['Metric','Definition','Initial target'],[('Upload completion rate','Valid uploads that reach first story slide divided by upload attempts','>= 90% for valid exports'),('Time to first story','Seconds from file selection to story start','Median <= 8 seconds excluding external outage'),('Story completion rate','Sessions reaching recap slide divided by story starts','>= 60%'),('Recap download rate','Sessions downloading PNG divided by story starts','>= 25%'),('Optional feature coverage','Share of ZIP uploads with profile, reviews, or watchlist data','Track baseline'),('Integration fallback rate','TMDB/Gemini failures divided by integration attempts','Track and alert on regressions'),('Accessibility defect rate','Critical issues found in keyboard, contrast, motion, and screen reader QA','0 known P0/P1 issues at release')],[1.55,4.2,1.5])
doc.add_paragraph('Recommended events',style='Heading 2')
add_bullets(doc,['upload_started','upload_rejected with reason','processing_completed with optional-data flags','story_started','slide_viewed with slide key','story_paused and story_resumed','recap_download_succeeded or recap_download_failed','story_reset'])

doc.add_paragraph('12. Delivery plan',style='Heading 1')
add_table(doc,['Phase','Scope','Exit criteria'],[('Phase 1: Baseline hardening','Parser tests, metric tests, archetype precedence tests, request validation, encoding cleanup','Core calculations are deterministic and regression-tested'),('Phase 2: Experience quality','Loading states, accessibility pass, reduced-motion validation, mobile layout QA, better missing-poster treatment','Story is usable across supported browsers and screen sizes'),('Phase 3: Trust and privacy','Clear data handling copy, production-safe logging, AI disclosure, retention review','User understands what stays local and what leaves the browser'),('Phase 4: Sharing and growth','Shareable image improvements, optional direct share, richer event instrumentation, annual comparison','Users can save/share results and the team can measure the funnel')],[1.55,3.8,2.0])

doc.add_paragraph('13. Risks and open questions',style='Heading 1')
doc.add_paragraph('Risks',style='Heading 2')
add_bullets(doc,['Runtime estimation is intentionally approximate and may be interpreted as factual.','Genre analysis samples only a subset of the diary and can misrepresent the full year.','AI persona output may feel generic or overconfident if review volume is low.','Third-party APIs introduce latency, rate limits, cost, and availability risk.','Remote audio and poster assets can be blocked by browser policy or network conditions.','Some CSV parsing paths use lightweight custom parsing for optional files and may be sensitive to unusual quoting or line endings.'])
doc.add_paragraph('Open questions',style='Heading 2')
add_bullets(doc,['Should the user choose a year instead of always using the most active year?','Should estimated hours be replaced with TMDB runtime data when available?','Should genre percentages be computed from the complete diary through a larger enrichment pipeline?','Should the AI persona require an explicit opt-in because review text is sent to an external provider?','Should users be able to share individual slides, not only the recap card?','Should the product support multiple exports or compare years in a future version?','What is the supported browser matrix and minimum device performance for particle and animation effects?'])

doc.add_paragraph('Appendix A. Codebase traceability',style='Heading 1')
doc.add_paragraph('The following implementation areas are the source of the requirements in this document:')
add_table(doc,['Area','Implementation evidence','PRD coverage'],[('Experience orchestration','src/app/page.tsx','Phases, story navigation, slide inventory, recap download'),('File import','src/components/FileUpload.tsx','ZIP/CSV support, optional datasets, validation behavior'),('Analytics logic','src/lib/analytics.ts','Parsing, year detection, stats, distribution, archetypes, taste profile'),('Data contracts','src/lib/types.ts','DiaryEntry, MovieStats, GenreCount, ViewingDistribution, Archetype, TasteProfile'),('Genre visualization','src/components/GenreDonutChart.tsx','Top-five genre normalization, colors, donut chart'),('TMDB proxy','src/app/api/tmdb/route.ts','Single and batch lookup, genre map, fallback behavior'),('Review analysis proxy','src/app/api/analyze-reviews/route.ts','Gemini prompt, JSON contract, fallback persona'),('Styling and accessibility hooks','src/app/globals.css and src/app/layout.tsx','Dark theme, reduced motion, skip link, metadata, analytics')],[1.5,3.2,2.65])
doc.add_paragraph('Implementation note: this PRD captures current behavior and product intent together. Where the code uses an approximation or a graceful fallback, the limitation is explicitly called out so future changes can be prioritized rather than mistaken for a guaranteed product promise.',style='Small Note')

doc.core_properties.title='Letterboxd Wrapped Product Requirements Document'
doc.core_properties.subject='Detailed PRD derived from the Letterboxd Wrapped codebase'
doc.core_properties.author='OpenAI'
doc.core_properties.keywords='Letterboxd, Wrapped, PRD, product requirements, cinema analytics'
doc.save(OUT)
print(OUT)

