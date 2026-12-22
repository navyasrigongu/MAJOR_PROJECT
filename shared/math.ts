import type {
  EvaluationDatasetItem,
  EvaluationMetricsResult,
  HyderabadLocation,
  JobPosting,
  LanguageCode,
  LanguageName,
  MatchingEngine,
  Occupation,
  RankingWeights,
  ScoreBreakdown,
  WorkerProfile,
} from './types.ts';

export const DEFAULT_RANKING_WEIGHTS: RankingWeights = {
  alpha: 0.4,
  beta: 0.2,
  gamma: 0.0,
  delta: 0.4,
};

export const OCCUPATIONS: Occupation[] = [
  'Electrician',
  'Plumber',
  'Driver',
  'Delivery Rider',
  'Carpenter',
  'Welder',
  'Construction Worker',
  'Painter',
  'Cook',
  'Cleaner',
  'Security Guard',
  'Domestic Worker',
];

export const HYDERABAD_LOCATIONS: Record<HyderabadLocation, { lat: number; lon: number }> = {
  Madhapur: { lat: 17.4483, lon: 78.3915 },
  Gachibowli: { lat: 17.4401, lon: 78.3489 },
  Kondapur: { lat: 17.4698, lon: 78.3639 },
  Kukatpally: { lat: 17.4948, lon: 78.3996 },
  Miyapur: { lat: 17.4969, lon: 78.3596 },
  Ameerpet: { lat: 17.4375, lon: 78.4483 },
  Secunderabad: { lat: 17.4399, lon: 78.4983 },
  Uppal: { lat: 17.4058, lon: 78.5591 },
  'LB Nagar': { lat: 17.3457, lon: 78.5522 },
  'Hitech City': { lat: 17.4435, lon: 78.3772 },
};

export const LOCATION_ALIASES: Record<string, HyderabadLocation> = {
  madhapur: 'Madhapur',
  'माधापुर': 'Madhapur',
  'మాధాపూర్': 'Madhapur',
  'మాదాపూర్': 'Madhapur',
  gachibowli: 'Gachibowli',
  'गचीबोवली': 'Gachibowli',
  'గచ్చిబౌలి': 'Gachibowli',
  kondapur: 'Kondapur',
  'कोंडापुर': 'Kondapur',
  'కొండాపూర్': 'Kondapur',
  kukatpally: 'Kukatpally',
  'कुकटपल्ली': 'Kukatpally',
  'కూకట్‌పల్లి': 'Kukatpally',
  'కూకట్పల్లి': 'Kukatpally',
  miyapur: 'Miyapur',
  'मियापुर': 'Miyapur',
  'మియాపూర్': 'Miyapur',
  ameerpet: 'Ameerpet',
  'अमीरपेट': 'Ameerpet',
  'అమీర్‌పేట్': 'Ameerpet',
  'అమీర్పేట్': 'Ameerpet',
  secunderabad: 'Secunderabad',
  'सिकंदराबाद': 'Secunderabad',
  'సికింద్రాబాద్': 'Secunderabad',
  uppal: 'Uppal',
  'उप्पल': 'Uppal',
  'ఉప్పల్': 'Uppal',
  'lb nagar': 'LB Nagar',
  lbnagar: 'LB Nagar',
  'एलबी नगर': 'LB Nagar',
  'ఎల్బీ నగర్': 'LB Nagar',
  'hitech city': 'Hitech City',
  'hi-tech city': 'Hitech City',
  hitec: 'Hitech City',
  'हाईटेक सिटी': 'Hitech City',
  'హైటెక్ సిటీ': 'Hitech City',
};

