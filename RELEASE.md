# 1.9.1

_2026_12_22_

- Hotword dictionaries
  - Organizations keep dictionaries of words to recognize (names, jargon), edited in the organization settings
  - Dictionaries are chosen when creating a transcription, on the web and on mobile; their words are sent to the transcription service with the job, 200 at most per transcription
  - One dictionary can be marked as the organization favorite: it goes with every transcription, on top of the chosen ones
  - A dictionary name is unique in its organization, whatever the case
- Media trash
  - A deleted media, or one whose retention is over, goes to the organization trash, where it can be restored or deleted for good
  - Media stay `MEDIA_TRASH_RETENTION_DAYS` days in the trash (7 by default), then studio-tasks deletes them for good
- Sessions
  - The owner of a running quick meeting can share it with a public link, and stop sharing it
  - Subtitles: picture-in-picture window, title bar on the banner, fullscreen button in the subtitle sidebar; the font size stays available when the banner is off
  - A quick meeting ended by the Scheduler or by the SaaS quota guard is stored before its session is deleted
- Transcription editor
  - Search in the transcript; a search from the media list opens the transcript on the match
- Media
  - New folder picker, with the recent folders
  - Transcription dialog: the warning about exhausted minutes follows the chosen timing, and the default timing is one with minutes left
- Mobile
  - After a recording, the organization and then the service are chosen in two steps
  - A local recording can be uploaded again
  - Clearer media entries per organization
- Backoffice
  - The offer of an organization (free, business on quote, comp, managed) is set from a comparison table; its live credits have their own section
- Configuration
  - `MEDIA_TRASH_RETENTION_DAYS`: days a media stays in the trash
- Infrastructure
  - Database migration `1.9.1` (`DB_MIGRATION_TARGET`): unique index on the dictionary names, cleanup of the verified addresses copied between accounts
  - Requires studio-plugins 1.6.1, deployed first: the Session-API must know the `user-public` visibility and the multi-value visibility filter
- Bugfix
  - Fix password reset sending no mail: without SMTP, each new account got the verified addresses of the previous ones (cleaned by migration `1.9.1`). The page goes back to login once the link is sent
  - Fix the steps of finished transcription jobs left as running
  - Fix the mobile live page opening the microphone on a videoconference quick meeting
  - Fix the bot of a quick meeting left in the meeting when the session is stopped from the mobile app
  - Fix stopping a quick meeting and its bot with the organization of the current page instead of the meeting's

# 1.9.0

_2026_12_01_

- SaaS mode
  - Optional plans, usage quotas and AI credits per organization
  - Prepaid live minute packs with Stripe checkout, also offered during a live session and a microphone recording when credit runs low
  - Banner on sessions when credit is low
  - Business plan seats: members are invited with a role, seat roles are disabled when the plan is full
  - An organization whose Business plan ended is locked, its admins can reactivate the plan
  - Billing view in the backoffice, organizations filtered by plan
- Organization SSO
  - Organizations configure their own OIDC provider in their settings
  - Accounts without organization are attached by email domain at SSO login
  - The personal organization is created at first login
- Accounts
  - Users can delete their own account
- Native mobile apps
  - Android and iOS apps built on the mobile pages
  - Background recording
  - SSO login from the apps
  - Remove the unmaintained Flutter mobile app
- Conversations
  - Partial conversations: append audio parts to a conversation until it is complete
  - Conversations deleted once fetched, for one-shot transcriptions
  - New upload dialog
  - Uploads with a generic content type are accepted, the audio probe decides
- Transcription editor
  - Transcription page rebuilt on the transcript-ui controllers
  - Placeholder speaker names are localized ("Speaker 1"), never stored
  - AI summaries follow the selected channel and translation
  - Session channels audio is played on the transcription page
- Media retention
  - Retention period per organization: each new media gets an expiration date
  - Expiration date editable or removable per media
  - Expired media are deleted with their audio, each deletion is written to the activity log
- Sessions
  - Catch-up summary for participants joining a live session late
  - Organization notice shown to participants before they join
  - A transcription or a live session that ends without speech gives the reason: error code `NO_SPEECH` (422) on the job and on the session stop, and the recording of such a session is dropped
- Voice signature
  - Recording guidelines and minimum sample duration
  - Voiceprint check at upload
- Security
  - User search no longer exposes email addresses
  - Rate limit on login and magic link routes
  - Scope session and bot routes to the organization
