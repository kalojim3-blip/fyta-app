export type PotSize = "xs" | "sm" | "md" | "lg" | "xl";

export type PotMaterial = "plastic" | "terracotta" | "ceramic";

export type PlantLocation = "indoor" | "balcony";

export type WateringAction = "watered" | "manual_watered" | "still_moist";

export type SeasonKey = "winter" | "spring" | "summer" | "autumn";

export type SpeciesProfile = "succulent" | "thirsty" | "mediterranean" | "tropical";

export type NoDrainageSensitivity = "low" | "medium" | "high";

export interface PlantCareProfile {
  speciesProfile: SpeciesProfile;
  recognizedSpecies?: string;
  baseFrequencyDays: number;
  checkDepthMinCm: number;
  checkDepthMaxCm: number;
  checkDepthLabel?: string;
  waterFactor: number;
  noDrainageSensitivity: NoDrainageSensitivity;
  careTip?: string;
}

export interface SpeciesCandidate {
  name: string;
  subtitle: string;
  careProfile: PlantCareProfile;
}

export interface PlantAnalysisResult {
  source: "gemini" | "fallback";
  model?: string;
  plantDetected: boolean;
  notice?: string | null;
  speciesCandidates: SpeciesCandidate[];
  potSizeRanking: PotSize[];
  potSizeReason?: string;
  potMaterialRanking: PotMaterial[];
  potMaterialReason?: string;
  hasDrainage: boolean;
  drainageReason?: string;
  location: PlantLocation;
  locationReason?: string;
}

export interface PlantRow {
  id: string;
  name: string;
  notes: string | null;
  photo_path: string | null;
  pot_size: PotSize;
  has_drainage: boolean;
  pot_material: PotMaterial;
  location: PlantLocation;
  care_profile?: PlantCareProfile | null;
  interval_adjustment_days: number;
  last_watered_at: string | null;
  next_check_date: string;
  created_at: string;
  updated_at: string;
}

export interface WateringLogRow {
  id: string;
  plant_id: string;
  action: WateringAction;
  amount_ml: number | null;
  watered_at: string;
  notes: string | null;
}

export interface WateringPlan {
  frequencyDays: number;
  amountMl: number;
  waterDisplay: string;
  checkDepthLabel: string;
  season: SeasonKey;
  seasonLabel: string;
  profile: SpeciesProfile;
  profileLabel: string;
  drainageTip: string | null;
  careTip?: string | null;
}

export interface PlantWithMeta extends PlantRow {
  photo_url: string | null;
  plan: WateringPlan;
  recent_waterings: WateringLogRow[];
  days_until_check: number;
  is_due_today: boolean;
  is_overdue: boolean;
}

export const POT_SIZE_OPTIONS: ReadonlyArray<{
  value: PotSize;
  label: string;
  diameter: string;
  fullLabel: string;
}> = [
  {
    value: "xs",
    label: "Πολύ μικρή",
    diameter: "έως 10 εκ.",
    fullLabel: "Πολύ μικρή (έως 10 εκ.)",
  },
  {
    value: "sm",
    label: "Μικρή",
    diameter: "11–15 εκ.",
    fullLabel: "Μικρή (11–15 εκ.)",
  },
  {
    value: "md",
    label: "Μεσαία",
    diameter: "16–22 εκ.",
    fullLabel: "Μεσαία (16–22 εκ.)",
  },
  {
    value: "lg",
    label: "Μεγάλη",
    diameter: "23–30 εκ.",
    fullLabel: "Μεγάλη (23–30 εκ.)",
  },
  {
    value: "xl",
    label: "Πολύ μεγάλη δαπέδου",
    diameter: "31+ εκ.",
    fullLabel: "Πολύ μεγάλη δαπέδου (31+ εκ.)",
  },
];

export const POT_MATERIAL_OPTIONS: ReadonlyArray<{
  value: PotMaterial;
  label: string;
  hint: string;
}> = [
  { value: "plastic", label: "Πλαστική", hint: "Κρατάει περισσότερη υγρασία" },
  { value: "terracotta", label: "Πήλινη", hint: "Αναπνέει και στεγνώνει πιο γρήγορα" },
  { value: "ceramic", label: "Κεραμική", hint: "Ισορροπημένη συγκράτηση υγρασίας" },
];

export const LOCATION_OPTIONS: ReadonlyArray<{
  value: PlantLocation;
  label: string;
  hint: string;
}> = [
  { value: "indoor", label: "Εσωτερικός χώρος", hint: "Προστατευμένο από ήλιο & αέρα" },
  { value: "balcony", label: "Μπαλκόνι", hint: "Περισσότερο φως, αέρας & εξάτμιση" },
];

export const POT_SIZE_LABELS: Record<PotSize, string> = {
  xs: "Πολύ μικρή (έως 10 εκ.)",
  sm: "Μικρή (11–15 εκ.)",
  md: "Μεσαία (16–22 εκ.)",
  lg: "Μεγάλη (23–30 εκ.)",
  xl: "Πολύ μεγάλη δαπέδου (31+ εκ.)",
};

export const POT_MATERIAL_LABELS: Record<PotMaterial, string> = {
  plastic: "Πλαστική",
  terracotta: "Πήλινη",
  ceramic: "Κεραμική",
};

export const LOCATION_LABELS: Record<PlantLocation, string> = {
  indoor: "Εσωτερικός χώρος",
  balcony: "Μπαλκόνι",
};

export const QUICK_PLANT_SUGGESTIONS = [
  "Μονστέρα",
  "Πόθος",
  "Φίκος",
  "Σπαθίφυλλο",
  "Κάκτος",
  "Αλόη",
  "Βασιλικός",
  "Ελιά",
  "Λεβάντα",
  "Γεράνι",
] as const;