export const MULTILINGUAL_OCCUPATION_VOCAB: Record<Occupation, string[]> = {
  Electrician: [
    'electrician', 'electrical', 'wiring', 'wireman', 'switchboard', 'circuit', 'inverter', 'mcb',
    'बिजली', 'इलेक्ट्रीशियन', 'वायरिंग', 'विद्युत', 'బిజిలీ', 'ఎలక్ట్రీషియన్', 'వైరింగ్', 'విద్యుత్', 'కరెంట్',
  ],
  Plumber: [
    'plumber', 'plumbing', 'pipe', 'pipeline', 'leak', 'faucet', 'tap', 'drainage', 'sanitary',
    'प्लंबर', 'प्लंबिंग', 'पाइप', 'नल', 'ప్లంబర్', 'ప్లంబింగ్', 'పైప్', 'పైపు', 'కుళాయి', 'నీళ్ల',
  ],
  Driver: [
    'driver', 'driving', 'cab', 'chauffeur', 'car', 'auto', 'truck', 'license', 'vehicle',
    'ड्राइवर', 'चालक', 'गाड़ी', 'कार', 'డ్రైవర్', 'డ్రైవింగ్', 'కారు', 'వాహనం', 'ఆటో',
  ],
  'Delivery Rider': [
    'delivery', 'rider', 'courier', 'parcel', 'bike', 'two-wheeler', 'scooter', 'food delivery', 'driving',
    'डिलीवरी', 'राइडर', 'बाइक', 'पार्सल', 'డెలివరీ', 'రైడర్', 'బైక్', 'పార్సెల్',
  ],
  Carpenter: [
    'carpenter', 'carpentry', 'wood', 'woodwork', 'furniture', 'cabinet', 'door', 'plywood',
    'बढ़ई', 'कारपेंटर', 'लकड़ी', 'फर्नीचर', 'కార్పెంటర్', 'వడ్రంగి', 'చెక్క', 'ఫర్నిచర్',
  ],
  Welder: [
    'welder', 'welding', 'fabricator', 'fabrication', 'arc', 'mig', 'tig', 'iron', 'steel', 'metal',
    'वेल्डर', 'वेल्डिंग', 'लोहा', 'स्टील', 'వెల్డర్', 'వెల్డింగ్', 'ఇనుము', 'ఫ్యాబ్రికేషన్',
  ],
  'Construction Worker': [
    'construction', 'mason', 'brick', 'cement', 'concrete', 'labour', 'helper', 'site', 'tile',
    'निर्माण', 'राजमिस्त्री', 'मजदूर', 'सीमेंट', 'ईंट', 'నిర్మాణ', 'మేస్త్రీ', 'తాపీ', 'సిమెంట్', 'కూలీ',
  ],
  Painter: [
    'painter', 'painting', 'wall', 'putty', 'primer', 'polish', 'texture', 'interior', 'exterior',
    'पेंटर', 'पेंटिंग', 'रंगाई', 'पुट्टी', 'పెయింటర్', 'పెయింటింగ్', 'రంగు', 'పుట్టీ',
  ],
  Cook: [
    'cook', 'chef', 'cooking', 'kitchen', 'catering', 'food', 'biryani', 'tiffin', 'south indian', 'north indian',
    'रसोइया', 'कुक', 'खाना', 'बावर्ची', 'వంట', 'కుక్', 'చెఫ్', 'టిఫిన్', 'కిచెన్',
  ],
  Cleaner: [
    'cleaner', 'cleaning', 'housekeeping', 'janitor', 'sanitation', 'sweeping', 'mopping', 'office cleaning',
    'सफाई', 'क्लीनर', 'झाड़ू', 'हाउसकीपिंग', 'క్లీనర్', 'శుభ్రం', 'క్లీనింగ్', 'హౌస్‌కీపింగ్',
  ],
  'Security Guard': [
    'security', 'guard', 'watchman', 'gatekeeper', 'night shift', 'patrol', 'cctv',
    'सिक्योरिटी', 'गार्ड', 'चौकीदार', 'सुरक्षा', 'సెక్యూరిటీ', 'గార్డ్', 'వాచ్‌మన్', 'కాపలా',
  ],
  'Domestic Worker': [
    'domestic', 'maid', 'housemaid', 'caregiver', 'caretaker', 'nanny', 'elder care', 'household', 'dishes', 'laundry',
    'घरेलू', 'मेड', 'घर का काम', 'देखभाल', 'ఇంటి పని', 'డొమెస్టిక్', 'పనిమనిషి', 'సంరక్షణ',
  ],
};

