"use client";

import { useState } from "react";
import { Check, Minus, Plus, Search, X } from "lucide-react";
import { Input } from "@/src/components/ui/input";
import { cn } from "@/src/lib/utils";

/* "Quick add" under a staff note box: pick a tooth, tap a treatment chip and
 * one line is written into the note, e.g. "Q4 · 1st Molar | RCT | Single Sitting".
 * The note text is the only state that is saved - a chip is ticked when its
 * exact line is in the text, and tapping it again removes just that line. A
 * line edited by hand no longer matches, so a chip can never delete it. */

interface Chip {
  label: string;
  procedure: string;
  detail?: string;
}

interface Category {
  name: string;
  chips: Chip[];
}

/** One chip per sitting, so the note says exactly which one was done. */
const sittings = (name: string, procedure: string, count: number): Chip[] =>
  Array.from({ length: count }, (_, i) => ({ label: `${name} Appt ${i + 1}`, procedure, detail: `Multi Appt ${i + 1}` }));

/** Chips whose detail is simply their own label. */
const same = (procedure: string, labels: string[]): Chip[] =>
  labels.map((label) => ({ label, procedure, detail: label }));

const CATEGORIES: Category[] = [
  { name: "OPD", chips: [{ label: "OPD / Checkup done", procedure: "OPD / Checkup done" }] },
  {
    name: "X-ray",
    chips: [
      { label: "Pre X-ray", procedure: "X-ray: Pre X-ray" },
      { label: "Post X-ray", procedure: "X-ray: Post X-ray" },
    ],
  },
  {
    name: "Scaling & Gums",
    chips: [
      { label: "Simple Scaling (Single)", procedure: "Scaling", detail: "Simple (Single Sitting)" },
      ...sittings("Scaling", "Scaling", 3),
      { label: "Curettage & Scaling (Single)", procedure: "Curettage & Scaling", detail: "Single Sitting" },
      ...sittings("Curettage & Scaling", "Curettage & Scaling", 3),
      { label: "Gum Surgery (Single)", procedure: "Gum Surgery", detail: "Single Sitting" },
      ...sittings("Gum Surgery", "Gum Surgery", 3),
    ],
  },
  {
    name: "Filling",
    chips: [
      { label: "Temporary", procedure: "Filling", detail: "Temporary" },
      { label: "Permanent - GIC", procedure: "Filling", detail: "Permanent (GIC)" },
      { label: "Permanent - Composite", procedure: "Filling", detail: "Permanent (Composite)" },
      { label: "Permanent - Others", procedure: "Filling", detail: "Permanent (Others)" },
    ],
  },
  {
    name: "RCT",
    chips: [
      { label: "Single Sitting", procedure: "RCT", detail: "Single Sitting" },
      ...[1, 2, 3, 4].flatMap((n) =>
        ["Done", "Under Process"].map((state) => ({
          label: `Appt ${n} - ${state}`,
          procedure: "RCT",
          detail: `Multi Appt ${n} - ${state}`,
        }))
      ),
    ],
  },
  {
    name: "Crown & Bridge",
    chips: same("Crown & Bridges", [
      "Single Crown", "Multiple Crowns", "Tooth Prep", "Impression Record", "Temp Crown", "Trial", "Permanent Cementation",
    ]),
  },
  {
    name: "Extraction",
    chips: [
      { label: "Normal", procedure: "Extraction", detail: "Normal" },
      { label: "Surgical", procedure: "Extraction", detail: "Surgical" },
    ],
  },
  {
    name: "Implant",
    chips: [
      { label: "Single Implant", procedure: "Implant", detail: "Single Implant" },
      { label: "Multiple Implants", procedure: "Implant", detail: "Multiple Implants" },
      ...sittings("Implant", "Implant", 4),
    ],
  },
  {
    name: "Surgery",
    chips: [
      { label: "Surgery", procedure: "Dental Surgery" },
      ...["Suture Placement", "Suture Removal", "Soft Tissue Grafting", "Hard Tissue / Bone Grafting"].map((label) => ({
        label,
        procedure: label,
      })),
    ],
  },
  {
    name: "Aesthetic",
    chips: [
      ...same("Aesthetic", ["Smile Design", "Smile Makeover"]),
      { label: "Aesthetic Note", procedure: "Aesthetic" },
    ],
  },
  {
    name: "Pediatric",
    chips: [
      ...same("Pediatric", ["SDF Application", "Fluoride Varnish", "IPC", "DPC"]),
      { label: "Pulpotomy (Single)", procedure: "Pulpotomy", detail: "Single Sitting" },
      ...sittings("Pulpotomy", "Pulpotomy", 3),
      { label: "Pulpectomy (Single)", procedure: "Pulpectomy", detail: "Single Sitting" },
      ...sittings("Pulpectomy", "Pulpectomy", 3),
      ...same("Pediatric", [
        "Pediatric Crowns", "Primary Teeth Extraction", "Space Maintainers", "Apexogenesis", "Apexification",
        "Non-vital tooth with open apex",
      ]),
    ],
  },
  {
    name: "Material",
    chips: same("Material", [
      "Calcium Hydroxide (Only)", "Calcium Hydroxide with Iodoform", "Metapex", "Vitapex", "MTA Putty", "Dycal (Retro)",
      "MTA Application / Placement",
    ]),
  },
  {
    name: "Ortho & Aligners",
    chips: [
      { label: "Orthodontic Treatment", procedure: "Orthodontic Treatment" },
      { label: "Aligners", procedure: "Aligners" },
    ],
  },
  { name: "FMR", chips: sittings("FMR", "FMR", 6) },
  {
    name: "FMR + Implant",
    chips: sittings("FMR w/ Implant", "FMR w/ Implant & Missing Teeth", 6),
  },
];

