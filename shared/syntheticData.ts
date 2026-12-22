import { HYDERABAD_LOCATIONS, OCCUPATION_DEFAULT_SKILLS, OCCUPATIONS } from './math.ts';
import type {
  EmployerProfile,
  HyderabadLocation,
  JobPosting,
  JobType,
  LanguageName,
  Occupation,
  ReportedBenchmarkTableRow,
  ReportedLanguageRow,
  WorkerProfile,
} from './types.ts';

// Deterministic Mulberry32 PRNG seeded with 42
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LOCATION_LIST = Object.keys(HYDERABAD_LOCATIONS) as HyderabadLocation[];

const FICTIONAL_EMPLOYERS = [
  'Deccan Spark Electricals',
  'Telangana PipeWorks',
  'Cyberabad Swift Logistics',
  'Charminar Home Interiors',
  'Banjara Fabrication Unit',
  'Golconda Civil Builders',
  'Secunderabad Fresh Kitchens',
  'Madhapur Facility Care',
  'Uppal SecureForce Services',
  'Kukatpally Domestic Solutions',
  'Gachibowli Fleet Mobility',
  'Ameerpet Maintenance Guild',
  'Hitech City Hospitality Co.',
  'Miyapur Craft Carpentry',
  'LB Nagar Urban Services',
];

const FIRST_NAMES_EN = ['Ravi', 'Suresh', 'Mahesh', 'Kiran', 'Prakash', 'Anita', 'Lakshmi', 'Venkat', 'Ramesh', 'Deepak', 'Kavitha', 'Nagaraju', 'Swathi', 'Arjun', 'Priya'];
const LAST_NAMES = ['Reddy', 'Rao', 'Kumar', 'Naidu', 'Sharma', 'Goud', 'Yadav', 'Varma', 'Begum', 'Patel'];

const OCCUPATION_SALARY_RANGE: Record<Occupation, [number, number]> = {
  Electrician: [16000, 28000],
  Plumber: [15000, 26000],
  Driver: [17000, 27000],
  'Delivery Rider': [14000, 23000],
  Carpenter: [16000, 29000],
  Welder: [18000, 30000],
  'Construction Worker': [13000, 22000],
  Painter: [14000, 24000],
  Cook: [15000, 28000],
  Cleaner: [11000, 18000],
  'Security Guard': [13000, 20000],
  'Domestic Worker': [11000, 19000],
};