- SDK
  - Python SDK 1.5.0: partial conversations, publication routes as served by studio-api
  - Add the live meeting flow to the JavaScript SDK
- Configuration
  - `CORS_API_WHITELIST` alone sets the allowed origins, `CORS_ENABLED` is ignored
  - `VUE_APP_CONVO_API` must be an absolute URL ending in `/api`, the other API addresses are derived from it: `VUE_APP_HOST`, `VUE_APP_PUBLIC_MEDIA`, `VUE_APP_CONVO_AUTH`, `VUE_APP_SESSION_WS` and `VUE_APP_SESSION_WS_PATH` are removed
  - The front reads the enabled features from the new public `GET /features` route: `VUE_APP_MODE`, `VUE_APP_ENABLE_SESSION` and `VUE_APP_ENABLE_SPEAKER_IDENTIFICATION` are removed; deploy studio-api before studio-frontend
  - `VUE_APP_SHOW_PARTIALS` to show or hide the in-progress text of live sessions by default
  - `VUE_APP_SAAS_LIVE_PRODUCT_URL`, SaaS deployments: page opened by the locked Sessions entry
  - `ORGANIZATION_SSO_ENABLED`, `ORGANIZATION_SSO_CALLBACK_URI` and `ORGANIZATION_SSO_CA_FILE` for the organization SSO
  - `MOBILE_SSO_REDIRECT_URIS` to allow SSO login from the mobile apps
  - `LLM_CATCHUP_SERVICE` and `LLM_CATCHUP_MAX_CHARS` for the session catch-up
  - `SPEAKER_ID_MIN_SAMPLE_DURATION`, `SPEAKER_ID_MAX_SAMPLE_SIZE_MB` and `SPEAKER_ID_MIN_SAMPLE_SIMILARITY` for the voice samples
  - `LLM_GATEWAY_SCOPE` is removed: the usage scope of the listed LLM services is the `scope` query param of the request, services of every scope are listed without it
- Infrastructure
  - Upgrade to MongoDB 9.0
  - Docker images on Node 26.13 alpine
  - Database migration `1.9.0` (`DB_MIGRATION_TARGET`)
  - Remove the studio-websocket service, real-time events are served by studio-api
  - New studio-tasks service, run as a Kubernetes CronJob, deletes the expired media through studio-api
- Bugfix
  - Fix words and punctuation lost on transcription import
  - Fix audio files left behind after a conversation is deleted
  - Fix owners not seeing their own media when the members right is none
  - Fix speakers of another channel shown after switching channel
  - Fix modal body collapsing on iOS

# 1.8.8

_2026_09_18_

- AI summaries publication
  - The template picker only lists the templates linked to the AI service: the service id was lost on the way to the API, so every template showed up
  - Templates uploaded from Studio belong to their author and are linked to the service they were uploaded from; maintainers and admins can share them with the organization from the card, and take them back
  - Personal templates were visible to the whole organization; they are now visible to their author only
  - Download the DOCX of any available template to build a custom one; the upload dialog explains the steps and the placeholders
  - Organization-wide templates are reserved to maintainers and admins, enforced server-side; deletion is allowed to the author or, for shared templates, to maintainers and admins
  - Redesigned template cards: icon chosen in LLM Gateway, LinTO / organization / personal label, PDF preview on click; closing the preview goes back to the picker, a download closes both
  - New API routes: `PATCH /publication/organizations/:organizationId/templates/:templateId` (scope) and `GET .../templates/:templateId/download`
- Mobile app
  - AI reports can be exported as PDF from the editor: pick a publication template of the service, read the PDF inside the app, then share or save it through the phone
- Transcription editor (transcript-ui SDK 0.9.23)
  - Readable on phones: AI services fold into a "More" menu, toolbars wrap, no sideways scroll, side-by-side view off
  - Chat: native discussion picker on phones; AI documents: compact up-to-date / outdated status in the toolbar
- LLM services are listed for the `linto` usage scope only (`LLM_GATEWAY_SCOPE`, default `linto`)
- Requires LLM Gateway 2.6.0 (template owner and icon)
- Hotfix (2026_09_21)
  - Live sessions: option to hide the text being transcribed; on phones the header button toggles it, a typing bubble shows that someone is speaking
  - Mobile app: record and live are only offered when the organization allows them
  - Mobile app: phones are only sent to `/m/` from the root, shared links and session QR codes open as is