const QUADRANTS = [
  { id: "Q1", hint: "Upper Right" },
  { id: "Q2", hint: "Upper Left" },
  { id: "Q3", hint: "Lower Left" },
  { id: "Q4", hint: "Lower Right" },
];
/** Front to back, the order of the clinic's tooth chart. */
const ADULT_TEETH = [
  "Central Incisor", "Lateral Incisor", "Canine", "1st Premolar", "2nd Premolar", "1st Molar", "2nd Molar", "3rd Molar",
];
/** Milk teeth go by letter in every quadrant - children have no premolars or 3rd molar. */
const KIDS_TEETH = [
  { id: "A", hint: "Central Incisor" },
  { id: "B", hint: "Lateral Incisor" },
  { id: "C", hint: "Canine" },
  { id: "D", hint: "1st Molar" },
  { id: "E", hint: "2nd Molar" },
];

/** Categories with only the chips matching the search (all of them when the name matches). */
function searchCategories(query: string): Category[] {
  const q = query.toLowerCase();
  return CATEGORIES.map((c) =>
    c.name.toLowerCase().includes(q)
      ? c
      : { ...c, chips: c.chips.filter((chip) => `${chip.label} ${chip.procedure} ${chip.detail ?? ""}`.toLowerCase().includes(q)) }
  ).filter((c) => c.chips.length > 0);
}

const hasLine = (text: string, line: string) => text.split("\n").some((l) => l.trim() === line);
const removeLine = (text: string, line: string) => text.split("\n").filter((l) => l.trim() !== line).join("\n");
const addLine = (text: string, line: string) => (text.trim() ? `${text.trimEnd()}\n${line}` : line);

function Pill({ selected, added, className, ...props }: React.ComponentProps<"button"> & { selected?: boolean; added?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={Boolean(selected || added)}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 border border-input bg-background px-2.5 py-1.5 text-xs font-medium transition-colors hover:border-[#1F7A4A]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
        selected && "border-[#1F7A4A] bg-[#1F7A4A] text-white dark:border-primary dark:bg-primary dark:text-primary-foreground",
        added && "border-[#1F7A4A]/40 bg-[#E8F3EC] text-[#1F7A4A] dark:bg-emerald-500/15 dark:text-emerald-300",
        className
      )}
      {...props}
    />
  );
}

const headingClass = "text-[11px] font-semibold uppercase tracking-wide text-muted-foreground";