export const OCCUPATION_DEFAULT_SKILLS: Record<Occupation, string[]> = {
  Electrician: ['Wiring', 'Circuit Troubleshooting', 'Switchboard Installation'],
  Plumber: ['Pipe Fitting', 'Leak Repair', 'Sanitary Installation'],
  Driver: ['Driving', 'Navigation', 'Vehicle Maintenance'],
  'Delivery Rider': ['Two-Wheeler Driving', 'Route Navigation', 'Order Handling'],
  Carpenter: ['Furniture Assembly', 'Woodworking', 'Door Fitting'],
  Welder: ['Arc Welding', 'Metal Fabrication', 'Blueprint Reading'],
  'Construction Worker': ['Masonry', 'Concrete Mixing', 'Site Safety'],
  Painter: ['Wall Painting', 'Putty & Primer', 'Surface Preparation'],
  Cook: ['Cooking', 'Kitchen Hygiene', 'Menu Preparation'],
  Cleaner: ['Deep Cleaning', 'Housekeeping', 'Sanitation'],
  'Security Guard': ['Access Control', 'Night Patrol', 'Visitor Logging'],
  'Domestic Worker': ['Household Chores', 'Cleaning', 'Care Support'],
};

const SPOKEN_NUMBERS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20,
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
  'ఒక': 1, 'ఒకటి': 1, 'రెండు': 2, 'మూడు': 3, 'నాలుగు': 4, 'ఐదు': 5, 'ఆరు': 6, 'ఏడు': 7, 'ఎనిమిది': 8, 'తొమ్మిది': 9, 'పది': 10,
  'పదిహేను': 15, 'ఇరవై': 20,
};

export function parseSpokenNumber(input: string): number | null {
  const lowered = input.toLowerCase().trim();
  const digitMatch = lowered.match(/\d+(\.\d+)?/);
  if (digitMatch) return Number(digitMatch[0]);
  for (const [word, val] of Object.entries(SPOKEN_NUMBERS)) {
    if (lowered.includes(word)) return val;
  }
  return null;
}

export function normalizeOccupation(raw: string | null | undefined): Occupation | null {
  if (!raw) return null;
  const text = raw.toLowerCase().trim();
  for (const occ of OCCUPATIONS) {
    if (occ.toLowerCase() === text) return occ;
  }
  for (const [occ, terms] of Object.entries(MULTILINGUAL_OCCUPATION_VOCAB) as [Occupation, string[]][]) {
    if (terms.some((term) => text.includes(term.toLowerCase()))) return occ;
  }
  return null;
}

export function normalizeLocation(raw: string | null | undefined): HyderabadLocation | null {
  if (!raw) return null;
  const text = raw.toLowerCase().trim();
  for (const [alias, canonical] of Object.entries(LOCATION_ALIASES)) {
    if (text.includes(alias.toLowerCase())) return canonical;
  }
  return null;
}

export function languageCodeToName(code: LanguageCode): LanguageName {
  if (code === 'hi') return 'Hindi';
  if (code === 'te') return 'Telugu';
  return 'English';
}

