import { z } from 'zod'
import { BilingualName } from '../utils/i18n-helpers'

/* ─── Shared taxonomies (data/shared/*.yaml) ─────────────────── */

/** A source record rendered on generated knowledge pages. */
export const ReferenceEntry = z.object({
  title_zh: z.string().min(1),
  title_en: z.string().min(1),
  url: z.string().url(),
  scope_zh: z.string().min(1),
  scope_en: z.string().min(1),
})
export type ReferenceEntry = z.infer<typeof ReferenceEntry>
export const ReferenceList = z.array(ReferenceEntry).min(1)

export const CrystalSystemEntry = z.object({
  id: z.enum([
    'cubic', 'tetragonal', 'orthorhombic',
    'hexagonal', 'trigonal', 'monoclinic', 'triclinic',
    'amorphous', // opal, obsidian, amber
  ]),
  name_zh: z.string().min(1),
  name_en: z.string().min(1),
  examples: z.array(z.string()).optional(),
  symmetry: z.string().optional(),
  // Phase A: expanded fields for crystal-system reference pages.
  axial_lengths: z.string().optional(),
  angles: z.string().optional(),
  optical_class: z.string().optional(),
  optic_sign: z.string().optional(),
  birefringence: z.string().optional(),
  cleavage: z.string().optional(),
  habit_en: z.string().optional(),
  habit_zh: z.string().optional(),
  description_en: z.string().optional(),
  description_zh: z.string().optional(),
  notable_gems: z.array(z.object({
    name: z.string(),
    ri: z.string(),
    sg: z.string(),
  })).optional(),
})
export const CrystalSystemsFile = z.object({
  systems: z.array(CrystalSystemEntry).length(7),
  references: ReferenceList,
})

export const MohsEntry = z.object({
  hardness: z.number().int().min(1).max(10),
  mineral_zh: z.string().min(1),
  mineral_en: z.string().min(1),
})
export const MohsScaleFile = z.object({
  scale: z.array(MohsEntry).length(10),
})

// Phase D: cause-of-color taxonomy
export const ColorCauseEntry = z.object({
  id: z.enum(['transition-metal', 'color-centers', 'charge-transfer']),
  name_zh: z.string().min(1),
  name_en: z.string().min(1),
  summary_zh: z.string().optional(),
  summary_en: z.string().optional(),
  mechanism_zh: z.string().optional(),
  mechanism_en: z.string().optional(),
  examples: z.array(z.object({
    gem: z.string(),
    // examples use different field names per cause; validate flexibly
    element: z.string().optional(),
    defect: z.string().optional(),
    pair: z.string().optional(),
    host: z.string(),
    color: z.string(),
  })).optional(),
})
export const ColorCausesFile = z.object({
  causes: z.array(ColorCauseEntry).min(1),
  references: ReferenceList,
})

// Phase C: optical phenomena taxonomy
export const OpticalPhenomenonEntry = z.object({
  id: z.string().min(1),
  name_zh: z.string().min(1),
  name_en: z.string().min(1),
  short_zh: z.string().optional(),
  short_en: z.string().optional(),
  summary_zh: z.string().optional(),
  summary_en: z.string().optional(),
  mechanism_zh: z.string().optional(),
  mechanism_en: z.string().optional(),
  // flex-schema examples: vary by phenomenon
  examples: z.array(z.object({
    gem: z.string(),
    host: z.string().optional(),
    needles: z.string().optional(),
    tubes: z.string().optional(),
    layers: z.string().optional(),
    plates: z.string().optional(),
    rays: z.number().optional(),
    day: z.string().optional(),
    incandescent: z.string().optional(),
    base: z.string().optional(),
    colors: z.string().optional(),
    structure: z.string().optional(),
  })).optional(),
})
export const OpticalPhenomenaFile = z.object({
  phenomena: z.array(OpticalPhenomenonEntry).min(1),
  references: ReferenceList,
})