interface NoteQuickAddProps {
  id: string;
  /** Name of the note box, for screen readers. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  disabled?: boolean;
}

export function NoteQuickAdd({ id, label, value, onChange, maxLength, disabled }: NoteQuickAddProps) {
  const [open, setOpen] = useState(false);
  const [quadrant, setQuadrant] = useState("");
  const [tooth, setTooth] = useState("");
  const [shortNote, setShortNote] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [search, setSearch] = useState("");
  const [full, setFull] = useState(false);

  const toothLabel = [quadrant, tooth.trim()].filter(Boolean).join(" · ");
  const query = search.trim();
  const shown = query ? searchCategories(query) : CATEGORIES.filter((c) => c.name === categoryName);

  const lineFor = (chip: Chip) =>
    [toothLabel, chip.procedure, [chip.detail, shortNote.trim()].filter(Boolean).join(" · ")].filter(Boolean).join(" | ");

  const toggleChip = (chip: Chip) => {
    const line = lineFor(chip);
    const next = hasLine(value, line) ? removeLine(value, line) : addLine(value, line);
    // Setting the text from code skips the box's own maxLength, so check it here.
    const tooLong = next.length > maxLength && next.length > value.length;
    setFull(tooLong);
    if (!tooLong) onChange(next);
  };

  return (
    <div className="mt-2" data-quick-add={open ? "open" : "closed"}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-quick-add`}
        aria-label={`${open ? "Hide quick add" : "Quick add tooth and treatment"} - ${label}`}
        disabled={disabled}
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8F3EC] px-3 py-1.5 text-xs font-semibold text-[#1F7A4A] transition-colors hover:bg-[#d9ebe0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 dark:bg-emerald-500/15 dark:text-emerald-300"
      >
        {open ? <Minus className="h-3.5 w-3.5" aria-hidden /> : <Plus className="h-3.5 w-3.5" aria-hidden />}
        {open ? "Hide quick add" : "Quick add (tooth & treatment)"}
      </button>

      {open && (
        <div id={`${id}-quick-add`} className="mt-2 space-y-3 rounded-lg border border-[#E3E9E5] bg-[#F8FAF9] p-3 dark:border-border dark:bg-muted/30">
          <div className="space-y-2">
            <div className="flex min-h-5 items-center justify-between gap-2">
              <p className={headingClass}>1. Tooth</p>
              {toothLabel && (
                <button
                  type="button"
                  aria-label={`Clear tooth ${toothLabel}`}
                  disabled={disabled}
                  onClick={() => {
                    setQuadrant("");
                    setTooth("");
                  }}
                  className="inline-flex min-w-0 items-center gap-1 rounded text-xs font-semibold text-[#1F7A4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-emerald-300"
                >
                  <span className="truncate">{toothLabel}</span>
                  <X className="h-3.5 w-3.5 shrink-0" aria-hidden />
                </button>
              )}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {QUADRANTS.map((q) => (
                <Pill
                  key={q.id}
                  selected={quadrant === q.id}
                  disabled={disabled}
                  title={q.hint}
                  onClick={() => setQuadrant(quadrant === q.id ? "" : q.id)}
                  className="flex-col justify-center gap-0 rounded-lg px-1"
                >
                  {q.id}
                  <span className="text-[10px] font-normal leading-tight opacity-80">{q.hint}</span>
                </Pill>
              ))}
            </div>
            <div role="group" aria-label="Adult teeth" className="space-y-1">
              <p className="text-[11px] font-medium text-muted-foreground">Adult</p>
              <div className="flex flex-wrap gap-1.5">
                {ADULT_TEETH.map((t) => (
                  <Pill key={t} selected={tooth.trim() === t} disabled={disabled} onClick={() => setTooth(tooth.trim() === t ? "" : t)} className="rounded-full">
                    {t}
                  </Pill>
                ))}
              </div>
            </div>
            <div role="group" aria-label="Kids teeth" className="space-y-1">
              <p className="text-[11px] font-medium text-muted-foreground">Kids (milk teeth)</p>
              <div className="grid grid-cols-5 gap-1.5">
                {KIDS_TEETH.map((t) => (
                  <Pill
                    key={t.id}
                    selected={tooth.trim() === t.id}
                    disabled={disabled}
                    title={t.hint}
                    onClick={() => setTooth(tooth.trim() === t.id ? "" : t.id)}
                    className="flex-col justify-center gap-0 rounded-lg px-1"
                  >
                    {t.id}
                    <span className="text-[10px] font-normal leading-tight opacity-80">{t.hint}</span>
                  </Pill>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <Input aria-label="Tooth number or name" placeholder="Tooth no." maxLength={40} value={tooth} disabled={disabled}
                onChange={(e) => setTooth(e.target.value)} />
              <Input aria-label="Short note" placeholder="Short note" maxLength={100} value={shortNote} disabled={disabled}
                onChange={(e) => setShortNote(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <p className={headingClass}>2. Treatment</p>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input aria-label="Search treatments" placeholder="Search: rct, suture, implant…" className="px-8" value={search} disabled={disabled}
                onChange={(e) => setSearch(e.target.value)} />
              {search && (
                <button type="button" aria-label="Clear search" onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              )}
            </div>
            {/* One swipeable row on phones. contain: its full width must not stretch the dialog's grid. */}
            {!query && (
              <div className="flex gap-1.5 overflow-x-auto p-0.5 [contain:inline-size] sm:flex-wrap">
                {CATEGORIES.map((c) => (
                  <Pill key={c.name} selected={categoryName === c.name} disabled={disabled} onClick={() => setCategoryName(categoryName === c.name ? "" : c.name)} className="rounded-lg">
                    {c.name}
                  </Pill>
                ))}
              </div>
            )}
          </div>

          {shown.map((c) => (
            <div key={c.name} className="space-y-2">
              <p className={headingClass}>{query ? c.name : `3. ${c.name} – tap to add`}</p>
              <div className="flex flex-wrap gap-1.5">
                {c.chips.map((chip) => {
                  const added = hasLine(value, lineFor(chip));
                  return (
                    <Pill key={chip.label} added={added} disabled={disabled} onClick={() => toggleChip(chip)} className="shrink rounded-full text-left">
                      {added && <Check className="h-3 w-3 shrink-0" aria-hidden />}
                      {chip.label}
                    </Pill>
                  );
                })}
              </div>
            </div>
          ))}
          {query && shown.length === 0 && <p className="text-xs text-muted-foreground">No treatment matches &ldquo;{query}&rdquo;.</p>}
          {full && (
            <p role="alert" className="text-xs font-medium text-destructive">
              The note is full ({maxLength} characters). Shorten it to add more.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
