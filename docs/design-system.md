# Branchink Design System

A calm, Swiss editorial visual system built for long-form reading, clear version diffs, and unmistakable separation between the public blog and the isolated Admin Console.

## 1. Brand Aesthetic (No AI Slop)
- Archival paper canvas paired with rich carbon ink and deep spruce-pine accent.
- Zero purple/pink gradients, zero neon glows, zero floating blob backgrounds, zero heavy drop shadows.
- Crisp 1px structural rules define hierarchy instead of floating cards on an empty canvas.
- No em dashes in UI copy or documentation. Use colons, periods, commas, or clean line separation.

## 2. Color Pattern & 60-30-10 Percentages

### Public Site (`branchink.bmrauf.me`)
| Share | Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **60%** | Dominant Base | Archival Paper | `#F7F5F0` | Page canvas, reading backdrop |
| **60%** | Soft Wash | Warm Linen | `#EFECE6` | Inline code, muted hovers, subtle wells |
| **30%** | Structural Surface | Crisp White | `#FFFFFF` | Cards, sticky header, editor panels |
| **30%** | Structural Rule | Stone Border | `#E4E0D8` | 1px card borders, dividers, table rules |
| **30%** | Primary Ink | Carbon Ink | `#14181C` | Headings, body prose (WCAG AAA on paper) |
| **30%** | Secondary Ink | Graphite | `#52524E` | Summaries, secondary buttons, metadata |
| **30%** | Muted Ink | Ash | `#73706A` | Timestamps, SHA hashes, block IDs |
| **10%** | Primary Accent | Spruce Pine | `#134E4A` | Primary CTA, active edition border, brand mark, links |
| **10%** | Accent Hover | Deep Pine | `#0F3F3C` | Primary CTA hover state |
| **10%** | Accent Wash | Mist Pine | `#E8F0EE` | Active edition pill, blockquote wash |
| Semantic | Correction / Warning | Burnt Ochre | `#9A3412` on `#FDF4E7` | Mistake corrected badge, open patches, preview notice |
| Semantic | Diff Added | Forest Sage | `#14532D` on `#EAF4EC` | Added lines in visual diffs |
| Semantic | Diff Removed | Wine Rose | `#881337` on `#FCEBEF` | Removed lines in visual diffs |

### Isolated Admin Console (`admin.branchink.bmrauf.me`)
| Share | Role | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **60%** | Dominant Base | `#101418` | Charcoal ink canvas |
| **30%** | Structural Surface & Rules | `#171D23` / `#252E38` | Panels, header, 1px borders |
| **30%** | Text | `#E7E5E0` / `#9AA4AE` | Primary ivory ink and muted labels |
| **10%** | Accent & Signals | `#14B8A6` / `#D97706` / `#E11D48` | Focus/active state, queue warning, destructive actions |

## 3. Typography Hierarchy
- **Display & Article Titles:** Editorial serif stack (`Georgia, "Iowan Old Style", "Palatino Linotype", serif`) with tight tracking (`-0.025em`) and tight line-height (`1.12`).
- **UI & Body Prose:** Clean system sans stack (`ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`) with relaxed prose line-height (`1.75`).
- **Technical Metadata:** System monospace with `tabular-nums` for edition counts, SHA digests, diff line numbers, and stats.

## 4. Responsive Breakpoints & Craft
- **Mobile (`360px` to `639px`):** Single-column flow, `px-4` safe gutters, `overflow-x-hidden` on body, horizontal scroll strictly inside code blocks and diff views, touch-friendly controls (`min-h-[40px]`), `Suggest patch` always visible (no hover-only dead ends).
- **Tablet (`640px` to `1023px`):** Balanced 2-column stat grids, breathable card padding (`p-5 sm:p-6`), tabbed Write/Preview editor.
- **Desktop (`1024px+`):** Structural 2-column feed (`1fr` + `280px` editorial rail), sticky reading sidebar on Post Reader, side-by-side split editor on `/write`, max container width `max-w-6xl`.

## 5. Interactive States
Every interactive button and link handles:
1. Default: crisp border and clear contrast.
2. Hover: subtle wash or shade shift (`150ms`).
3. Active: light tactile press (`active:scale-[0.98]`).
4. Focus-visible: `2px` spruce-pine ring with `2px` offset.
5. Disabled: `opacity-50 pointer-events-none`.