// Phase B: mineral group taxonomy (chemistry-based, Strunz)
export const MineralGroupEntry = z.object({
  id: z.string().min(1),
  name_zh: z.string().min(1),
  name_en: z.string().min(1),
  formula_class: z.string().optional(),
  formula_class_en: z.string().optional(),
  structural_zh: z.string().optional(),
  structural_en: z.string().optional(),
  summary_zh: z.string().optional(),
  summary_en: z.string().optional(),
  gems: z.array(z.object({
    name: z.string(),
    formula: z.string(),
    subgroup: z.string().optional(),
  })).optional(),
})
export const MineralGroupsFile = z.object({
  groups: z.array(MineralGroupEntry).min(1),
  references: ReferenceList,
})

// Phase E–H: module topic taxonomy (grading / cutting / identification /
// gallery). All four share the same generic shape (overview + topics +
// optional examples per topic) so one schema + one generator cover them.
export const TopicExample = z.object({
  gem: z.string().min(1),
  value: z.string().min(1),
  gem_zh: z.string().optional(),
  value_zh: z.string().optional(),
  note_zh: z.string().optional(),
  note_en: z.string().optional(),
})
export const TopicEntry = z.object({
  id: z.string().min(1),
  name_zh: z.string().min(1),
  name_en: z.string().min(1),
  summary_zh: z.string().min(1),
  summary_en: z.string().min(1),
  principles_zh: z.union([z.array(z.string()), z.string()]).optional(),
  principles_en: z.union([z.array(z.string()), z.string()]).optional(),
  // Safety and evidence boundary shown before procedural detail.
  boundary_zh: z.string().optional(),
  boundary_en: z.string().optional(),
  examples: z.array(TopicExample).optional(),
  // Optional mermaid decision-tree / diagram (rendered as a fenced block)
  mermaid_zh: z.string().optional(),
  mermaid_en: z.string().optional(),
  // Optional ordered procedural steps (rendered as raw markdown — tables,
  // numbered lists — for readable identification walkthroughs)
  steps_zh: z.string().optional(),
  steps_en: z.string().optional(),
})
export const TopicFile = z.object({
  overview_zh: z.string().min(1),
  overview_en: z.string().min(1),
  boundary_zh: z.string().optional(),
  boundary_en: z.string().optional(),
  topics: z.array(TopicEntry).min(1),
})

// Evidence records keep a short, reviewable link between a teaching claim and
// the references rendered on the same page. The status is intentionally
// explicit: a teaching summary is useful, but is not presented as a direct
// quotation or a complete professional standard.
export const CuttingEvidenceEntry = z.object({
  id: z.string().min(1),
  topic_id: z.string().min(1),
  claim_zh: z.string().min(1),
  claim_en: z.string().min(1),
  status: z.enum(['source-supported', 'teaching-summary', 'pending-review']),
  source_ids: z.array(z.string().min(1)).min(1),
})
export type CuttingEvidenceEntry = z.infer<typeof CuttingEvidenceEntry>
export const CuttingReferenceEntry = ReferenceEntry.extend({
  id: z.string().min(1),
})
export type CuttingReferenceEntry = z.infer<typeof CuttingReferenceEntry>
export const CuttingTopicsFile = TopicFile.extend({
  references: z.array(CuttingReferenceEntry).min(1),
  evidence_ledger: z.array(CuttingEvidenceEntry).min(1),
})

// Grading uses the same topic shape as the other modules, but its sources and
// claim ledger are required before the content can be published.
export const GradingTopicsFile = TopicFile.extend({
  references: z.array(CuttingReferenceEntry).min(1),
  evidence_ledger: z.array(CuttingEvidenceEntry).min(1),
})
export const IdentificationEvidenceEntry = z.object({
  id: z.string().min(1),
  topic_id: z.string().min(1),
  claim_zh: z.string().min(1),
  claim_en: z.string().min(1),
  status: z.enum(['source-supported', 'teaching-summary', 'pending-review']),
  source_ids: z.array(z.string().min(1)).min(1),
})
export const IdentificationReferenceEntry = ReferenceEntry.extend({
  id: z.string().min(1),
})
export const IdentificationTopicsFile = TopicFile.extend({
  references: z.array(IdentificationReferenceEntry).min(1),
  evidence_ledger: z.array(IdentificationEvidenceEntry).min(1),
})
export const GalleryTopicsFile = TopicFile

/* ─── Maison gallery archive (data/shared/maison-works.yaml) ────── */