const JOB_TEMPLATES: Record<LanguageName, Record<Occupation, string>> = {
  English: {
    Electrician: 'Hiring a skilled Electrician for residential and commercial wiring, switchboard maintenance, and MCB fault repair.',
    Plumber: 'Looking for an experienced Plumber for pipeline installation, bathroom leak repair, and sanitary fittings.',
    Driver: 'Seeking a reliable Driver with valid license for daily city commute and route navigation across Hyderabad.',
    'Delivery Rider': 'Hiring a Delivery Rider with a two-wheeler for fast local parcel and food deliveries with flexible shift hours.',
    Carpenter: 'Need a Carpenter for modular cabinet installation, plywood doors, and custom home furniture repair.',
    Welder: 'Experienced Welder required for steel gate fabrication, arc welding, and workshop metal assembly.',
    'Construction Worker': 'Hiring Construction Workers for masonry, bricklaying, concrete mixing, and safe site assistance.',
    Painter: 'Looking for an interior and exterior Painter skilled in wall putty, primer coating, and neat finish.',
    Cook: 'Hiring a Cook for daily South and North Indian meals with strict kitchen hygiene standards.',
    Cleaner: 'Office and residential Cleaner needed for daily deep cleaning, sweeping, mopping, and sanitation.',
    'Security Guard': 'Seeking a vigilant Security Guard for gate access control, visitor logs, and night patrol duties.',
    'Domestic Worker': 'Hiring a trustworthy Domestic Worker for daily housekeeping, dishes, laundry, and elder care support.',
  },
  Hindi: {
    Electrician: 'आवासीय और कमर्शियल वायरिंग, स्विचबोर्ड और बिजली सुधार के लिए अनुभवी इलेक्ट्रीशियन की आवश्यकता है।',
    Plumber: 'पाइपलाइन फिटिंग, लीकेज मरम्मत और नल सुधार कार्य के लिए प्लंबर चाहिए।',
    Driver: 'शहर के अंदर गाड़ी चलाने और समय पर यात्रा के लिए लाइसेंसधारी ड्राइवर की आवश्यकता है।',
    'Delivery Rider': 'लोकल पार्सल और ऑर्डर डिलीवरी के लिए बाइक के साथ डिलीवरी राइडर चाहिए।',
    Carpenter: 'फर्नीचर असेंबली, दरवाजे की फिटिंग और लकड़ी के काम के लिए कुशल बढ़ई की जरूरत है।',
    Welder: 'गेट फैब्रिकेशन, आर्क वेल्डिंग और स्टील कार्य के लिए वेल्डर की आवश्यकता है।',
    'Construction Worker': 'निर्माण साइट पर राजमिस्त्री, सीमेंट और ईंट के काम के लिए मजदूर चाहिए।',
    Painter: 'दीवारों पर पुट्टी, प्राइमर और पेंटिंग कार्य के लिए अनुभवी पेंटर चाहिए।',
    Cook: 'रसोई में साफ-सफाई के साथ रोज़ाना खाना बनाने के लिए कुशल रसोइया चाहिए।',
    Cleaner: 'ऑफिस और बिल्डिंग की नियमित सफाई और हाउसकीपिंग के लिए क्लीनर की आवश्यकता है।',
    'Security Guard': 'गेट सुरक्षा, विजिटर एंट्री और नाइट पेट्रोल के लिए सिक्योरिटी गार्ड चाहिए।',
    'Domestic Worker': 'घरेलू साफ-सफाई, बर्तन और परिवार की देखभाल के लिए विश्वसनीय सहायक चाहिए।',
  },
  Telugu: {
    Electrician: 'ఇంటి మరియు ఆఫీస్ వైరింగ్, స్విచ్‌బోర్డ్ మరియు విద్యుత్ మరమ్మత్తు పనుల కోసం ఎలక్ట్రీషియన్ కావాలి.',
    Plumber: 'పైప్ ఫిట్టింగ్, నీళ్ల లీకేజీ మరమ్మత్తు మరియు కుళాయి పనుల కోసం ప్లంబర్ కావాలి.',
    Driver: 'నగరంలో కారు నడపడానికి మరియు రూట్ నావిగేషన్ కోసం నమ్మకమైన డ్రైవర్ కావాలి.',
    'Delivery Rider': 'స్థానిక పార్సెల్ మరియు ఫుడ్ డెలివరీ కోసం బైక్ ఉన్న డెలివరీ రైడర్ కావాలి.',
    Carpenter: 'ఫర్నిచర్ తయారీ, తలుపుల ఫిట్టింగ్ మరియు చెక్క పనుల కోసం వడ్రంగి కావాలి.',
    Welder: 'గేట్ ఫ్యాబ్రికేషన్, ఆర్క్ వెల్డింగ్ మరియు ఇనుము పనుల కోసం వెల్డర్ కావాలి.',
    'Construction Worker': 'నిర్మాణ పనులలో సిమెంట్, ఇటుక మరియు మేస్త్రీ సహాయకుడిగా కార్మికులు కావాలి.',
    Painter: 'గోడలకు పుట్టీ, ప్రైమర్ మరియు పెయింటింగ్ పనుల కోసం అనుభవజ్ఞుడైన పెయింటర్ కావాలి.',
    Cook: 'శుభ్రతతో రోజువారీ భోజనం మరియు టిఫిన్ తయారు చేసే అనుభవజ్ఞుడైన వంట మనిషి కావాలి.',
    Cleaner: 'ఆఫీస్ మరియు అపార్ట్‌మెంట్ రోజువారీ క్లీనింగ్ మరియు హౌస్‌కీపింగ్ కోసం క్లీనర్ కావాలి.',
    'Security Guard': 'గేట్ పర్యవేక్షణ, విజిటర్ రిజిస్టర్ మరియు రాత్రి గస్తీ కోసం సెక్యూరిటీ గార్డ్ కావాలి.',
    'Domestic Worker': 'ఇంటి పని, శుభ్రత మరియు వృద్ధుల సంరక్షణ కోసం నమ్మకమైన పనిమనిషి కావాలి.',
  },
};