- Hotfix (2026_09_22)
  - Live sessions: transcription text size setting; dark / high-contrast theme for the session view
  - Transcript: speaker and language hidden outside edition, and when the language is already the reader's
  - Sessions: `meta.membersRight` accepted at creation and applied to the conversation; moving a media between folders no longer rewrites its rights

# 1.8.7

_2026_09_15_

- Mobile app (phones)
  - New mobile web app under `/m/`, installable on the home screen (Android and iOS); phones opening Studio are sent there (`VUE_APP_ENABLE_MOBILE_APP`, on by default)
  - Record a meeting on the phone: local recording that survives a call or a locked screen, sent to transcription by itself as soon as the network allows
  - Library of the phone's recordings: audio kept on the phone, linked to the transcript and the documents generated on it
  - Media list with folders, transcription editor and live session inside the app
  - Share a transcript as PDF or text through the phone (mail, SMS, WhatsApp…), share inside Studio (organization members, external users, invitation by email)
  - Sharing rules and destination folder chosen before recording, remembered per organization
  - SSO providers available on the mobile login page
- Classic interface
  - No history entry left for organization-less URLs, and the loader no longer stays on after a back navigation to the explorer
  - Creating a media returns the conversation id

# 1.8.6

_2026_09_01_

- Transcription editor
  - New editor rebuilt on Vue 3
  - Undo support for speakers edits
  - Publish the editor UI component as a standalone open-source package
- Microphone recording
  - Automatic reconnection when the microphone connection drops
  - Show a notification when the microphone stops sending audio, with better error handling
- Sessions
  - Prevent starting several quick meetings at the same time
  - Segment size defaults are now applied server-side
  - Show session channels in the media overview
- Backoffice
  - Impersonate users and organizations in read-only mode
  - Apply member rights filters to all non-maintainer roles in listings
- Notifications
  - Make notifications dismissible on click
- Security
  - Harden conversation updates and remove default admin credentials
  - Restrict publication template access to the owning organization
- SDK
  - Add voiceprint group retrieval and speaker identification status
  - Support organization-level speaker identification
- Bugfix
  - Fix voice sample upload errors being reported incorrectly

# 1.8.5

_2026_06_13_

- Speaker identification
  - Identify recurring speakers across transcriptions using voice signatures
  - Manage your own voice signature, with a choice of storage modes
  - Opt organization members in, with a mandatory responsibility acknowledgement
  - Select speaker identification collections when creating a conversation
- Voice playback
  - Listen to finalized live transcription turns with browser text-to-speech
  - Automatic voice selection per segment language, with fallback to a default voice
- Transcription
  - Google ASR transcriber profile management
  - Reworked transcription creation UX with model recommendations
  - Per-model confidentiality level, enforced server-side
- Live session viewer
  - Cross-language subtitles on the new live interface
  - Keep the screen awake during a live session
  - Fix subtitle and caption timestamp drift after stream cuts, reconnections and translation
- Improve color contrast and screen-reader support
- Session management
  - Filter sessions by security level
  - Enforce the organization security level on service and session actions
  - Running sessions can now be paused and reset to a state with no captions
  - Capture the final transcription before stopping a session
- Publication
  - Scope export templates per service
- Media explorer
  - Navigable folder tree in the folder selector
  - Grey out moved media instead of removing them from the list
- Backoffice
  - Export KPI series and activity logs as CSV, JSON or XLSX, with user filtering
- Show session template and transcription information in the media overview
- API keys
  - Media uploaded via an API key is now attributed to that key instead of being shown as 'private user'.
  - API keys now support having an avatar.
- SDK
  - Fix diarization not being sent by the Python SDK, with graceful fallback
  - Add taxonomy and folder support to the SDK
  - Add media sharing, and llm summary features
- Bugfix
  - Fix upload size error
  - Fix duplicate captions when converting a session to a conversation
  - Add a configurable disclaimer to exports

# 1.8.4

_2026_04_20_

- Live session viewer (Vue 3 rewrite)
  - New Vue 3 editor component replacing the previous live session view
  - Paginated turn history with scroll-to-top fetch
- Session management
  - Add pagination to session listing page
  - Fix session visibility for private and internal sessions
  - Add delete button and disable microphone on pre-scheduled sessions
  - Auto-create conversation media when the scheduler ends a session
  - Show organization logo in public session mode
- Users & invitations
  - Separate settings for inviting users and creating users
  - Fix email notification for users without a verified email address
