export const MAX_PROFILES = 10;

export type ProfileAvatarColor =
  | "emerald"
  | "amber"
  | "sky"
  | "retro"
  | "arcade"
  | "witcher";

export type MusicalTheme = "retro" | "arcade" | "witcher";

export function isMusicalTheme(theme: ProfileAvatarColor): theme is MusicalTheme {
  return theme === "retro" || theme === "arcade" || theme === "witcher";
}

export const DEFAULT_PROFILE_THEME: ProfileAvatarColor = "emerald";

export function resolveProfileTheme(raw: unknown): ProfileAvatarColor {
  if (typeof raw === "string") {
    const val = raw.trim().toLowerCase();
    if (
      val === "amber" ||
      val === "sky" ||
      val === "emerald" ||
      val === "retro" ||
      val === "arcade" ||
      val === "witcher"
    ) {
      return val;
    }
  }
  return DEFAULT_PROFILE_THEME;
}

export const PROFILE_AVATAR_OPTIONS: ReadonlyArray<{
  value: ProfileAvatarColor;
  label: string;
  subtitle: string;
  isDefault?: boolean;
  hasMusic?: boolean;
  musicLabel?: string;
  isDark?: boolean;
  gradient: string;
  themeColor: string;
  previewBg: string;
  previewCard: string;
  previewButton: string;
  previewInk: string;
  badgeBg: string;
  badgeText: string;
}> = [
  {
    value: "emerald",
    label: "Βοτανικός Κήπος",
    subtitle: "Ζεστό κρεμ & πράσινο λιβαδιού",
    isDefault: true,
    gradient: "from-[#2D8A56] via-[#3FA367] to-[#5EBC7B]",
    themeColor: "#2D8A56",
    previewBg: "#FFF8E7",
    previewCard: "#FFFDF6",
    previewButton: "#349B5F",
    previewInk: "#1F3322",
    badgeBg: "bg-[#E3F5E4]",
    badgeText: "text-[#1F5E3A]",
  },
  {
    value: "amber",
    label: "Ζεστό Απόγευμα",
    subtitle: "Ηλιοβασίλεμα, τερακότα & θαλπωρή",
    gradient: "from-[#D45534] via-[#E67242] to-[#F39A4A]",
    themeColor: "#D45534",
    previewBg: "#FDF1DF",
    previewCard: "#FFF9F0",
    previewButton: "#DF643B",
    previewInk: "#3A2418",
    badgeBg: "bg-[#FFE4CC]",
    badgeText: "text-[#8F341D]",
  },
  {
    value: "sky",
    label: "Ουρανός & Λιβάδι",
    subtitle: "Φωτεινός ουρανός & συννεφάκια",
    gradient: "from-[#2680C2] via-[#3E9EDB] to-[#6BC3F0]",
    themeColor: "#2680C2",
    previewBg: "#F3FAFF",
    previewCard: "#FFFFFF",
    previewButton: "#2D8ED0",
    previewInk: "#1B3147",
    badgeBg: "bg-[#DCF1FC]",
    badgeText: "text-[#1B5B8C]",
  },
  {
    value: "retro",
    label: "Ρετρό 8-bit",
    subtitle: "Παλιό 2D παιχνίδι (Pokémon / Tetris) με 8-bit μουσική",
    hasMusic: true,
    musicLabel: "8-bit Chiptune",
    isDark: false,
    gradient: "from-[#1C6B32] via-[#2B8A3E] to-[#3B9C42]",
    themeColor: "#1C6B32",
    previewBg: "#E8F4C8",
    previewCard: "#F6FBE4",
    previewButton: "#2B8A3E",
    previewInk: "#0F380F",
    badgeBg: "bg-[#C5E489]",
    badgeText: "text-[#0F380F]",
  },
  {
    value: "arcade",
    label: "Νέον Arcade",
    subtitle: "Σκούρο 2D arcade 80s/90s με ρετρό μουσική",
    hasMusic: true,
    musicLabel: "Ρετρό Arcade",
    isDark: true,
    gradient: "from-[#240A5C] via-[#4F148A] to-[#94137C]",
    themeColor: "#240A5C",
    previewBg: "#0F0B24",
    previewCard: "#181238",
    previewButton: "#0086B8",
    previewInk: "#F2F7FF",
    badgeBg: "bg-[#221A4B]",
    badgeText: "text-[#66F3FF]",
  },
  {
    value: "witcher",
    label: "Witcher",
    subtitle: "Σκοτεινή ατμόσφαιρα Witcher 3 με μουσική Fields of Ard Skellig",
    hasMusic: true,
    musicLabel: "Fields of Ard Skellig",
    isDark: true,
    gradient: "from-[#2A0B18] via-[#4F1024] to-[#1D1229]",
    themeColor: "#2A0B18",
    previewBg: "#120E16",
    previewCard: "#1C1622",
    previewButton: "#9E1B32",
    previewInk: "#EFE6D5",
    badgeBg: "bg-[#2E1924]",
    badgeText: "text-[#F0DFC0]",
  },
];

export type ProfileAvatarIcon =
  | "sprout"
  | "sunflower"
  | "cactus"
  | "cat"
  | "puppy"
  | "fox"
  | "owl"
  | "frog"
  | "bee";