const WORKER_TRANSCRIPTS: Record<LanguageName, (occ: Occupation, exp: number, loc: HyderabadLocation, wage: number) => string> = {
  English: (occ, exp, loc, wage) =>
    `I am a ${occ}. I have ${exp} years of experience. I live in ${loc} and expect a salary of ${wage} rupees per month.`,
  Hindi: (occ, exp, loc, wage) =>
    `मैं ${occ} का काम करता हूँ। मेरे पास ${exp} साल का अनुभव है। मैं ${loc} में रहता हूँ और ${wage} रुपये महीने की उम्मीद है।`,
  Telugu: (occ, exp, loc, wage) =>
    `నాకు ${occ} పని వచ్చు. నాకు ${exp} సంవత్సరాల అనుభవం ఉంది. నేను ${loc}‌లో ఉంటున్నాను మరియు నెలకు ${wage} రూపాయల జీతం ఆశిస్తున్నాను.`,
};

const JOB_TYPES: JobType[] = ['Full-time', 'Part-time', 'Daily Wage', 'Contract'];

export const MULTILINGUAL_VOICE_EXAMPLES: { language: LanguageName; code: 'en' | 'hi' | 'te'; label: string; text: string }[] = [
  {
    language: 'English',
    code: 'en',
    label: 'Driver · Madhapur · ₹20,000',
    text: 'I am a driver. I have three years of experience. I live in Madhapur and expect a salary of 20000 rupees per month.',
  },
  {
    language: 'Hindi',
    code: 'hi',
    label: 'Electrician · माधापुर',
    text: 'मुझे बिजली का काम आता है। मेरे पास तीन साल का अनुभव है। मैं माधापुर में रहता हूँ।',
  },
  {
    language: 'Telugu',
    code: 'te',
    label: 'Plumber · మాదాపూర్',
    text: 'నాకు ప్లంబింగ్ పని వచ్చు. నాకు మూడు సంవత్సరాల అనుభవం ఉంది. నేను మాదాపూర్‌లో ఉంటున్నాను.',
  },
];