- Deduplicate activity log entries across replicas
- Show API key expiration status and preserve expiration dates
- Transcriber profile management to the backoffice organization page
- Hide tags with no associated media from the search bar
- Add summary, sharing, download and publication features to the Python SDK
- Remove obsolete studio-dashboard service

# 1.8.3

_2026_03_23_

- Session tracking
  - Track anonymous visitors via visitorId on public sessions
  - Deduplicate viewers by userId and accumulate watch time on reconnection
  - New user visibility type on sessions
- Favorite organization
  - Users can mark an organization as favorite for quicker access
- WebSocket infrastructure
  - Redis pub/sub integration to synchronize WebSocket events across replicas
  - Improved Redis connection handling on initial failure
- User access
  - Explicit message on login page when a user is not associated with any organization
  - Adapted login page when account creation is disabled
- Bugfix
  - Fix session list limited to 100 items
  - Fix duplicate API call for tags when navigating folders
  - Fix DB migration target (DB_MIGRATION_TARGET)
  - Hide topics sidebar outside of explore pages

# 1.8.2

_2026_03_11_

- Folder inbox system, Media explorer
  - Sort controls (creation/modification date, ascending/descending)
  - Improved folder move UX (drag-and-drop without automatic navigation)
- Authentication & admin
  - Email verification required when SMTP is enabled
  - Admins can create users even when account creation is disabled
  - Session KPI improvements in backoffice
- Transcription
  - Load main transcript while sub-channel transcription is in progress
  - Offline transcription disabled by default on microphone/video creation views
- Bugfix
  - Backoffice organization member management fixes
  - Tags query performance fix with missing MongoDB indexes
  - Graceful LLM Gateway degradation handling
  - Fix URL import crash for ffmpeg/yt-dlp failures
  - Fix non-deterministic KPI results for session and transcription
  - Fix turn displaying when diarization is enabled on unsupported profile
- Other
  - Activity log improvements: DELETE body logging and PATCH deduplication
  - Pass session_id and organization_id to LLM Gateway chat endpoint
  - Improved URL download handling

# 1.8.1

_2026_03_01_

- Bugfix
  - Fix collaborative editing crash in Web Worker (`process` not defined)
- Publication page redesign
  - Action cards layout replacing text buttons
  - Transcript split view alongside AI service content
  - Verbatim tab shows transcript directly instead of PDF preview
- Export cleanup
  - Removed legacy report formats (cri, cra, cred)
  - Verbatim DOCX export standalone (no LLM processing)
  - Fix command injection risk in ODT conversion (execFile)
- Chat
  - Chat with AI about your conversations via LLM Gateway proxy
  - Session management with ownership verification
  - SSE streaming with transcript and summary context
  - ChatDrawer component with conversation history
  - New `LLM_CHAT_SERVICE_ID` environment variable
- UI improvements
  - AIServiceMenu collapses overflow services into dropdown
  - PublicationSection uses Modal component
  - Conditional session menu visibility

# 1.8.0

_2026_02_24_

- Streaming translation
  - Real-time translation mode during live sessions
- Vite migration
  - Frontend bundler migrated from Webpack to Vite
  - Optimized bundle size and reduced dependencies
- Alpine Docker images
  - studio-api and studio-websocket migrated from Debian to Alpine for a smaller footprint
- Backoffice
  - Super administrators can now manage other super administrators
  - Automatic email and organization matching on user creation
  - New generic table component for user and organization lists
- Configuration
  - `VUE_APP_ENABLE_SECURITY_LEVEL` to toggle security level display in frontend
  - `EXPORT_TIMEOUT_MS` to configure media export timeout
  - Security selector in transcriber profile modal is now optional
- Gateway error handling
  - Proper error responses when gateway services are not configured or unreachable
  - Session API calls are skipped when session service is disabled
- Logging
  - Winston logger replaces console.log/error across studio-api
  - Standardized debug namespace identifiers
- Frontend
  - Removed orphan components and dead code
  - Improved modal behavior (click outside no longer closes by default)
  - Fixed navbar icons, media selection reset after search, and live session auto-scroll in embedded iframes
- Accessibility
  - List selector with keyboard navigation and optional search field
  - Improved table line selection
  - Improved media listing

# 1.7.0

_2026_01_27_

- Amazon Transcribe support
  - Add Amazon Transcribe as a new transcriber profile option
- Session KPI export
  - New API endpoint to export session KPI data for analytics
