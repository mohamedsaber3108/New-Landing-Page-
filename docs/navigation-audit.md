# Navigation audit (LM-FE-08)

Date: 2026-12-04. Base: main d15f37c. Scope: audit only. No code was changed.

How this was done: the files were read, not run in a browser. Nothing here was measured on a phone or with a screen reader. Anything that needs a real device is marked "to check". File references use the file and the function or element name, because the read tool gives no line numbers.

Files read: `components/usam-site.tsx` (Nav, Footer), `components/nav-menu.tsx`, `components/nav-menu-data.ts`, `components/nav-link.tsx`, `lib/copy/en.ts` and `ar.ts` (nav and footer parts), `data/products.ts`, `app/[...slug]/page.tsx`, `app/globals.css` (header, mobile nav, discovery strip, footer, LM-FE-07 rules), `e2e/back-navigation.spec.mjs`. Not read: `e2e/a11y-pages.spec.mjs`, `test/nav-menu-handoff.test.ts`, and the `.nav-menu` panel styles (not in the part of globals.css that was read; they may live in another css file).

## Plain words used in this doc

- Screen reader: software that reads the page aloud for blind people.
- `role="menu"` / `role="menuitem"`: tags that tell a screen reader "this is an app-style menu, use arrow keys".
- `aria-haspopup`: a tag that says "this button opens a pop-up".
- `aria-expanded`: a tag that says "open" or "closed".
- `aria-controls`: a tag that says which panel a button opens.
- `aria-current="page"`: a tag that says "this link is the page you are on".
- `sr-only`: a style that hides text on screen but lets screen readers read it.
- WCAG: the web accessibility rulebook. A number such as 2.4.3 is one rule in it.

## 1. Current map

Words used here: "top item" is a word in the header bar. "Submenu" is the panel that opens under it. "NEW TAB" means the link goes to another USAM site (edu, jobs, freelancing-platform, kids on usamif.com) with `?from=usam&lang=en` or `lang=ar` added.

Every top item has two parts: the label is a real link, and a small arrow button next to it opens the submenu. The menu is never deeper than 2 levels (top item, then submenu). All internal targets exist as pages (checked against `routes` in `data/products.ts`), so there are no dead pages.

### Top items (desktop header, and mobile menu)

| # | EN label | AR label | Label links to |
|---|---|---|---|
| 1 | Individuals | الأفراد | /for-individuals |
| 2 | Enterprises | المؤسسات | /for-enterprises |
| 3 | Government | الجهات الحكومية | /government |
| 4 | Explore | استكشف | /explore |
| 5 | Ecosystem | المنظومة | /ecosystem |

### Mobile menu only (below the 5 items)

| EN label | AR label | Target |
|---|---|---|
| Kids & Parents | الأطفال وأولياء الأمور | /kids |
| About | عن يوزام | /about |
| How it works | كيف تعمل يوزام | /how-it-works |

These three are not in the desktop header at all. Desktop reaches About only through the footer. Desktop reaches Kids & Parents through the Individuals submenu and through the footer Explore column.

### Submenus (same items on desktop and mobile)

NEW TAB = opens a USAM product site in a new tab. DUP = same target as the top label above it.

