import {
  DEFAULT_WEATHER_CITY,
  getWeatherCityOption,
  resolveWeatherCity,
  WeatherAlert,
  WeatherCity,
} from "./types";

export const HEATWAVE_THRESHOLD_C = 36;
export const FROST_THRESHOLD_C = 4;
export const WEATHER_CACHE_TTL_MS = 3 * 60 * 60 * 1000;

export interface WeatherForecastData {
  city: WeatherCity;
  todayMaxC: number;
  todayMinC: number;
  tomorrowMaxC: number;
  tomorrowMinC: number;
  fetchedAt: number;
}

export interface WeatherAlertResult {
  city: WeatherCity;
  cityLabel: string;
  alert: WeatherAlert | null;
  todayMaxC: number | null;
  todayMinC: number | null;
  checkedAt: string;
}

interface CacheEntry {
  data: WeatherForecastData;
  expiresAt: number;
}

const weatherCache = new Map<WeatherCity, CacheEntry>();

/**
 * Καθαρίζει την προσωρινή μνήμη καιρού (χρήσιμο στα unit tests).
 */
export function clearWeatherCacheForTests(): void {
  weatherCache.clear();
}

/**
 * Επικυρώνει και μετατρέπει την ημερήσια απόκριση του Open-Meteo API σε εσωτερική δομή.
 */
export function parseOpenMeteoDailyResponse(
  city: WeatherCity,
  raw: unknown,
  fetchedAt: number = Date.now()
): WeatherForecastData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }

  const obj = raw as Record<string, unknown>;
  const daily =
    obj.daily && typeof obj.daily === "object" && !Array.isArray(obj.daily)
      ? (obj.daily as Record<string, unknown>)
      : null;
  if (!daily) {
    return null;
  }

  const maxArr = Array.isArray(daily.temperature_2m_max)
    ? daily.temperature_2m_max
    : null;
  const minArr = Array.isArray(daily.temperature_2m_min)
    ? daily.temperature_2m_min
    : null;

  if (!maxArr || !minArr || maxArr.length === 0 || minArr.length === 0) {
    return null;
  }

  const todayMax = maxArr[0];
  const todayMin = minArr[0];
  if (
    typeof todayMax !== "number" ||
    !Number.isFinite(todayMax) ||
    typeof todayMin !== "number" ||
    !Number.isFinite(todayMin)
  ) {
    return null;
  }

  const rawTomorrowMax = maxArr.length > 1 ? maxArr[1] : todayMax;
  const rawTomorrowMin = minArr.length > 1 ? minArr[1] : todayMin;
  const tomorrowMaxC =
    typeof rawTomorrowMax === "number" && Number.isFinite(rawTomorrowMax)
      ? rawTomorrowMax
      : todayMax;
  const tomorrowMinC =
    typeof rawTomorrowMin === "number" && Number.isFinite(rawTomorrowMin)
      ? rawTomorrowMin
      : todayMin;

  return {
    city: resolveWeatherCity(city),
    todayMaxC: todayMax,
    todayMinC: todayMin,
    tomorrowMaxC,
    tomorrowMinC,
    fetchedAt,
  };
}

function buildHeatwaveAlert(
  city: WeatherCity,
  timeframe: "today" | "tomorrow",
  tempC: number,
  todayMaxC: number,
  todayMinC: number
): WeatherAlert {
  const cityOpt = getWeatherCityOption(city);
  const rounded = Math.round(tempC);
  const whenLabel = timeframe === "today" ? "σήμερα" : "αύριο";

  return {
    kind: "heatwave",
    timeframe,
    city: cityOpt.value,
    cityLabel: cityOpt.label,
    temperatureC: rounded,
    todayMaxC: Math.round(todayMaxC),
    todayMinC: Math.round(todayMinC),
    title: `Καύσωνας ${whenLabel} (${rounded}°C · ${cityOpt.label})`,
    shortBanner: `Προσοχή: Καύσωνας ${rounded}°C (${cityOpt.label})`,
    tips: [
      "Μετακινήστε ή σκιάστε τα ευαίσθητα φυτά μπαλκονιού τις μεσημεριανές ώρες.",
      "Ποτίστε νωρίς το πρωί ή το βράδυ και ελέγχετε το χώμα λίγο πιο συχνά.",
      "Μην βάζετε λίπασμα όσο διαρκεί ο καύσωνας.",
    ],
  };
}

function buildFrostAlert(
  city: WeatherCity,
  timeframe: "today" | "tomorrow",
  tempC: number,
  todayMaxC: number,
  todayMinC: number
): WeatherAlert {
  const cityOpt = getWeatherCityOption(city);
  const rounded = Math.round(tempC);
  const whenLabel = timeframe === "today" ? "σήμερα" : "αύριο";

  return {
    kind: "frost",
    timeframe,
    city: cityOpt.value,
    cityLabel: cityOpt.label,
    temperatureC: rounded,
    todayMaxC: Math.round(todayMaxC),
    todayMinC: Math.round(todayMinC),
    title: `Παγωνιά ${whenLabel} (${rounded}°C · ${cityOpt.label})`,
    shortBanner: `Προσοχή: Παγωνιά ${rounded}°C (${cityOpt.label})`,
    tips: [
      "Βάλτε μέσα για τη νύχτα ή σε απάνεμο σημείο τα ευαίσθητα φυτά μπαλκονιού (ή σκεπάστε τα).",
      "Μειώστε το πότισμα — το πολύ βρεγμένο χώμα στο κρύο παγώνει τις ρίζες.",
    ],
  };
}