export function generateSyntheticDataset(seed = 42): {
  employers: EmployerProfile[];
  jobs: JobPosting[];
  workers: WorkerProfile[];
} {
  const rand = mulberry32(seed);
  const baseDate = '2026-01-15T09:00:00.000Z';

  const employers: EmployerProfile[] = FICTIONAL_EMPLOYERS.map((companyName, i) => ({
    id: `emp-syn-${String(i + 1).padStart(3, '0')}`,
    userId: `usr-emp-syn-${String(i + 1).padStart(3, '0')}`,
    companyName,
    contactPerson: `${FIRST_NAMES_EN[i % FIRST_NAMES_EN.length]} ${LAST_NAMES[(i * 3) % LAST_NAMES.length]}`,
    phone: `+91-90000${String(10000 + i * 111).slice(0, 5)}`,
    location: LOCATION_LIST[i % LOCATION_LIST.length],
    industry: OCCUPATIONS[i % OCCUPATIONS.length],
    verified: i % 5 !== 4,
    description: `Synthetic demonstration employer record operating across ${LOCATION_LIST[i % LOCATION_LIST.length]}, Hyderabad.`,
    isSynthetic: true,
    createdAt: baseDate,
    updatedAt: baseDate,
  }));

  // Generate 300 jobs total: 150 English (50%), 75 Hindi (25%), 75 Telugu (25%)
  // Showcase job (index 0) is English, so distribute remaining 299 as 149 EN / 75 HI / 75 TE
  const jobLanguages: LanguageName[] = [
    ...Array<LanguageName>(149).fill('English'),
    ...Array<LanguageName>(75).fill('Hindi'),
    ...Array<LanguageName>(75).fill('Telugu'),
  ];
  for (let i = jobLanguages.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [jobLanguages[i], jobLanguages[j]] = [jobLanguages[j], jobLanguages[i]];
  }

  const jobs: JobPosting[] = [];

  // Clearly labelled research demonstration example first (counted within the 300 synthetic jobs)
  jobs.push({
    id: 'job-demo-showcase-001',
    employerId: employers[2].id,
    employerName: employers[2].companyName,
    title: 'Delivery Rider',
    occupation: 'Delivery Rider',
    description:
      'Synthetic research demonstration posting: Hiring a Delivery Rider with two-wheeler driving experience and local route navigation in Gachibowli.',
    language: 'English',
    requiredSkills: ['Two-Wheeler Driving', 'Route Navigation', 'Order Handling'],
    requiredExperienceYears: 2,
    offeredWage: 18000,
    location: 'Gachibowli',
    jobType: 'Full-time',
    vacancies: 4,
    status: 'active',
    isSynthetic: true,
    isDemoShowcase: true,
    createdAt: baseDate,
    updatedAt: baseDate,
  });

  for (let i = 1; i < 300; i++) {
    const occ = OCCUPATIONS[i % OCCUPATIONS.length];
    const loc = LOCATION_LIST[Math.floor(rand() * LOCATION_LIST.length)];
    const lang = jobLanguages[i - 1];
    const emp = employers[Math.floor(rand() * employers.length)];
    const [minWage, maxWage] = OCCUPATION_SALARY_RANGE[occ];
    const offeredWage = Math.round((minWage + rand() * (maxWage - minWage)) / 500) * 500;
    const reqExp = Math.floor(rand() * 5); // 0 to 4 years
    const jobType = JOB_TYPES[Math.floor(rand() * JOB_TYPES.length)];
    const vacancies = 1 + Math.floor(rand() * 5);
    const createdDay = 1 + (i % 28);
    const createdAt = `2026-01-${String(createdDay).padStart(2, '0')}T10:00:00.000Z`;

    jobs.push({
      id: `job-syn-${String(i + 1).padStart(3, '0')}`,
      employerId: emp.id,
      employerName: emp.companyName,
      title: `${occ} – ${loc}`,
      occupation: occ,
      description: JOB_TEMPLATES[lang][occ],
      language: lang,
      requiredSkills: [...OCCUPATION_DEFAULT_SKILLS[occ]],
      requiredExperienceYears: reqExp,
      offeredWage,
      location: loc,
      jobType,
      vacancies,
      status: i % 29 === 0 ? 'closed' : 'active',
      reportedCount: i === 17 ? 1 : 0,
      reportReasons: i === 17 ? ['Wage description needs verification (synthetic demo report)'] : [],
      isSynthetic: true,
      createdAt,
      updatedAt: createdAt,
    });
  }

  // Generate 300 workers: 100 English, 100 Hindi, 100 Telugu
  const workerLanguages: LanguageName[] = [
    ...Array<LanguageName>(100).fill('English'),
    ...Array<LanguageName>(100).fill('Hindi'),
    ...Array<LanguageName>(100).fill('Telugu'),
  ];
  for (let i = workerLanguages.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [workerLanguages[i], workerLanguages[j]] = [workerLanguages[j], workerLanguages[i]];
  }

  const workers: WorkerProfile[] = [];
  for (let i = 0; i < 300; i++) {
    const occ = OCCUPATIONS[i % OCCUPATIONS.length];
    const loc = LOCATION_LIST[Math.floor(rand() * LOCATION_LIST.length)];
    const lang = workerLanguages[i];
    const [minWage, maxWage] = OCCUPATION_SALARY_RANGE[occ];
    const wageExp = Math.round((minWage + rand() * (maxWage - minWage)) / 500) * 500;
    const expYears = Math.floor(rand() * 8); // 0 to 7 years
    const name = `${FIRST_NAMES_EN[Math.floor(rand() * FIRST_NAMES_EN.length)]} ${LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)]}`;
    const createdAt = `2026-01-${String(1 + (i % 28)).padStart(2, '0')}T08:00:00.000Z`;

    workers.push({
      id: `wrk-syn-${String(i + 1).padStart(3, '0')}`,
      userId: `usr-wrk-syn-${String(i + 1).padStart(3, '0')}`,
      name,
      occupation: occ,
      skills: [...OCCUPATION_DEFAULT_SKILLS[occ]],
      experience_years: expYears,
      location: loc,
      wage_expectation: wageExp,
      language: lang,
      transcript: WORKER_TRANSCRIPTS[lang](occ, expYears, loc, wageExp),
      extractionProvider: 'demo-vocabulary',
      isSynthetic: true,
      createdAt,
      updatedAt: createdAt,
    });
  }

  return { employers, jobs, workers };
}