| Top item | EN label | AR label | Target | Notes |
|---|---|---|---|---|
| Individuals | Learning | التعلّم | Education site | NEW TAB |
| | Career opportunities | الفرص المهنية | Career site | NEW TAB |
| | Freelancing | العمل الحر | Freelancing site | NEW TAB |
| | Languages | اللغات | Languages site | NEW TAB |
| | Kids & Parents | الأطفال وأولياء الأمور | /kids | same page; also in footer Explore column |
| Enterprises | Hiring & talent | التوظيف والمواهب | Career site | NEW TAB |
| | Workforce development | تطوير القوى العاملة | Education site | NEW TAB |
| | Project expertise | خبرات المشاريع | Freelancing site | NEW TAB |
| | Partnerships | الشراكات | /for-enterprises | DUP of parent |
| Government | Programs & pathways | البرامج والمسارات | /government | DUP of parent |
| | Learning initiatives | مبادرات التعلّم | Education site | NEW TAB |
| | Youth & early discovery | الشباب والاكتشاف المبكّر | Kids site | NEW TAB |
| | Trust & boundaries | الثقة والحدود | /trust | |
| Explore | Discover by goal | اكتشف حسب الهدف | /explore | DUP of parent |
| | How USAM works | كيف تعمل يوزام | /how-it-works | also in mobile extras and footer |
| | Ask USAM guide | دليل اسأل يوزام | /guide | also in footer |
| | FAQ | الأسئلة الشائعة | /faq | also in footer |
| Ecosystem | Learn — Education | تعلّم — التعليم | Education site | NEW TAB |
| | Grow — Career | تطوّر — المسار المهني | Career site | NEW TAB |
| | Earn — Freelancing | اكسب — العمل الحر | Freelancing site | NEW TAB |
| | Discover — Kids | اكتشف — الأطفال | Kids site | NEW TAB |
| | Speak — Languages | تحدّث — اللغات | Languages site | NEW TAB |
| | Connect — Communities | تواصل — المجتمعات | Communities site | NEW TAB |
| | The connected journey | الرحلة المتصلة | /ecosystem | DUP of parent |

### Other places that link to the same things

| Place | Items | Notes |
|---|---|---|
| Strip under the header ("Product destinations") | USAM Education, Career, Freelancing, Kids, Languages, Communities (all NEW TAB), plus "Not sure where to start?" button (opens the Ask USAM dialog) | On phones (720 px and below) the product names are hidden and only icons show |
| Footer, Product column | The same 4 product sites (NEW TAB) | |
| Footer, Explore column | Individuals, Enterprises, Government, Kids & Parents (/kids) | No link to /explore or /ecosystem |
| Footer, Company | About, Trust, FAQ, Contact, How it works, Pricing | |
| Footer, Resources | Guide, Status, Sitemap, Your Privacy Choices (/privacy-requests) | |
| Footer, Legal | Legal Center, Privacy Policy, Terms, Cookie Policy, Refunds, Payment Security, AI & Data Use, Privacy Requests (/privacy-requests), Cookie Settings button | /privacy-requests is listed twice (Resources and Legal) |

### Differences between English and Arabic

- Same structure, same targets, same order. Only labels differ. Good.
- Age range: nav says "ages 7–15" in English and "من ٧ إلى ١٥" (Arabic-Indic digits) in Arabic. The product copy in `data/products.ts` uses "7 إلى 15" (Western digits). Two styles in one language.
- Footer tagline: EN "Learn · Grow · Work · Discover", AR "تعلم · تطوّر · أنجز · اكتشف". The Ecosystem menu says "Earn" / "اكسب" for the third step. "Work", "Earn" and "أنجز" are three different words for one step.
- Arabic uses "الكارير" in product copy and "المسار المهني" in the menu for the same thing.
- The word "Kids" means two things: /kids (the Kids & Parents page on this site) and the Kids product site. Both appear in the menus.

## 2. Findings

Severity: high = a person is blocked or misled. medium = real friction or a standards gap. low = polish.
Kind: BUG = wrong whatever the owner prefers. DECISION = a choice for the owner (see section 3b).

### Order

| # | What | Where | Why it matters | Severity | Kind |
|---|---|---|---|---|---|
| O1 | The header has no "Contact" and no "Pricing". Both are only in the footer. A visitor who wants to talk to someone or see prices must scroll to the bottom. | `usam-site.tsx` Nav `navItems`; footer `companyLinks` | User: hard to find. SEO: weak internal links to /contact and /pricing | medium | DECISION |
| O2 | Top order is by audience (Individuals, Enterprises, Government), then Explore, then Ecosystem. Nothing shows which is most used, because no click data exists. The first three are audience labels, the last two are topic labels: two kinds of label in one bar. | `Nav` `navItems` | User: a visitor who is none of the three audiences has no obvious start. Explore is the natural start for them but sits 4th | medium | DECISION |
| O3 | Inside Individuals the order is Learning, Career, Freelancing, Kids. Inside Enterprises it is Career, Education, Freelancing. Same three products, different order, no stated reason. | `nav-menu-data.ts` `NAV_MENUS` | User: harder to build a habit | low | DECISION |