- Security level enforcement on media
  - Media can now have a security level assigned at creation
  - Services (STT, LLM) with a lower security level than the media are automatically filtered out
  - Ensures sensitive media is only processed by services meeting the required security threshold
  - Standardized security level handling across the platform
- Release management script
  - New `release.sh` script to streamline version management
  - Automatic version bumping (--patch, --minor, --major)
  - Generates draft release notes from commits

# 1.6.2

_2026_01_16_

- Security level filtering
  - Add security level selector to transcriber profile editor in backoffice
  - Filter transcriber profiles based on security level on session creation page
  - Filter STT services based on security level on media creation page
  - Filter STT services and transcriber profiles on microphone and visioconference pages
  - Filter LLM services based on security level
- Channel-level streaming metrics for KPI
  - Track channel mount/unmount events with timestamps
  - Per-channel streaming duration and transcriber profile information
  - Aggregate streaming metrics (total channels, total duration, average duration)
- Logger documentation rewritten

# 1.6.1

_2025_12_04_

- Public sessions can now be password protected
- User actions are now logged in the database
- Live updating has been improved, with reconnection and better error handling
- External dependencies have been updated to fix vulnerabilities
- SSO functionality now uses an internal cookie-based system making the API sessionless
- Improve microphone and videoconference recording interface

# 1.6.0

_2025_10_08_

- This version is a major improvement, with redesigned layout/workflow for simplified UI/UX
  - User and organisation settings merged
  - Reworking of media listing with infinite scroll and better media management
  - Media are now sort depending of their transcription status and are updated in real time
  - Mobile interface greatly improved
  - Improvement of many UI components
- Frontend architecture improvements to prepare for future technical stack upgrade (Vue 3/React)
  - Store optimization and enhanced state management
  - Style system refactoring and atomic composition structure
  - Technical debt reduction by isolating unnecessary stack sections
- Tags simplification
  - Tags are not linked to category anymore, and can have a description field instead
- Google and Github single sign on login are now supported (SSO)
- Sessions connections are now tracked and saved in logs
- Handle api key to access rest api without being connected as a user
- A SDK is now available to wrap LinTO Studio api calls

# 1.5.6

_2025_06_24_

- Live Session
  - You can now name any session with an alias
  - Live Transcription is available for mobile devices
  - QRcodes allow easy access to live sessions
  - Audio is now saved at the end of a session
  - Session operators can add a custom watermark during live sessions
  - Operators can add any metadata to a session
  - Operators can now connect the local microphone devices to a live session
  - Quick sessions now support Jitsi and Bigbluebutton video conference subtitles
- Backoffice
  - You can manage transcriber profiles and their scope from backoffice
  - Add an api for session-api metrics (websocket connection and time connection)
- Automatic mail services are improved
- Summaries are now available in markdown format

# 1.5.5

_2025_01_15_

## New features

- Live Session
  - In LinTO Studio, you can now connect external audio streams with live transcription and translation
  - It also supports live transcription of your device microphone
  - Once finished, these live transcriptions are saved to your media library, with support for multiple channels and translation languages
- Backoffice and platform roles
  - Add platform administrator role for managing all organizations and users
  - Other platform roles are also available:
    - Organization initiators who have the right to create new organizations
    - Session operators for managing live sessions
    - System administrators who can manages all organizations
  - Add permissions per organization so you can customize each organization
    - 'Upload media' permission
    - 'Generate summary' permission
    - 'Create session' permission
- SSO
  - New login page with support of external SSO login by OIDC
  - Organizations can specify a matching mail domain to automatically add users to that organization

## Improvements

- Add search in transcription and highlights
- New speaker menu in editor
- Improve docx export
- Add support for interface themes
- The upload page has been improved and renamed "Start menu"
- Users can now import media from an external url

## Fixes

- Fix subtitle editor when deleting the last screen
- Fix default organization permissions upon user creation
- Select first transcription service by default when uploading media
- Multi-language support on media upload
- Fix member rights when uploading a media
- Fix tab name in export page to come from api instead of being hardcoded in interface
- Fix max number of speaker when diarization is set to auto
- Improved and better handling of LLM results

# 1.4.2

- English language support for the transcription

# 1.4.1

- Added metadata

# 1.4.0

- Merge conversation-manager to one repository
- Rename conversation-manager to linto-studio

---

# Historical releases (pre-merge)

The following release notes are from before the components were merged into a single repository.

## 1.4.3 _(2024-04-22)_