// Reported experimental benchmark results from the research paper (character n-gram hybrid ranking)
export const REPORTED_RESEARCH_BENCHMARKS = {
  disclaimer:
    'Reported synthetic benchmark results from the research paper for the character n-gram hybrid ranking method (not live E5 inference).',
  dataset: {
    syntheticWorkers: 300,
    syntheticJobs: 300,
    occupations: 12,
    hyderabadLocations: 10,
    heldOutEvaluationWorkers: 150,
    englishWorkers: 100,
    hindiWorkers: 100,
    teluguWorkers: 100,
    randomSeed: 42,
  },
  kpis: {
    precisionAt5: 0.413,
    recallAt5: 0.225,
    ndcgAt5: 0.601,
    ndcgAt10: 0.544,
    mrr: 0.772,
    medianLatencyMs: 12.6,
    p95LatencyMs: 13.3,
  },
  comparisonTable: [
    { method: 'Skill-overlap', precisionAt5: 0.38, recallAt5: 0.168, ndcgAt5: 0.583, ndcgAt10: 0.54, mrr: 0.626 },
    { method: 'Word TF-IDF', precisionAt5: 0.311, recallAt5: 0.172, ndcgAt5: 0.51, ndcgAt10: 0.472, mrr: 0.643 },
    { method: 'Character TF-IDF', precisionAt5: 0.356, recallAt5: 0.177, ndcgAt5: 0.555, ndcgAt10: 0.485, mrr: 0.674 },
    { method: 'Proposed Hybrid', precisionAt5: 0.413, recallAt5: 0.225, ndcgAt5: 0.601, ndcgAt10: 0.544, mrr: 0.772, isProposed: true },
    { method: 'Oracle Upper Bound', precisionAt5: 0.619, recallAt5: 0.333, ndcgAt5: 0.769, ndcgAt10: 0.811, mrr: 0.779, isOracle: true },
  ] as ReportedBenchmarkTableRow[],
  languageWiseNdcg5: [
    { method: 'Skill-overlap', English: 0.606, Hindi: 0.512, Telugu: 0.631 },
    { method: 'Word TF-IDF', English: 0.518, Hindi: 0.494, Telugu: 0.518 },
    { method: 'Character TF-IDF', English: 0.552, Hindi: 0.503, Telugu: 0.61 },
    { method: 'Proposed Hybrid', English: 0.642, Hindi: 0.513, Telugu: 0.648, isProposed: true },
    { method: 'Oracle Upper Bound', English: 0.751, Hindi: 0.798, Telugu: 0.758, isOracle: true },
  ] as ReportedLanguageRow[],
  ablationNdcg5: [
    { config: 'Full model (all 4)', ndcg5: 0.6 },
    { config: 'Without experience', ndcg5: 0.577 },
    { config: 'Without location', ndcg5: 0.601 },
    { config: 'Without wage', ndcg5: 0.564 },
    { config: 'Semantic only', ndcg5: 0.549 },
  ],
  robustnessCorruption30: [
    { method: 'Word TF-IDF', clean: 0.51, corrupted30: 0.218 },
    { method: 'Character TF-IDF', clean: 0.547, corrupted30: 0.509 },
    { method: 'Proposed Hybrid', clean: 0.601, corrupted30: 0.545 },
  ],
};