### Depth and duplication

| # | What | Where | Why it matters | Severity | Kind |
|---|---|---|---|---|---|
| D1 | Depth is 2 levels. That is fine. | whole menu | none | ok | none |
| D2 | Four submenus end with an item that goes to the same page as the top label (Partnerships, Programs & pathways, Discover by goal, The connected journey). The visitor sees two links to one page. | `NAV_MENUS` | User: wasted row, looks like a different page. SEO: none (same URL) | low | DECISION |
| D3 | The same product appears many times: Education 4 times in menus (Individuals, Enterprises, Government, Ecosystem), plus the strip and the footer. Career and Freelancing 3 times each in menus. Each use has a different label (Learning, Workforce development, Learning initiatives, Learn — Education). | `NAV_MENUS`, strip, footer | User: unclear that these go to one place. Good side: each label fits its audience | medium | DECISION |
| D4 | "Kids" has two destinations with similar names: the /kids page and the Kids product site. The /kids page is linked from the Individuals submenu, the mobile extras and the footer Explore column ("Kids & Parents"). The Kids site is linked from the Government and Ecosystem submenus, the strip and the footer Product column. | `NAV_MENUS`, strip, footer | User: may expect the product but land on an info page, or the reverse | medium | DECISION |
| D5 | /for-talent is a real page but no header or footer link points to it (in the files read). | `data/products.ts` `routes` | User and SEO: a page only reachable by search or direct link | low | DECISION (check other pages first) |

### Labels

| # | What | Where | Why it matters | Severity | Kind |
|---|---|---|---|---|---|
| L1 | "Ask USAM" (button that opens a dialog), "Ask USAM guide" (menu item that opens /guide page), "Guide" (footer) and "Not sure where to start?" (strip button) are four names for two things. | `nav` copy, `NAV_MENUS`, footer | User: unclear which opens what | medium | DECISION |
| L2 | The third step is "Earn", "Work" or "أنجز" depending on the place. Which word wins is a brand choice. | `nav-menu-data.ts`, `en.ts`/`ar.ts` footer tagline | User: inconsistent brand words | low | DECISION |
| L3 | Digits: "٧ إلى ١٥" in the nav, "7 إلى 15" in product copy. Two digit styles in one language is wrong whichever style is chosen. | `nav-menu-data.ts` Kids item, `data/products.ts` | User: inconsistent Arabic | low | BUG |
| L4 | "الكارير" vs "المسار المهني" for Career. Which word wins is a wording choice. | `ar.ts` page copy, `data/products.ts`, `nav-menu-data.ts` | User: inconsistent Arabic | low | DECISION |
| L5 | Top labels are plain words ("Individuals", "Enterprises"). Good. "Ecosystem" is a bit abstract for a first-time visitor. | `nav` copy | User: low | low | DECISION |

### Mobile

