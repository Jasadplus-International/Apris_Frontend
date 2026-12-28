# JasadPlus UI system — migration contract

This document is the contract every page follows. The application logic, data
flow, routes/state machines, authentication and API calls are untouched; only
the presentation layer changes.

## Two surfaces, one system

* **Public** — Landing, Hub, SignIn, PlatformSecondary, RegisterInstitution,
  SchoolEnquiry, ResetPassword, Privacy Policy and Terms. These pages carry
  their own tokens inside their CSS modules: white `#ffffff` and `#f7f6f6`
  grounds, warm ink, one soft red glow, electric-blue actions, square controls,
  raised 16px surfaces and Host Grotesk. Instrument Serif italic is reserved for
  the second half of a public hero headline and appears nowhere else.
* **Console** — the signed-in university and secondary products. It is driven
  by `src/styles/tokens.css` and `src/theme.js`: the same neutral grounds,
  electric-blue action, brand-red accent for selection and attention, Host
  Grotesk and square controls. Surfaces stay rounded (12–16px).

Do not mix the two by hard-coding a public colour into a console page or a
console token into a public module.

## Stack

| Concern | Tool |
| --- | --- |
| Components | `@mantine/core` 8, `@mantine/hooks`, `@mantine/notifications` |
| Large data tables | `ag-grid-react` / `ag-grid-community` via `src/components/DataGrid.jsx` |
| Animation | `motion/react` (the `motion` package) |
| Icons | `@tabler/icons-react` |
| Styling | CSS Modules + CSS variables (`src/styles/tokens.css`) + Mantine props |

Tailwind, `lucide-react` and `framer-motion` are not used by new code.

## Rules that must never be broken

1. **No logic changes.** Every hook, state variable, effect, handler, API URL,
   request body, prop name, export and conditional branch stays exactly as it
   is. Do not "fix" behaviour, rename state, merge requests or add data.
2. **No mock data.** Never replace an API response with sample rows.
3. **No router.** Navigation is still `activePage` / `view` state plus the
   existing hash mirror.
4. **No new dependencies.**
5. **Keep every user-visible string** in working flows (labels, hints, error
   text, legal copy). Public marketing headlines may be rewritten as part of
   the redesign; routes, form labels and failure messages stay.
6. **Keep `alert()`, `confirm()` and console logging** if they exist — they are
   existing behaviour.
7. **Change the system centrally.** Presentation changes belong in the page
   CSS module or in `src/styles/tokens.css` / `src/theme.js`; never hard-code a
   hex, a font or a radius in a page. Keep the API/state logic in
   `src/lib/api.js`, `src/lib/useInstitution.jsx`, `src/App.jsx`,
   `src/components/DataGrid.jsx` and the shared components untouched except for
   presentation props.

## Imports

```js
import { motion, useReducedMotion } from 'motion/react';
import {
  ActionIcon, Alert, Anchor, Badge, Button, Card, Checkbox, Divider, Group,
  Loader, Menu, Modal, NumberInput, Paper, Progress, ScrollArea, SegmentedControl,
  Select, SimpleGrid, Skeleton, Stack, Switch, Table, Tabs, Text, Textarea,
  TextInput, ThemeIcon, Title, Tooltip,
} from '@mantine/core';
import { IconUsers as Users, IconBuilding as Building2 } from '@tabler/icons-react';
import classes from './PageName.module.css';
```

Alias Tabler icons to the old local names when the JSX already uses them. That
keeps diffs small and prevents accidental renames.

### Icon map (lucide → Tabler)