- `[frontend]` Improve lock during turn edition
- `[frontend]` Improve publish interface (PDF preview, LLM service for summary)
- `[frontend]` Quality of Life (better media listing, design, dark theme)
- `[frontend]` Added frontend tests
- `[websocket]` Add lock during turn edition

## 1.4.2 _(2024-02-26)_

- `[frontend]` Multiple fixes and QoL improvements
- `[frontend]` New font: Luciole
- `[frontend]` Implement new NLP service generation (selection menu)

## 1.4.0 _(2023-12-12)_

- `[frontend]` Update wavesurfer to v7
- `[frontend]` Add a new editor for the subtitles
- `[frontend]` Add dark theme
- `[frontend]` Improve algorithm that computes timestamps
- `[websocket]` Add subtitle collaborative edition

## 1.3.0 _(2023-10-26)_

- `[api]` Subtitle API with SRT, VTT, and Studio formats
- `[api]` DOCX conversion export functionality
- `[api]` Improved user notification handling via email
- `[frontend]` Improve user settings and email notifications
- `[frontend]` Description is now editable in conversation listing
- `[websocket]` Remove collaborative edition for name and description fields

## 1.2.0 _(2023-10-09)_

- `[api]` Manage multiple auth and refresh token
- `[frontend]` Add bulk import
- `[frontend]` Simplify breadcrumb and left menu
- `[frontend]` Improve media loading page with transcription steps
- `[frontend]` Add tag management on favorite and shared conversations
- `[websocket]` Refactoring code for jobs
- `[websocket]` Add steps to transcription job

## 1.1.3 _(2023-08-30)_

- `[api]` Refactoring API paths for new roles
- `[api]` Added highlight API and batch support
- `[frontend]` Add bulk share and bulk delete
- `[frontend]` New 'publish' page for exporting transcription
- `[frontend]` Add NLP feature to generate keywords
- `[websocket]` Support for NLP keywords

## 1.1.2 _(2023-06-05)_

- `[api]` Added pagination on conversation listing
- `[api]` Add new role: uploader
- `[frontend]` Add pagination on inbox, explore and "shared with" page
- `[frontend]` Support whisper model

## 1.1.1 _(2023-05-05)_

- `[api]` Added tags feature
- `[api]` Updated Swagger documentation
- `[api]` Added docx download feature
- `[frontend]` Add tag management to sort conversations
- `[frontend]` Implement favorites
- `[frontend]` Redesign navigation and conversation listing
- `[websocket]` Update to meet 1.1.1 API endpoints

## 1.1.0

- `[api]` Mongo model update
- `[api]` Refactoring of mailing library

## 1.0.4 _(2023-02-01)_

- `[frontend]` Fix file type check for all video and audio formats
- `[frontend]` Add 404 page and user right checks
- `[frontend]` Add EN syllabic support

## 1.0.3 _(2023-01-17)_

- `[api]` Implementation of migration system
- `[api]` Added import endpoint
- `[api]` Email sending for share, reset password, create user
- `[frontend]` Implement sendmail for sharing
- `[frontend]` Add bug report link

## 1.0.2 _(2022-12-19)_

- `[api]` Swagger documentation and UI
- `[api]` Magic-link authentication
- `[api]` Split conversation turn and multi-file support
- `[frontend]` Merge button under each turns
- `[frontend]` Magic link authentication
- `[frontend]` Pagination on conversation transcription view
- `[websocket]` Check user right before allowing client to connect

## 1.0.1 _(2022-11-24)_

- `[api]` API updates for turn handling and file deletion
- `[api]` WorkerWatcher component
- `[frontend]` Fix collaborative edition synchronisation
- `[frontend]` Implement audio filtered by speaker
- `[websocket]` Improve timebox algorithm
- `[dashboard]` Catch server error and send "500" http status code

## 1.0.0 _(2022-10-20)_

- `[api]` Handle sharedBy user information
- `[api]` Better management of private user / orga
- `[frontend]` Implement collaborative edition
- `[frontend]` Remove lock on conversation
- `[websocket]` First version of websocket server
- `[websocket]` Synchronize conversations for collaborative edition
- `[dashboard]` List and filter conversation-manager users
- `[dashboard]` Display stats (total audio, conversations, shared)

## 0.2.0

- `[api]` Split backend and frontend
- `[api]` Audio transformation with ffmpeg
- `[api]` Cron backup system
- `[frontend]` Split backend and frontend

## 0.1.0

- `[api]` First version of Conversation-Manager