/**
 * Αξιολογεί αν υπάρχει προειδοποίηση Καύσωνα (>= 36°C) ή Παγωνιάς (<= 4°C).
 * Επιστρέφει null σε κανονικές θερμοκρασίες.
 */
export function evaluateWeatherAlert(
  forecast: WeatherForecastData
): WeatherAlert | null {
  if (forecast.todayMaxC >= HEATWAVE_THRESHOLD_C) {
    return buildHeatwaveAlert(
      forecast.city,
      "today",
      forecast.todayMaxC,
      forecast.todayMaxC,
      forecast.todayMinC
    );
  }
  if (forecast.todayMinC <= FROST_THRESHOLD_C) {
    return buildFrostAlert(
      forecast.city,
      "today",
      forecast.todayMinC,
      forecast.todayMaxC,
      forecast.todayMinC
    );
  }
  if (forecast.tomorrowMaxC >= HEATWAVE_THRESHOLD_C) {
    return buildHeatwaveAlert(
      forecast.city,
      "tomorrow",
      forecast.tomorrowMaxC,
      forecast.todayMaxC,
      forecast.todayMinC
    );
  }
  if (forecast.tomorrowMinC <= FROST_THRESHOLD_C) {
    return buildFrostAlert(
      forecast.city,
      "tomorrow",
      forecast.tomorrowMinC,
      forecast.todayMaxC,
      forecast.todayMinC
    );
  }
  return null;
}

/**
 * Φέρνει δωρεάν πρόγνωση 2 ημερών από το Open-Meteo (χωρίς API key) με cache 3 ωρών.
 * Επιστρέφει null αν αποτύχει το δίκτυο, χωρίς να διακόπτει την εφαρμογή.
 */
export async function fetchWeatherForecastForCity(
  rawCity: WeatherCity = DEFAULT_WEATHER_CITY,
  options?: {
    fetchImpl?: typeof fetch;
    nowMs?: number;
    bypassCache?: boolean;
  }
): Promise<WeatherForecastData | null> {
  const city = resolveWeatherCity(rawCity);
  const nowMs = options?.nowMs ?? Date.now();

  if (!options?.bypassCache) {
    const cached = weatherCache.get(city);
    if (cached && cached.expiresAt > nowMs) {
      return cached.data;
    }
  }

  const cityOpt = getWeatherCityOption(city);
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${cityOpt.lat}&longitude=${cityOpt.lon}` +
    `&daily=temperature_2m_max,temperature_2m_min` +
    `&timezone=Europe%2FAthens&forecast_days=2`;

  const fetchFn = options?.fetchImpl ?? fetch;

  try {
    const signal =
      typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
        ? AbortSignal.timeout(4500)
        : undefined;

    const res = await fetchFn(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      ...(signal ? { signal } : {}),
    });

    if (!res.ok) {
      return null;
    }

    const json = (await res.json()) as unknown;
    const parsed = parseOpenMeteoDailyResponse(city, json, nowMs);
    if (!parsed) {
      return null;
    }

    weatherCache.set(city, {
      data: parsed,
      expiresAt: nowMs + WEATHER_CACHE_TTL_MS,
    });
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Επιστρέφει έτοιμη ειδοποίηση καιρού (αν υπάρχει καύσωνας ή παγωνιά) για την επιλεγμένη πόλη.
 */
export async function getWeatherAlertForCity(
  rawCity: WeatherCity = DEFAULT_WEATHER_CITY,
  options?: {
    fetchImpl?: typeof fetch;
    nowMs?: number;
    bypassCache?: boolean;
  }
): Promise<WeatherAlertResult> {
  const city = resolveWeatherCity(rawCity);
  const cityOpt = getWeatherCityOption(city);
  const nowMs = options?.nowMs ?? Date.now();
  const forecast = await fetchWeatherForecastForCity(city, options);

  if (!forecast) {
    return {
      city: cityOpt.value,
      cityLabel: cityOpt.label,
      alert: null,
      todayMaxC: null,
      todayMinC: null,
      checkedAt: new Date(nowMs).toISOString(),
    };
  }

  return {
    city: cityOpt.value,
    cityLabel: cityOpt.label,
    alert: evaluateWeatherAlert(forecast),
    todayMaxC: Math.round(forecast.todayMaxC),
    todayMinC: Math.round(forecast.todayMinC),
    checkedAt: new Date(forecast.fetchedAt).toISOString(),
  };
}