export const DEFAULT_PROFILE_AVATAR: ProfileAvatarIcon = "sprout";

export function resolveProfileAvatar(raw: unknown): ProfileAvatarIcon {
  if (typeof raw === "string") {
    const val = raw.trim().toLowerCase();
    if (
      val === "sprout" ||
      val === "sunflower" ||
      val === "cactus" ||
      val === "cat" ||
      val === "puppy" ||
      val === "fox" ||
      val === "owl" ||
      val === "frog" ||
      val === "bee"
    ) {
      return val;
    }
  }
  return DEFAULT_PROFILE_AVATAR;
}

export const PROFILE_AVATAR_ICON_OPTIONS: ReadonlyArray<{
  value: ProfileAvatarIcon;
  label: string;
  bg: string;
  ring: string;
  isDefault?: boolean;
}> = [
  { value: "sprout", label: "Βλαστάρι", bg: "#DFF5E1", ring: "#2D8A56", isDefault: true },
  { value: "sunflower", label: "Ηλιοτρόπιο", bg: "#FFF1C2", ring: "#D99116" },
  { value: "cactus", label: "Κάκτος", bg: "#E8F5D6", ring: "#4D8B46" },
  { value: "cat", label: "Γατούλα", bg: "#FFE5D1", ring: "#D46A3E" },
  { value: "puppy", label: "Σκυλάκι", bg: "#FCE9C8", ring: "#B8742A" },
  { value: "fox", label: "Αλεπού", bg: "#FFE0CC", ring: "#C85628" },
  { value: "owl", label: "Κουκουβάγια", bg: "#E6E6FA", ring: "#64549E" },
  { value: "frog", label: "Βατραχάκι", bg: "#DDF5DC", ring: "#2F8C52" },
  { value: "bee", label: "Μελισσούλα", bg: "#FFF4BF", ring: "#C98C12" },
];

export const DEFAULT_REMINDER_HOUR = 18;

export function resolveReminderHour(raw: unknown): number {
  if (typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw <= 23) {
    return raw;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (/^\d{1,2}$/.test(trimmed)) {
      const parsed = Number.parseInt(trimmed, 10);
      if (parsed >= 0 && parsed <= 23) {
        return parsed;
      }
    }
  }
  return DEFAULT_REMINDER_HOUR;
}

export function formatReminderHourLabel(hour: number): string {
  const safe = resolveReminderHour(hour);
  return `${String(safe).padStart(2, "0")}:00`;
}

export const REMINDER_HOUR_OPTIONS: ReadonlyArray<{
  value: number;
  label: string;
  period: string;
  isDefault?: boolean;
}> = Array.from({ length: 24 }, (_, h) => ({
  value: h,
  label: `${String(h).padStart(2, "0")}:00`,
  period:
    h >= 5 && h < 12
      ? "Πρωί"
      : h >= 12 && h < 17
        ? "Μεσημέρι"
        : h >= 17 && h < 21
          ? "Απόγευμα"
          : "Βράδυ",
  isDefault: h === DEFAULT_REMINDER_HOUR,
}));

export type WeatherCity = "komotini" | "thessaloniki" | "athens";

export const DEFAULT_WEATHER_CITY: WeatherCity = "thessaloniki";

export interface WeatherCityOption {
  value: WeatherCity;
  label: string;
  lat: number;
  lon: number;
  isDefault?: boolean;
}

export const WEATHER_CITY_OPTIONS: ReadonlyArray<WeatherCityOption> = [
  {
    value: "thessaloniki",
    label: "Θεσσαλονίκη",
    lat: 40.6401,
    lon: 22.9444,
  },
  {
    value: "athens",
    label: "Αθήνα",
    lat: 37.9838,
    lon: 23.7275,
  },
  {
    value: "komotini",
    label: "Κομοτηνή",
    lat: 41.1192,
    lon: 25.4054,
  },
];

function normalizeCityKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function isValidWeatherCityInput(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const val = normalizeCityKey(raw);
  return (
    val === "komotini" ||
    val === "κομοτηνη" ||
    val === "thessaloniki" ||
    val === "θεσσαλονικη" ||
    val === "athens" ||
    val === "αθηνα"
  );
}

export function resolveWeatherCity(raw: unknown): WeatherCity {
  if (typeof raw === "string") {
    const val = normalizeCityKey(raw);
    if (val === "komotini" || val === "κομοτηνη") return "komotini";
    if (val === "thessaloniki" || val === "θεσσαλονικη") return "thessaloniki";
    if (val === "athens" || val === "αθηνα") return "athens";
  }
  return DEFAULT_WEATHER_CITY;
}

export function getWeatherCityOption(city: WeatherCity): WeatherCityOption {
  const normalized = resolveWeatherCity(city);
  return (
    WEATHER_CITY_OPTIONS.find((opt) => opt.value === normalized) ??
    WEATHER_CITY_OPTIONS[0]
  );
}

export type WeatherAlertKind = "heatwave" | "frost";
export type WeatherAlertTimeframe = "today" | "tomorrow";