```
AlertTriangle IconAlertTriangle        ArrowLeft IconArrowLeft
ArrowLeftRight IconArrowsLeftRight     ArrowRight IconArrowRight
AtSign IconAt                          Award IconAward
BadgeCheck IconRosetteDiscountCheck    BookOpen IconBook
BookOpenText IconBook2                 Building2 IconBuilding
CalendarCheck IconCalendarCheck        CalendarDays IconCalendar
CalendarRange IconCalendarEvent        CheckCircle2/CircleCheck IconCircleCheck
ChevronDown/Right/Up IconChevron*      CircleX/XCircle IconCircleX
ClipboardCheck IconClipboardCheck      ClipboardEdit IconClipboardText
ClipboardList IconClipboardList        Compass IconCompass
Database IconDatabase                  Download IconDownload
ExternalLink IconExternalLink          Eye IconEye
FileDown IconFileDownload              FileSearch IconFileSearch
FileSpreadsheet IconFileSpreadsheet    FileText/ScrollText IconFileText
FileWarning IconFileAlert              Fingerprint IconFingerprint
Flag IconFlag                          Globe2 IconWorld
GraduationCap/School IconSchool        HardDriveDownload IconServer
HeartPulse IconHeartbeat               History IconHistory
Home IconHome                          Inbox IconInbox
Info IconInfoCircle                    KeyRound IconKey
Layers IconStack2                      LayoutDashboard IconLayoutDashboard
LifeBuoy IconLifebuoy                  ListChecks IconListCheck
Loader2 IconLoader2                    Lock IconLock
LogOut IconLogout                      Mail IconMail
MapPin IconMapPin                      MessageSquareText IconMessage
Pencil IconPencil                      PersonStanding/User IconUser
Phone IconPhone                        Play IconPlayerPlay
PlayCircle IconCirclePlay              Plus IconPlus
Printer IconPrinter                    RefreshCw IconRefresh
Repeat/Repeat2 IconRepeat              RotateCcw IconRotate
Save IconDeviceFloppy                  Search IconSearch
Send IconSend                          Settings2 IconAdjustments
ShieldAlert IconShieldExclamation      ShieldCheck IconShieldCheck
ShieldOff IconShieldOff                Sparkles IconSparkles
Star IconStar                          ThumbsUp IconThumbUp
Trash2 IconTrash                       Undo2 IconArrowBackUp
Upload IconUpload                      UserCircle IconUserCircle
UserCog IconUserCog                    UserMinus IconUserMinus
UserPlus IconUserPlus                  UserSquare2 IconUserSquareRounded
Users IconUsers                        Users2 IconUsersGroup
X IconX
```

Icons accept `size` and `stroke` (default stroke 2). Remove `strokeWidth` when
touching an icon line.

## Tokens (never hard-code hex)

`--jp-bg`, `--jp-bg-deep`, `--jp-surface`, `--jp-surface-2`, `--jp-surface-3`,
`--jp-surface-inverse`, `--jp-border`, `--jp-border-strong`, `--jp-text`,
`--jp-text-2`, `--jp-muted`, `--jp-faint`, `--jp-brand`, `--jp-brand-hover`,
`--jp-brand-soft`, `--jp-brass`, `--jp-success`, `--jp-warning`, `--jp-danger`,
`--jp-info` (each status also has a `-soft` variant), `--jp-radius-*`,
`--jp-shadow-*`, `--jp-font-sans`, `--jp-font-display`, `--jp-font-mono`.

Mantine colours: `seal` is the electric-blue action ramp (primary), `brass` is
the brand red attention ramp, `ink` and `gray` are warm stone, and `dark` is a
neutral dark surface ramp. Use `color="seal"` for primary actions,
`color="red"` for destructive actions and `color="green"` for passing status;
use the CSS variables inside CSS Modules.

Typography is Host Grotesk for both display and body (`--jp-font-sans`,
`--jp-font-display`); the monospace face is only for identifiers and data.
Surfaces use `--jp-radius-lg` / `--jp-radius-xl` (12 / 16px). Buttons, inputs
and other controls are square (radius 0) through the theme and the shared
`Button`.

## Layout

* Page root: plain `<div>`; `PageHeader` already supplies the title block.
* Vertical rhythm: `Stack gap="lg"` or `mb`/`mt` props using the Mantine scale.
* Card grids: `SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="lg"`.
* Cards: `<Paper withBorder p="lg">`. Nested cards get `bg="var(--jp-surface-2)"`.
* Forms: `Stack gap="md"`, two columns via
  `<SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">`.