export function extractProfileFromTranscriptVocabulary(
  transcript: string,
  preferredLang: LanguageCode = 'en',
): Omit<WorkerProfile, 'id' | 'userId' | 'createdAt' | 'updatedAt'> {
  const text = transcript.trim();
  const lower = text.toLowerCase();

  // Detect occupation from multilingual vocabulary
  const occupation = normalizeOccupation(lower);

  // Detect location
  const location = normalizeLocation(lower);

  // Detect experience years (never invent; return null if absent)
  let experience_years: number | null = null;
  const expPatterns = [
    /(\d+(?:\.\d+)?)\s*(?:years?|yrs?|साल|वर्ष|సంవత్సరాల|సంవత్సరాలు|ఏళ్ల)/i,
    /(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|एक|दो|तीन|चार|पांच|पाँच|छह|सात|आठ|नौ|दस|ఒక|రెండు|మూడు|నాలుగు|ఐదు|ఆరు|ఏడు|ఎనిమిది|తొమ్మిది|పది)\s*(?:years?|yrs?|साल|वर्ष|సంవత్సరాల|సంవత్సరాలు|ఏళ్ల)/i,
  ];
  for (const pat of expPatterns) {
    const m = text.match(pat);
    if (m && m[1]) {
      experience_years = parseSpokenNumber(m[1]);
      break;
    }
  }

  // Detect monthly salary expectation (never invent)
  let wage_expectation: number | null = null;
  const cleanedWage = text.replace(/,/g, '');
  const wagePatterns = [
    /(?:salary|wage|expect|pay|rupees|rs\.?|₹|वेतन|सैलरी|रुपये|జీతం|రూపాయలు)\s*(?:of|is|around|about)?\s*(\d{4,6})/i,
    /(\d{4,6})\s*(?:rupees|rs\.?|₹|per\s*month|monthly|\/month|रुपये|महीने|రూపాయలు|నెలకు)/i,
    /(\d{1,2})\s*(?:k|thousand|हज़ार|వేలు)/i,
  ];
  for (let i = 0; i < wagePatterns.length; i++) {
    const m = cleanedWage.match(wagePatterns[i]);
    if (m && m[1]) {
      const val = Number(m[1]);
      if (i === 2) {
        wage_expectation = val * 1000;
      } else if (val >= 3000 && val <= 200000) {
        wage_expectation = val;
      }
      if (wage_expectation !== null) break;
    }
  }

  // Detect name only if explicitly stated ("my name is X" / "I am X" when X isn't an occupation)
  let name: string | null = null;
  const nameMatch = text.match(/(?:my name is|name is|मेरा नाम|నా పేరు)\s+([A-Za-z\u0900-\u097F\u0C00-\u0C7F]+(?:\s+[A-Za-z\u0900-\u097F\u0C00-\u0C7F]+)?)/i);
  if (nameMatch && nameMatch[1]) {
    const candidate = nameMatch[1].replace(/\s+(है|అని|and|from)$/i, '').trim();
    if (candidate.length >= 2 && candidate.length <= 40 && !normalizeOccupation(candidate)) {
      name = candidate;
    }
  }

  // Skills: collect matched English canonical skills
  const skills = new Set<string>();
  if (occupation) {
    skills.add(OCCUPATION_DEFAULT_SKILLS[occupation][0]);
  }
  for (const [occ, terms] of Object.entries(MULTILINGUAL_OCCUPATION_VOCAB) as [Occupation, string[]][]) {
    if (terms.some((t) => lower.includes(t.toLowerCase()))) {
      skills.add(OCCUPATION_DEFAULT_SKILLS[occ][0]);
      if (occ === occupation) {
        OCCUPATION_DEFAULT_SKILLS[occ].forEach((s) => skills.add(s));
      }
    }
  }

  // Detect language from script
  let language: LanguageName = languageCodeToName(preferredLang);
  if (/[\u0C00-\u0C7F]/.test(text)) language = 'Telugu';
  else if (/[\u0900-\u097F]/.test(text)) language = 'Hindi';
  else if (/[a-zA-Z]/.test(text)) language = 'English';

  return {
    name,
    occupation,
    skills: Array.from(skills).slice(0, 6),
    experience_years,
    location,
    wage_expectation,
    language,
    transcript: text,
    extractionProvider: 'demo-vocabulary',
  };
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371; // Earth radius in km
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export function getDistanceBetweenLocationsKm(
  locA: string | null | undefined,
  locB: string | null | undefined,
): number | null {
  const canonA = normalizeLocation(locA);
  const canonB = normalizeLocation(locB);
  if (!canonA || !canonB) return null;
  if (canonA === canonB) return 0;
  const a = HYDERABAD_LOCATIONS[canonA];
  const b = HYDERABAD_LOCATIONS[canonB];
  return haversineDistanceKm(a.lat, a.lon, b.lat, b.lon);
}

export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  const len = Math.min(vecA.length, vecB.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function normalizeCosineScore(rawCosine: number, mode: 'nonnegative' | 'affine' = 'nonnegative'): number {
  if (!Number.isFinite(rawCosine)) return 0;
  if (mode === 'affine') {
    return Math.max(0, Math.min(1, (rawCosine + 1) / 2));
  }
  return Math.max(0, Math.min(1, rawCosine));
}

export function expandWithCrossLingualConcepts(text: string): string {
  const lower = text.toLowerCase();
  const extra: string[] = [];
  for (const [occ, terms] of Object.entries(MULTILINGUAL_OCCUPATION_VOCAB) as [Occupation, string[]][]) {
    if (terms.some((term) => lower.includes(term.toLowerCase()))) {
      extra.push(occ.toLowerCase());
      OCCUPATION_DEFAULT_SKILLS[occ].forEach((s) => extra.push(s.toLowerCase()));
    }
  }
  // Cross-occupation affinity for realistic informal sector mobility
  if (extra.includes('driver') && !extra.includes('delivery rider')) {
    extra.push('driving', 'navigation', 'route', 'two-wheeler', 'delivery');
  }
  if (extra.includes('delivery rider') && !extra.includes('driver')) {
    extra.push('driving', 'navigation', 'vehicle');
  }
  if (extra.includes('cleaner') && extra.includes('domestic worker')) {
    extra.push('housekeeping', 'household');
  }
  return `${lower} ${extra.join(' ')}`.trim();
}

export function extractCharNgrams(text: string, minN = 3, maxN = 5): Map<string, number> {
  const counts = new Map<string, number>();
  const normalized = ` ${text.toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu, ' ').replace(/\s+/g, ' ').trim()} `;
  for (let n = minN; n <= maxN; n++) {
    for (let i = 0; i <= normalized.length - n; i++) {
      const gram = normalized.slice(i, i + n);
      if (gram.trim().length < 2) continue;
      counts.set(gram, (counts.get(gram) || 0) + 1);
    }
  }
  return counts;
}

export function charNgramCosineSimilarity(textA: string, textB: string): number {
  const expandedA = expandWithCrossLingualConcepts(textA);
  const expandedB = expandWithCrossLingualConcepts(textB);
  const mapA = extractCharNgrams(expandedA, 3, 5);
  const mapB = extractCharNgrams(expandedB, 3, 5);
  if (mapA.size === 0 || mapB.size === 0) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, v] of mapA) {
    const tfA = 1 + Math.log(v);
    normA += tfA * tfA;
    const vb = mapB.get(k);
    if (vb) {
      const tfB = 1 + Math.log(vb);
      dot += tfA * tfB;
    }
  }
  for (const [, v] of mapB) {
    const tfB = 1 + Math.log(v);
    normB += tfB * tfB;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function computeExperienceScore(
  workerExperience: number | null | undefined,
  requiredExperience: number,
): number | null {
  if (requiredExperience <= 0) return 1;
  if (workerExperience === null || workerExperience === undefined || !Number.isFinite(workerExperience)) {
    return null;
  }
  return Math.max(0, Math.min(1, workerExperience / requiredExperience));
}

export function computeLocationScore(distanceKm: number | null): number | null {
  if (distanceKm === null || !Number.isFinite(distanceKm) || distanceKm < 0) return null;
  return Math.exp(-distanceKm / 10);
}

export function computeWageScore(
  offeredWage: number,
  expectedWage: number | null | undefined,
): number | null {
  if (expectedWage === null || expectedWage === undefined || !Number.isFinite(expectedWage) || expectedWage <= 0) {
    return null;
  }
  if (!Number.isFinite(offeredWage) || offeredWage <= 0) return 0;
  return Math.max(0, Math.min(1, offeredWage / expectedWage));
}

export function computeHybridScore(params: {
  semanticRaw: number;
  workerExperience: number | null | undefined;
  requiredExperience: number;
  distanceKm: number | null;
  offeredWage: number;
  expectedWage: number | null | undefined;
  workerSkills: string[];
  jobSkills: string[];
  weights?: RankingWeights;
  engine?: MatchingEngine;
  semanticNormalizeMode?: 'nonnegative' | 'affine';
}): ScoreBreakdown {
  const weights = params.weights ?? DEFAULT_RANKING_WEIGHTS;
  const semanticNormalized = normalizeCosineScore(
    params.semanticRaw,
    params.semanticNormalizeMode ?? 'nonnegative',
  );
  const experience = computeExperienceScore(params.workerExperience, params.requiredExperience);
  const location = computeLocationScore(params.distanceKm);
  const wage = computeWageScore(params.offeredWage, params.expectedWage);

  // Exclude missing optional components and renormalize active weights
  const available: { key: keyof RankingWeights; w: number; val: number }[] = [
    { key: 'alpha', w: Math.max(0, weights.alpha), val: semanticNormalized },
  ];
  if (experience !== null) {
    available.push({ key: 'beta', w: Math.max(0, weights.beta), val: experience });
  }
  if (location !== null) {
    available.push({ key: 'gamma', w: Math.max(0, weights.gamma), val: location });
  }
  if (wage !== null) {
    available.push({ key: 'delta', w: Math.max(0, weights.delta), val: wage });
  }

  const rawWeightSum = available.reduce((acc, item) => acc + item.w, 0);
  const effectiveWeights: RankingWeights = { alpha: 0, beta: 0, gamma: 0, delta: 0 };
  let finalScore = 0;

  if (rawWeightSum > 0) {
    for (const item of available) {
      const normalizedW = item.w / rawWeightSum;
      effectiveWeights[item.key] = Number(normalizedW.toFixed(4));
      finalScore += normalizedW * item.val;
    }
  } else {
    effectiveWeights.alpha = 1;
    finalScore = semanticNormalized;
  }

  const configuredSum = weights.alpha + weights.beta + weights.gamma + weights.delta;
  const weightsRenormalized = Math.abs(rawWeightSum - configuredSum) > 0.001 || Math.abs(configuredSum - 1) > 0.001;

  const workerSkillLower = params.workerSkills.map((s) => s.toLowerCase());
  const matchingSkills = params.jobSkills.filter((js) => {
    const jl = js.toLowerCase();
    return workerSkillLower.some((ws) => ws === jl || ws.includes(jl) || jl.includes(ws));
  });

  const clampedFinal = Math.max(0, Math.min(1, finalScore));

  return {
    semanticRaw: Number(params.semanticRaw.toFixed(4)),
    semanticNormalized: Number(semanticNormalized.toFixed(4)),
    experience: experience !== null ? Number(experience.toFixed(4)) : null,
    location: location !== null ? Number(location.toFixed(4)) : null,
    wage: wage !== null ? Number(wage.toFixed(4)) : null,
    distanceKm: params.distanceKm,
    weightsUsed: effectiveWeights,
    weightsRenormalized,
    finalScore: Number(clampedFinal.toFixed(4)),
    matchPercentage: Math.round(clampedFinal * 100),
    matchingSkills,
    engine: params.engine ?? 'char-ngram-tfidf',
  };
}

export function workerProfileToText(profile: Partial<WorkerProfile>): string {
  return [
    profile.occupation ?? '',
    (profile.skills ?? []).join(' '),
    profile.transcript ?? '',
    profile.bio ?? '',
    profile.location ?? '',
  ]
    .filter(Boolean)
    .join(' ');
}

export function jobPostingToText(job: Pick<JobPosting, 'title' | 'occupation' | 'requiredSkills' | 'description' | 'location'>): string {
  return [job.title, job.occupation, job.requiredSkills.join(' '), job.description, job.location]
    .filter(Boolean)
    .join(' ');
}

export function levenshteinDistance<T>(a: T[], b: T[]): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

export function computeWER(reference: string, hypothesis: string): number {
  const refWords = reference.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hypWords = hypothesis.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (refWords.length === 0) return hypWords.length === 0 ? 0 : 1;
  return Number((levenshteinDistance(refWords, hypWords) / refWords.length).toFixed(4));
}

export function computeCER(reference: string, hypothesis: string): number {
  const refChars = Array.from(reference.trim().toLowerCase());
  const hypChars = Array.from(hypothesis.trim().toLowerCase());
  if (refChars.length === 0) return hypChars.length === 0 ? 0 : 1;
  return Number((levenshteinDistance(refChars, hypChars) / refChars.length).toFixed(4));
}

export function computeProfilePRF(
  expected: Partial<WorkerProfile>,
  predicted: Partial<WorkerProfile>,
): { precision: number; recall: number; f1: number } {
  const fields: (keyof WorkerProfile)[] = ['occupation', 'experience_years', 'location', 'wage_expectation', 'name'];
  let tp = 0;
  let fp = 0;
  let fn = 0;

  for (const field of fields) {
    const expVal = expected[field];
    const predVal = predicted[field];
    const hasExp = expVal !== null && expVal !== undefined && expVal !== '';
    const hasPred = predVal !== null && predVal !== undefined && predVal !== '';
    if (!hasExp && !hasPred) continue;
    if (hasExp && hasPred && String(expVal).toLowerCase().trim() === String(predVal).toLowerCase().trim()) {
      tp++;
    } else {
      if (hasPred) fp++;
      if (hasExp) fn++;
    }
  }

  const expSkills = new Set((expected.skills ?? []).map((s) => s.toLowerCase().trim()));
  const predSkills = new Set((predicted.skills ?? []).map((s) => s.toLowerCase().trim()));
  for (const s of predSkills) {
    if (expSkills.has(s)) tp++;
    else fp++;
  }
  for (const s of expSkills) {
    if (!predSkills.has(s)) fn++;
  }

  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  return {
    precision: Number(precision.toFixed(4)),
    recall: Number(recall.toFixed(4)),
    f1: Number(f1.toFixed(4)),
  };
}

export function computePrecisionAtK(rankedIds: string[], relevantIds: Set<string>, k: number): number {
  if (k <= 0) return 0;
  const topK = rankedIds.slice(0, k);
  const hits = topK.filter((id) => relevantIds.has(id)).length;
  return hits / k;
}

export function computeRecallAtK(rankedIds: string[], relevantIds: Set<string>, k: number): number {
  if (relevantIds.size === 0 || k <= 0) return 0;
  const topK = rankedIds.slice(0, k);
  const hits = topK.filter((id) => relevantIds.has(id)).length;
  return hits / relevantIds.size;
}

export function computeNDCGAtK(rankedIds: string[], relevantIds: Set<string>, k: number): number {
  if (relevantIds.size === 0 || k <= 0) return 0;
  const topK = rankedIds.slice(0, k);
  let dcg = 0;
  for (let i = 0; i < topK.length; i++) {
    if (relevantIds.has(topK[i])) {
      dcg += 1 / Math.log2(i + 2);
    }
  }
  const idealHits = Math.min(relevantIds.size, k);
  let idcg = 0;
  for (let i = 0; i < idealHits; i++) {
    idcg += 1 / Math.log2(i + 2);
  }
  return idcg > 0 ? dcg / idcg : 0;
}

export function computeMRR(rankedIds: string[], relevantIds: Set<string>): number {
  for (let i = 0; i < rankedIds.length; i++) {
    if (relevantIds.has(rankedIds[i])) {
      return 1 / (i + 1);
    }
  }
  return 0;
}

function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

export function evaluateDataset(
  items: EvaluationDatasetItem[],
  k = 5,
  label = 'Uploaded Evaluation Set',
): EvaluationMetricsResult {
  const wers: number[] = [];
  const cers: number[] = [];
  const precs: number[] = [];
  const recs: number[] = [];
  const f1s: number[] = [];
  const pAtKs: number[] = [];
  const rAtKs: number[] = [];
  const ndcgAtKs: number[] = [];
  const mrrs: number[] = [];
  const matchLatencies: number[] = [];
  const e2eLatencies: number[] = [];

  for (const item of items) {
    if (item.referenceTranscript && item.predictedTranscript !== undefined) {
      wers.push(computeWER(item.referenceTranscript, item.predictedTranscript));
      cers.push(computeCER(item.referenceTranscript, item.predictedTranscript));
    }
    if (item.expectedProfile && item.predictedProfile) {
      const prf = computeProfilePRF(item.expectedProfile, item.predictedProfile);
      precs.push(prf.precision);
      recs.push(prf.recall);
      f1s.push(prf.f1);
    }
    if (item.relevantJobIds && item.relevantJobIds.length > 0 && item.rankedJobIds) {
      const relSet = new Set(item.relevantJobIds);
      pAtKs.push(computePrecisionAtK(item.rankedJobIds, relSet, k));
      rAtKs.push(computeRecallAtK(item.rankedJobIds, relSet, k));
      ndcgAtKs.push(computeNDCGAtK(item.rankedJobIds, relSet, k));
      mrrs.push(computeMRR(item.rankedJobIds, relSet));
    }
    if (typeof item.matchingLatencyMs === 'number' && Number.isFinite(item.matchingLatencyMs)) {
      matchLatencies.push(item.matchingLatencyMs);
    }
    if (typeof item.endToEndLatencyMs === 'number' && Number.isFinite(item.endToEndLatencyMs)) {
      e2eLatencies.push(item.endToEndLatencyMs);
    }
  }

  const avg = (arr: number[]) => (arr.length > 0 ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(4)) : null);

  return {
    label,
    itemCount: items.length,
    wer: avg(wers),
    cer: avg(cers),
    profilePrecision: avg(precs),
    profileRecall: avg(recs),
    profileF1: avg(f1s),
    precisionAtK: avg(pAtKs),
    recallAtK: avg(rAtKs),
    ndcgAtK: avg(ndcgAtKs),
    mrr: avg(mrrs),
    k,
    medianMatchingLatencyMs: percentile(matchLatencies, 50),
    p95MatchingLatencyMs: percentile(matchLatencies, 95),
    medianEndToEndLatencyMs: percentile(e2eLatencies, 50),
    evaluatedAt: new Date().toISOString(),
  };
}