export const MaisonWorkType = z.enum(['heritage', 'craft', 'gem-focus'])
export const MaisonName = z.enum([
  'Cartier',
  'Van Cleef & Arpels',
  'Boucheron',
  'Tiffany & Co.',
  'Harry Winston',
  'Graff',
  'Chaumet',
])

export const MaisonWorkEntry = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/, 'kebab-case id'),
  maison: MaisonName,
  name_zh: z.string().min(1),
  name_en: z.string().min(1),
  type: MaisonWorkType,
  year: z.string().min(1),
  gems: z.array(z.string().min(1)).min(1),
  craft: z.string().min(1),
  craft_zh: z.string().optional(),
  style: z.string().min(1),
  style_zh: z.string().optional(),
  summary_zh: z.string().min(1),
  summary_en: z.string().min(1),
  archive_relation_zh: z.string().optional(),
  archive_relation_en: z.string().optional(),
  image: z.string().regex(/^images\//),
  source_url: z.string().url(),
  image_source_url: z.string().url(),
  image_credit: z.string().min(1),
  rights: z.enum(['cc-by-2.0', 'cc-by-sa-2.0', 'cc-by-3.0', 'cc-by-sa-3.0', 'cc-by-sa-4.0', 'cc0', 'public-domain']),
})

export const MaisonWorksFile = z.object({
  works: z.array(MaisonWorkEntry).length(21),
})

/* ─── Gem (data/gemstones/v1/*.yaml) — core 5 modules ───────── */

/** Each gem's mineralogical / chemical identity. */
export const GemCategory = z.object({
  mineral_zh: z.string().min(1),
  mineral_en: z.string().min(1),
  chemical_formula: z.string().min(1),
  crystal_system: CrystalSystemEntry.shape.id,
})

/** Physical / optical measurements used in identification. */
export const GemPhysical = z.object({
  hardness_mohs: z.number().min(1).max(10),
  hardness_note_zh: z.string().optional(),
  hardness_note_en: z.string().optional(),
  specific_gravity: z.number().positive(),
  refractive_index: z.string().regex(/^\d+\.\d+(-\d+\.\d+)?$/, 'Use "1.54" or "1.762-1.770"'),
})

/** Optical phenomena and color causes. */
export const GemOptical = z.object({
  pleochroism: z.enum(['none', 'weak', 'moderate', 'strong']).optional(),
  typical_colors: z.array(BilingualName).min(1),
  color_causes_zh: z.string().min(1),
  color_causes_en: z.string().min(1),
})

/** Common treatments and disclosure requirements. */
export const GemTreatments = z.object({
  common: z.array(z.string()).default([]),
  disclosure_required: z.boolean(),
  note_zh: z.string().optional(),
  note_en: z.string().optional(),
})

/** Combined shared taxonomy file shapes (for validate-data.ts) */
export const SharedSchema = z.object({
  crystal_systems: CrystalSystemsFile,
  mohs_scale: MohsScaleFile,
  color_causes: ColorCausesFile.optional(),
  optical_phenomena: OpticalPhenomenaFile.optional(),
  mineral_groups: MineralGroupsFile.optional(),
  grading_topics: GradingTopicsFile.optional(),
  cutting_topics: CuttingTopicsFile.optional(),
  identification_topics: IdentificationTopicsFile.optional(),
  gallery_topics: GalleryTopicsFile.optional(),
  maison_works: MaisonWorksFile.optional(),
})

/** The full Gem YAML shape. */
/** Gem image references. Paths relative to docs/public/images/gems/{id}/ */
export const GemImage = z.object({
  src: z.string().min(1),
  alt: z.object({
    zh: z.string().trim().min(1),
    en: z.string().trim().min(1),
  }),
})

export const GemImages = z.object({
  main: GemImage.optional(),
  gallery: z.array(GemImage).optional(),
}).optional()

export const GemSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/, 'kebab-case id'),
  names: BilingualName,
  category: GemCategory,
  physical: GemPhysical,
  optical: GemOptical,
  treatments: GemTreatments,
  images: GemImages,
  // Phase I: provenance & lore (optional)
  origin: z.array(BilingualName).optional(),
  history_zh: z.string().optional(),
  history_en: z.string().optional(),
})
export type Gem = z.infer<typeof GemSchema>