| # | What | Where | Why it matters | Severity | Kind |
|---|---|---|---|---|---|
| M1 | On phones (720 px and below) the strip under the header hides the product names (`.discovery-strip a span{display:none}`). The links are then icons with no text, so a screen reader announces an empty link. | `globals.css` media max-width 720px; `Nav` strip | a11y: links with no name fail WCAG 4.1.2 (every control has a name) and 2.4.4 (a link's purpose is clear from its text). User: icon-only links also give no hint they open another site | high | BUG |
| M2 | The mobile menu is `position:absolute` inside a sticky header and has no height limit or scroll. With one submenu open on a small phone it may run past the bottom of the screen with no way to scroll it. | `.mobile-nav` rule in `globals.css`; `Nav` | User: bottom items (Kids, About, How it works) may be out of reach. To check on a real 320 x 568 phone | high (to check) | BUG if confirmed |
| M3 | Length: 5 top rows + 3 extra rows = 8 rows closed. One submenu opens 4 or 5 more, each with a title and a description. Long, but one open at a time. | `MobileNavSection`, `mobile-nav-extra` | User: scrolling, see M2 | medium | DECISION |
| M4 | Tap targets: the menu button is 36 to 38 px wide. The submenu arrow has a 28 px minimum width (LM-FE-07 rule). These pass the 24 px minimum (WCAG 2.5.8, minimum touch size) but not the 44 px comfort size. | `globals.css` `.icon-button,.menu-button`, `.nav-menu-chevron` | User: small targets for thumbs. `.mobile-nav-toggle` size was not found | medium | DECISION |
| M6 | "Opens in a new tab" is announced for product links in the desktop panel, but not in the mobile list, the strip or the footer. | `NavMenu` (has `ui.opensNewTab`), `MobileNavSection` (does not), strip, footer | a11y: users are not told the tab will change (WCAG 3.2.5, advisory: warn before a link changes the window) | medium | BUG |
| M7 | A label tap goes to the page; the submenu needs the small arrow. A visitor who taps "Individuals" to see its choices leaves the page. | `MobileNavSection` | User: surprise. This is a normal pattern but easy to miss | medium | DECISION |
| M8 | Language button on phones is small text, visible. Fine. | `globals.css` | none | ok | none |

(M5 was merged into K2.)

### RTL (Arabic)

| # | What | Where | Why it matters | Severity | Kind |
|---|---|---|---|---|---|
| R1 | The page direction, panel direction and `margin-inline-*` rules mirror correctly by design. Top item order flips because the container is `dir="rtl"`. To check by eye. | `USAMSite` `dir`, `NavMenu` panel `dir` | none found | ok | none |
| R2 | The rule `.locale-ar .mobile-nav a svg:last-child{transform:scaleX(-1)}` is left over from an older menu, but it still matches. In the mobile extra rows (Kids & Parents, About, How it works) each icon sits alone inside a `<span>`, so it is the last child. In Arabic those three icons are flipped left to right. The flip is unwanted: these icons are not arrows. | `globals.css` `.locale-ar` rules; `mobile-nav-extra` | User: three icons look mirrored in Arabic only. Removing the rule is the right fix, and it changes what people see (the icons stop flipping) | low | BUG |
| R3 | The down chevrons are symmetric, so they need no mirroring. The "→" in the English Ecosystem text is "←" in Arabic. Correct. | `NAV_MENUS` | none | ok | none |
| R4 | Header width: logo + 5 top items (icon, label, arrow) + 4 buttons must fit between 1081 and about 1200 px. Arabic labels are different lengths. Not measured. | `.desktop-nav`, `.site-header` | User: possible squeeze or wrap near 1081 px. To check | medium (to check) | BUG if confirmed |

### Keyboard and screen reader

| # | What | Where | Why it matters | Severity | Kind |
|---|---|---|---|---|---|
| K1 | The panel is marked `role="menu"` and its links `role="menuitem"` (tags that say "app-style menu"), and the button says `aria-haspopup="true"` (tag: "opens a pop-up"). That promises arrow-key movement, but there is none. Screen readers switch to a special mode and the user expects arrows. Tab is the only way in. | `NavMenu` | a11y: wrong promise, confusing for screen reader users | high | BUG (see fix in section 3a) |
| K2 | Closing and focus. Escape closes the menu, and so does tapping a link. Tapping outside does not close the mobile menu. After Escape, focus stays where it was, which may be inside a panel that just hid, so it is lost to the top of the page (WCAG 2.4.3: focus moves in a sensible order). The mobile menu button has no `aria-controls` (tag that says which panel the button opens). | `Nav` Escape effect; menu button | User and a11y: a keyboard user loses their place | medium | BUG |
| K3 | Tab order is label, arrow button, then (if open) the panel links, then the next top item. Good. The panel is `hidden` when closed, so closed links are not tabbable. Good. | `NavMenu` | none | ok | none |
| K4 | Tabbing from one item's arrow straight to the next item's label does not close the open panel. The close-on-focus code only reacts to focus leaving the whole header. So a panel can stay open over the page while the user is on another item. | `Nav` `onFocus` effect | a11y and User: panel covers content | medium | BUG |
| K5 | On a mouse device the item opens after 120 ms of hover. A click on the arrow after that toggles it, so it closes. The user clicked to open and ended with it closed. | `NavMenu` `scheduleOpen` + chevron `onClick` | User: the first click seems broken. Not run in a browser | medium | BUG |
| K6 | The current page is not marked. No `aria-current="page"` (tag: "this is the page you are on") on the top label, submenu item, footer link or mobile link. | `NavMenu`, `MobileNavSection`, footer | a11y: screen reader users cannot tell where they are (WCAG 1.3.1: meaning is not only visual, and 2.4.8, advisory: tell people where they are) | medium | BUG |
| K7 | `aria-expanded` (tag: "open" or "closed") and `aria-controls` are set on the submenu arrow button, and the label names the item ("Individuals — Open menu"). Good. | `NavMenu`, `MobileNavSection` | none | ok | none |
| K8 | A skip link ("Skip to content", a first link that jumps past the header) exists. Its target `#main-content` is set on info pages. The home page target was not checked. | `Nav`, `InfoPage` | a11y: skip link dead on home if the id is missing. To check | medium (to check) | BUG if confirmed |
| K9 | Every nav link is a plain `<a>` and causes a full page load. This is on purpose (see `nav-link.tsx`: the client router did not work after deployment). It costs speed and replays page start effects. | `components/nav-link.tsx` | User: slower than app-style navigation. SEO: fine, real links | low | DECISION |

### Footer vs header

| # | What | Where | Why it matters | Severity | Kind |
|---|---|---|---|---|---|
| F1 | The footer "Explore" column lists Individuals, Enterprises, Government and Kids & Parents. It has no link to /explore or /ecosystem, which are header items. | `FooterColumns` `explore` | User and SEO: two main pages have no footer link | medium | DECISION (small) |
| F2 | The header Explore menu repeats three footer links (How it works, Guide, FAQ). The mobile extras repeat How it works. | `NAV_MENUS`, `companyLinks`, `resourcesLinks` | Normal to repeat; just know it | low | none |
| F3 | /privacy-requests appears twice in the footer with two names ("Your Privacy Choices", "Privacy Requests"). | `en.ts`/`ar.ts` footer | User: looks like two things. May be on purpose (a legal wording) | low | DECISION |
| F4 | Footer links open in the same tab, product links in a new tab. Product links in the footer carry no "new tab" note (see M6). | `FooterColumns` | a11y | medium | BUG (part of M6) |

### Tests

- `e2e/back-navigation.spec.mjs` walks 6 pages by link and checks Back and Forward, language, theme and scroll. It does not open a submenu.
- No spec was found whose name says it tests the nav menu (file list only; `a11y-pages.spec.mjs` was not read). `test/nav-menu-handoff.test.ts` exists for the `?from=usam` links.
- Nothing tests Escape, arrow keys, focus return, or the mobile menu.

## 3. Fix options for the owner

### 3a. Pure bugs: no owner decision needed (small PR next)

These are wrong under any choice. Suggested one PR, "nav accessibility fixes", with tests:

1. M1: keep product names readable to screen readers on phones (use the `sr-only` style, a hidden label only screen readers read, instead of `display:none`).
2. K1: remove `role="menu"`, `role="menuitem"` and `aria-haspopup="true"`; treat each submenu as a simple show/hide section (this is the standard pattern for site menus, no arrow keys needed). Default pick over adding arrow keys: less code, nothing new to learn for users.
3. K2: Escape closes the menu and puts focus back on the arrow or menu button that opened it. Add `aria-controls` to the menu button. Tapping outside closes the mobile menu.
4. K4: close an open panel when focus moves to another top item.
5. K5: a click on the arrow while a hover just opened the panel keeps it open (do not toggle it shut).
6. K6: add `aria-current="page"` on the link for the current page (top label, submenu, mobile, footer).
7. M6 and F4: add the "opens in a new tab" note to the mobile list, the strip and the footer product links.
8. L3: one digit style in Arabic.
9. R2: delete the `.locale-ar .mobile-nav a svg:last-child` rule. This is a visible change: the Kids & Parents, About and How it works icons stop flipping in Arabic.
10. To check first, then fix if confirmed: M2 (mobile menu taller than the screen), R4 (header squeeze near 1081 px), K8 (skip link target on home).

### 3b. Decisions for the owner

| Decision | Option A | Option B | Option C | Default and why |
|---|---|---|---|---|
| Top items (O2, L5) | Keep 5 as is | Group into 4: Individuals, Businesses & Government (merge two), Explore, Ecosystem | Put Explore first, then audiences | A. Nothing is broken, and there is no click data to justify a change. Revisit after analytics |
| Contact and Pricing in header (O1) | Leave in footer | Add "Contact" as a plain button on the right of the bar | Add both as plain links | B. One clear action for visitors who want a person. Pricing stays in the footer (not checked: where plans are shown) |
| Duplicate last items (D2) | Keep | Remove the 4 duplicates (the top label already goes there) | Rename them so they say "Overview" | B. Fewer rows, no loss: the top label already links to that page |
| Same product in many menus (D3) | Keep audience labels | One label per product everywhere | Keep but add the product name in each description | A. Audience-specific wording is the point of the menus; C if visitors get confused |
| Kids naming (D4) | "Kids & Parents" for the page, "USAM Kids" for the product everywhere | Send all Kids links to the product | Send all Kids links to /kids first | A. Matches the footer, which already has "Kids & Parents" in Explore and the Kids site in Product |
| Mobile menu length (M3, M7) | Keep accordion | Make the label only open the submenu (no navigation) | Add a "View all" row inside each submenu | C. Keeps the label as a link on desktop and removes the surprise on phones |
| Tap sizes (M4) | Keep 36 to 38 px | Raise menu and arrow buttons to 44 px | | B. Cheap and helps everyone |
| Footer Explore column (F1) | Add Explore and Ecosystem | Leave | | A. Two main pages get a footer link at no cost |
| Privacy link twice (F3) | Keep both | Keep one ("Your Privacy Choices") | | A. May be a legal wording; ask legal before removing |
| Guide naming (L1) | Keep | Button "Ask USAM", page "Guide" everywhere | | B. One name per thing |
| Third step word (L2) | "Earn" / "اكسب" everywhere (the menu word) | "Work" / "أنجز" everywhere (the footer word) | Keep as is | A. The Ecosystem menu already reads Learn → Grow → Earn, and the Freelancing item is about earning |
| Career word in Arabic (L4) | "المسار المهني" everywhere (the menu word) | "الكارير" everywhere (the product-copy word) | Keep as is | A. Plain Arabic, and it is already the menu word |
| /for-talent (D5) | Add to Individuals menu | Leave unlinked | | Check where else it is linked first |
| Full page loads (K9) | Keep plain links | Fix the client router and use it | | A for now. B is a larger task with its own risk |

Default taken, owner may change: every default above.

## 4. What this audit did not do

- No browser, phone or screen reader was used. Items marked "to check" need that.
- The `.nav-menu` panel styles (position, arrow rotation, focus ring in the panel) were not found in the css read, so they are not judged.
- Nothing was measured for page speed or click counts.
- Where plans and prices are shown to visitors was not checked.
