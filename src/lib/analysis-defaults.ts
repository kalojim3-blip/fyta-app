import { PlantAnalysisResult, SpeciesCandidate } from "./types";

export const DEFAULT_SPECIES_CANDIDATES: SpeciesCandidate[] = [
  {
    name: "Μονστέρα",
    scientificName: "Monstera deliciosa",
    subtitle: "Φυτό εσωτερικού χώρου με μεγάλα φύλλα",
    careProfile: {
      speciesProfile: "tropical",
      recognizedSpecies: "Μονστέρα",
      scientificName: "Monstera deliciosa",
      baseFrequencyDays: 7,
      checkDepthMinCm: 3,
      checkDepthMaxCm: 4,
      checkDepthLabel: "Όταν στεγνώσουν τα πρώτα 3–4 εκ. χώματος",
      waterFactor: 1.0,
      noDrainageSensitivity: "medium",
      careTip: "Αγαπά φωτεινό σημείο χωρίς άμεσο μεσημεριανό ήλιο.",
    },
  },
  {
    name: "Πόθος",
    scientificName: "Epipremnum aureum",
    subtitle: "Ανθεκτικό αναρριχώμενο φυτό φυλλώματος",
    careProfile: {
      speciesProfile: "tropical",
      recognizedSpecies: "Πόθος",
      scientificName: "Epipremnum aureum",
      baseFrequencyDays: 7,
      checkDepthMinCm: 3,
      checkDepthMaxCm: 4,
      checkDepthLabel: "Όταν στεγνώσουν τα πρώτα 3–4 εκ. χώματος",
      waterFactor: 0.95,
      noDrainageSensitivity: "medium",
      careTip: "Αντέχει καλά και σε μέτριο φως, αρκεί να μην λιμνάζει νερό.",
    },
  },
  {
    name: "Κάκτος",
    scientificName: "Cactaceae",
    subtitle: "Κάκτος ή παχύφυτο με ελάχιστες ανάγκες νερού",
    careProfile: {
      speciesProfile: "succulent",
      recognizedSpecies: "Κάκτος",
      scientificName: "Cactaceae",
      baseFrequencyDays: 14,
      checkDepthMinCm: 5,
      checkDepthMaxCm: 7,
      checkDepthLabel: "Να έχει στεγνώσει εντελώς το χώμα (5–7 εκ. βάθος)",
      waterFactor: 0.7,
      noDrainageSensitivity: "high",
      careTip: "Χρειάζεται πολύ καλό στράγγισμα και άφθονο φως.",
    },
  },
  {
    name: "Βασιλικός",
    scientificName: "Ocimum basilicum",
    subtitle: "Αρωματικό φυτό με συχνό πότισμα",
    careProfile: {
      speciesProfile: "thirsty",
      recognizedSpecies: "Βασιλικός",
      scientificName: "Ocimum basilicum",
      baseFrequencyDays: 3,
      checkDepthMinCm: 1,
      checkDepthMaxCm: 2,
      checkDepthLabel: "Μόλις στεγνώσει η επιφάνεια (1–2 εκ. βάθος)",
      waterFactor: 1.15,
      noDrainageSensitivity: "medium",
      careTip: "Προτιμά ηλιόλουστο σημείο και σταθερή, ελαφριά υγρασία.",
    },
  },
];

export function buildFallbackAnalysis(notice: string | null = null): PlantAnalysisResult {
  return {
    source: "fallback",
    plantDetected: false,
    notice,
    speciesCandidates: DEFAULT_SPECIES_CANDIDATES,
    potSizeRanking: ["md", "sm", "lg", "xs"],
    potMaterialRanking: ["plastic", "terracotta", "ceramic"],
    hasDrainage: true,
    location: "indoor",
    twoPlantsDetected: false,
    secondarySpeciesCandidates: [],
  };
}