* Tables ≤ ~20 rows: Mantine `Table` with `verticalSpacing="sm"`. Large
  datasets: `DataGrid`.
* Empty states: the shared `EmptyState` component.
* Loading: `Skeleton` blocks for content, `Spinner` for whole-page waits,
  Mantine `Loader` inside buttons (`loading` prop).

## Mantine input pitfalls (read carefully)

* `TextInput` / `Textarea` / `PasswordInput` forward props to the native
  `<input>`, so `onChange` receives a **native ChangeEvent** — keep the existing
  `(e) => setX(e.target.value)` handlers unchanged. (Verified in the installed
  Mantine 8 source; do not "convert" these to value-based handlers.)
  * Existing handlers that read `e.target.files` (file inputs) stay native:
    keep `<input type="file">` and style it with a CSS module or Mantine `FileButton`.
* `Select` / `MultiSelect` are the exception: `onChange` receives the **value**
  (`string | null`, or an array for multi-select). Values are strings; if the old
  `<option value={d.id}>` posted a number, convert back with `Number(value)`.
  `null` means cleared.
* `NumberInput` gives `number | ''` — keep the original stored type.
* TextInput event handlers may use `e.currentTarget.value`; both `target` and
  `currentTarget` work.
* Checkboxes: `checked` / `onChange={(e) => ...e.currentTarget.checked}`.
* Never change a date string format. If the old input was
  `<input type="date" value="2024-01-31">`, keep that exact representation
  (native `type="date"` inside a styled wrapper is acceptable).
* `required`, `disabled`, `placeholder`, `type`, `min`, `max`, `step` must be
  preserved.

## AG Grid

Use `src/components/DataGrid.jsx` for large administrative datasets
(university registry, secondary students, staff, user accounts, institution
lists). Pattern:

```jsx
<DataGrid
  rowData={rows}
  height={560}
  loading={loading}
  emptyTitle="No students yet"
  emptyHint="Add a record to get started."
  columnDefs={[
    { field: 'matric_no', headerName: 'Matric no.', minWidth: 170,
      cellRenderer: (p) => <Text ff="monospace" size="sm">{p.value}</Text> },
    { field: 'name', headerName: 'Name', flex: 2 },
    { headerName: '', sortable: false, resizable: false, width: 120,
      cellRenderer: (p) => (/* row actions */) },
  ]}
/>
```

* Keep the page's existing data flow, search, pagination and "load more".
* Do not enable selection, editing or row grouping unless the page already had it.
* Row action buttons must call the same handlers with the same arguments.
* Escape values rendered as HTML; prefer React cell renderers over string HTML.

## Motion

* Page transitions already exist in the shells — do not add another wrapper.
* Small entrance animations only: `initial={{opacity:0,y:8}}`,
  `animate={{opacity:1,y:0}}`, 180–320 ms, ease `[0.22,1,0.36,1]`.
* Gate with `useReducedMotion()` (`initial={reduce ? false : ...}`).
* Never animate table/grid rows individually and never delay interaction.
* Use `AnimatePresence` only for small optional panels, never around a page.

## Accessibility

* Every icon-only button needs `aria-label`.
* Keep form labels (`label` prop on Mantine inputs).
* Keep `type="button"` on non-submit buttons inside forms.
* Preserve keyboard reachability of clickable rows/actions.
* Status must not rely on colour alone — keep the text (PASS/FAIL, etc.).

## Acceptance for each page

* All existing API calls, state and handlers remain (diff the logic, not just
  the JSX).
* No Tailwind utility strings remain in `className`.
* No `lucide-react`, `framer-motion` or hard-coded hex colours outside a page
  module's own token block.
* The page renders correctly at 360 px, 768 px and 1440 px widths, with no
  horizontal page scroll and no clipped controls or columns.
* Light and dark themes both read correctly. Text pairings meet WCAG 2 AA; APCA
  is measured separately and is not a WCAG conformance claim.
* Every primary action is electric blue with white text in light mode and dark
  text on the lighter blue in dark mode. The brand red is used for glow,
  selection and attention, not as a second action colour.
* `npx vite build` succeeds.