export interface WeatherAlert {
  kind: WeatherAlertKind;
  timeframe: WeatherAlertTimeframe;
  city: WeatherCity;
  cityLabel: string;
  temperatureC: number;
  todayMaxC: number;
  todayMinC: number;
  title: string;
  shortBanner: string;
  tips: string[];
}

export interface ProfileRow {
  id: string;
  name: string;
  pin_hash: string;
  email: string | null;
  avatar_color: ProfileAvatarColor;
  avatar_icon: ProfileAvatarIcon;
  reminder_hour: number;
  weather_city: WeatherCity;
  is_owner: boolean;
  push_subscriptions: unknown;
  last_reminder_sent_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProfileLoginOption {
  id: string;
  name: string;
  avatar_color: ProfileAvatarColor;
  avatar_icon: ProfileAvatarIcon;
  is_owner: boolean;
}

export interface PublicProfile {
  id: string;
  name: string;
  email: string;
  avatar_color: ProfileAvatarColor;
  avatar_icon: ProfileAvatarIcon;
  reminder_hour: number;
  weather_city: WeatherCity;
  is_owner: boolean;
  created_at?: string;
}

export type PotSize = "xs" | "sm" | "md" | "lg" | "xl";

export type PotMaterial = "plastic" | "terracotta" | "ceramic";

export type PlantLocation = "indoor" | "balcony";

export type WateringAction = "watered" | "manual_watered" | "still_moist";

export type SeasonKey = "winter" | "spring" | "summer" | "autumn";

export type SpeciesProfile = "succulent" | "thirsty" | "mediterranean" | "tropical";

export type NoDrainageSensitivity = "low" | "medium" | "high";

export type CompanionCompatibility = "compatible" | "caution" | "incompatible";

export interface CompanionPlantInfo {
  name: string;
  scientificName?: string;
  speciesProfile?: SpeciesProfile;
}

export interface SeasonalDepthRange {
  minCm: number;
  maxCm: number;
}

export type DiagnosisSeverity = "healthy" | "mild" | "moderate" | "urgent";

export interface PlantDiagnosis {
  title: string;
  severity: DiagnosisSeverity;
  summary: string;
  likelyCauses: string[];
  rescueSteps: string[];
  whatToAvoid: string[];
  followUpTip?: string;
  plantVisible: boolean;
  userSymptom?: string;
  diagnosedAt: string;
  model?: string;
}

export interface PlantDiagnosisResult {
  source: "gemini" | "fallback";
  model?: string;
  diagnosis: PlantDiagnosis;
  notice?: string | null;
}

export interface PlantCareProfile {
  speciesProfile: SpeciesProfile;
  recognizedSpecies?: string;
  scientificName?: string;
  baseFrequencyDays: number;
  checkDepthMinCm: number;
  checkDepthMaxCm: number;
  checkDepthLabel?: string;
  seasonalDepthCm?: {
    winter: SeasonalDepthRange;
    spring: SeasonalDepthRange;
    summer: SeasonalDepthRange;
    autumn: SeasonalDepthRange;
  };
  waterFactor: number;
  noDrainageSensitivity: NoDrainageSensitivity;
  careTip?: string;
  evaluatedForPotSize?: PotSize;
  evaluatedForMaterial?: PotMaterial;
  evaluatedForLocation?: PlantLocation;
  evaluatedForDrainage?: boolean;
  evaluationModel?: string;
  evaluatedAt?: string;
  lastDiagnosis?: PlantDiagnosis | null;
  companionPlant?: CompanionPlantInfo | null;
  companionCompatibility?: CompanionCompatibility;
  companionAdvice?: string;
}

export interface SpeciesCandidate {
  name: string;
  scientificName?: string;
  subtitle: string;
  previewImageUrl?: string | null;
  careProfile: PlantCareProfile;
}

export interface CareEvaluationResult {
  source: "gemini" | "fallback";
  model?: string;
  careProfile: PlantCareProfile;
  notice?: string | null;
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
  twoPlantsDetected?: boolean;
  twoPlantsReason?: string;
  secondarySpeciesCandidates?: SpeciesCandidate[];
}

export interface PlantRow {
  id: string;
  profile_id?: string | null;
  name: string;
  notes: string | null;
  photo_path: string | null;
  pot_size: PotSize;
  has_drainage: boolean;
  pot_material: PotMaterial;
  location: PlantLocation;
  room?: string | null;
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
  fertilizingTip?: string | null;
  fertilizingSchedule?: string;
  rotationTip?: string | null;
  rotationSchedule?: string;
  isCompanionPot?: boolean;
  companionPlantName?: string | null;
  companionCompatibility?: CompanionCompatibility | null;
  companionAdvice?: string | null;
}

export interface PlantWithMeta extends PlantRow {
  photo_url: string | null;
  plan: WateringPlan;
  recent_waterings: WateringLogRow[];
  days_until_check: number;
  is_due_today: boolean;
  is_overdue: boolean;
}

export interface PlantUndoSnapshot {
  plantId: string;
  logId: string | null;
  previousLastWateredAt: string | null;
  previousNextCheckDate: string;
  previousIntervalAdjustmentDays: number;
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
