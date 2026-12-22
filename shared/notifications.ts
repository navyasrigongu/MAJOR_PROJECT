import { HYDERABAD_LOCATIONS, normalizeLocation } from './math.ts';
import type { JobPosting, LanguageCode, NotificationCategory } from './types.ts';

export const DEFAULT_MIN_MATCH_SCORE = 70; // Configurable application alert threshold (not a research benchmark result)

export const NOTIFICATION_RADIUS_OPTIONS: { value: number | null; label: Record<LanguageCode, string> }[] = [
  { value: 5, label: { en: 'Within 5 km', hi: '5 किमी के अंदर', te: '5 కి.మీ లోపు' } },
  { value: 10, label: { en: 'Within 10 km', hi: '10 किमी के अंदर', te: '10 కి.మీ లోపు' } },
  { value: 20, label: { en: 'Within 20 km', hi: '20 किमी के अंदर', te: '20 కి.మీ లోపు' } },
  { value: 50, label: { en: 'Within 50 km', hi: '50 किमी के अंदर', te: '50 కి.మీ లోపు' } },
  { value: null, label: { en: 'Anywhere', hi: 'कहीं भी', te: 'ఎక్కడైనా' } },
];

const OCCUPATION_LOCALIZED: Record<string, Record<LanguageCode, string>> = {
  Electrician: { en: 'Electrician', hi: 'इलेक्ट्रीशियन', te: 'ఎలక్ట్రీషియన్' },
  Plumber: { en: 'Plumber', hi: 'प्लंबर', te: 'ప్లంబర్' },
  Driver: { en: 'Driver', hi: 'ड्राइवर', te: 'డ్రైవర్' },
  'Delivery Rider': { en: 'Delivery Rider', hi: 'डिलीवरी राइडर', te: 'డెలివరీ రైడర్' },
  Carpenter: { en: 'Carpenter', hi: 'बढ़ई', te: 'కార్పెంటర్' },
  Welder: { en: 'Welder', hi: 'वेल्डर', te: 'వెల్డర్' },
  'Construction Worker': { en: 'Construction Worker', hi: 'निर्माण श्रमिक', te: 'నిర్మాణ కార్మికుడు' },
  Painter: { en: 'Painter', hi: 'पेंटर', te: 'పెయింటర్' },
  Cook: { en: 'Cook', hi: 'रसोइया', te: 'కుక్' },
  Cleaner: { en: 'Cleaner', hi: 'क्लीनर', te: 'క్లీనర్' },
  'Security Guard': { en: 'Security Guard', hi: 'सिक्योरिटी गार्ड', te: 'సెక్యూరిటీ గార్డ్' },
  'Domestic Worker': { en: 'Domestic Worker', hi: 'घरेलू सहायक', te: 'ఇంటి సహాయకుడు' },
};

const LOCATION_LOCALIZED: Record<string, Record<LanguageCode, string>> = {
  Madhapur: { en: 'Madhapur', hi: 'माधापुर', te: 'మాదాపూర్' },
  Gachibowli: { en: 'Gachibowli', hi: 'गचीबोवली', te: 'గచ్చిబౌలి' },
  Kondapur: { en: 'Kondapur', hi: 'कोंडापुर', te: 'కొండాపూర్' },
  Kukatpally: { en: 'Kukatpally', hi: 'कुकटपल्ली', te: 'కూకట్‌పల్లి' },
  Miyapur: { en: 'Miyapur', hi: 'मियापुर', te: 'మియాపూర్' },
  Ameerpet: { en: 'Ameerpet', hi: 'अमीरपेट', te: 'అమీర్‌పేట్' },
  Secunderabad: { en: 'Secunderabad', hi: 'सिकंदराबाद', te: 'సికింద్రాబాద్' },
  Uppal: { en: 'Uppal', hi: 'उप्पल', te: 'ఉప్పల్' },
  'LB Nagar': { en: 'LB Nagar', hi: 'एलबी नगर', te: 'ఎల్బీ నగర్' },
  'Hitech City': { en: 'Hitech City', hi: 'हाईटेक सिटी', te: 'హైటెక్ సిటీ' },
};

export function localizeOccupation(occ: string | null | undefined, lang: LanguageCode): string {
  if (!occ) return '';
  return OCCUPATION_LOCALIZED[occ]?.[lang] ?? occ;
}

export function localizeLocation(loc: string | null | undefined, lang: LanguageCode): string {
  if (!loc) return '';
  return LOCATION_LOCALIZED[loc]?.[lang] ?? loc;
}

export function buildGoogleMapsUrl(location: string | null | undefined): string {
  const canon = normalizeLocation(location);
  if (canon && HYDERABAD_LOCATIONS[canon]) {
    const { lat, lon } = HYDERABAD_LOCATIONS[canon];
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lon}`)}`;
  }
  const q = location ? `${location}, Hyderabad` : 'Hyderabad';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export function buildMultilingualJobNotification(params: {
  job: Pick<
    JobPosting,
    'title' | 'occupation' | 'employerName' | 'location' | 'offeredWage' | 'requiredExperienceYears' | 'vacancies'
  >;
  language: LanguageCode;
  matchScore: number;
  distanceKm: number | null;
  matchingSkills: string[];
  isNearby: boolean;
}): { title: string; message: string; category: NotificationCategory } {
  const { job, language, matchScore, distanceKm, matchingSkills, isNearby } = params;
  const wageFmt = `₹${job.offeredWage.toLocaleString('en-IN')}`;
  const locText = localizeLocation(job.location, language);
  const occText = localizeOccupation(job.occupation, language);
  const skillText = matchingSkills.slice(0, 2).join(', ');
  const category: NotificationCategory = isNearby ? 'nearby_job' : 'new_job';

  if (language === 'hi') {
    const distPart = distanceKm !== null ? ` (${distanceKm} किमी दूर)` : '';
    const skillPart = skillText ? ` (${skillText})` : '';
    return {
      category,
      title: isNearby ? 'आपके पास नई नौकरी उपलब्ध है!' : 'आपकी प्रोफ़ाइल से मेल खाने वाली नई नौकरी!',
      message: `नई नौकरी उपलब्ध है! ${locText}${distPart} में आपके कौशल${skillPart} से मेल खाने वाली ${occText} (${job.title}) की नौकरी ${job.employerName} में उपलब्ध है। मासिक वेतन ${wageFmt} है। मैच स्कोर: ${matchScore}%।`,
    };
  }

  if (language === 'te') {
    const distPart = distanceKm !== null ? ` (${distanceKm} కి.మీ దూరం)` : '';
    const skillPart = skillText ? ` (${skillText})` : '';
    return {
      category,
      title: isNearby ? 'మీ దగ్గర కొత్త ఉద్యోగం అందుబాటులో ఉంది!' : 'మీ ప్రొఫైల్‌కు సరిపోయే కొత్త ఉద్యోగం!',
      message: `కొత్త ఉద్యోగం అందుబాటులో ఉంది! మీ నైపుణ్యాలకు${skillPart} సరిపోయే ${occText} (${job.title}) ఉద్యోగం ${locText}${distPart} లో ${job.employerName} వద్ద అందుబాటులో ఉంది. నెల జీతం ${wageFmt}. మ్యాచ్ స్కోర్: ${matchScore}%.`,
    };
  }

  const distPart = distanceKm !== null ? ` (${distanceKm} km away)` : '';
  const skillPart = skillText ? ` matching your ${skillText} skills` : ' matching your profile';
  return {
    category,
    title: isNearby ? 'New Job Near Your Location!' : 'New Job Matching Your Profile!',
    message: `New job available! A ${occText} position (${job.title}) at ${job.employerName}${skillPart} is available in ${locText}${distPart} with a monthly salary of ${wageFmt}. Match score: ${matchScore}%.`,
  };
}

export function buildMultilingualStatusNotification(params: {
  status: string;
  jobTitle: string;
  employerName: string;
  language: LanguageCode;
}): { title: string; message: string; category: NotificationCategory } {
  const { status, jobTitle, employerName, language } = params;
  const category: NotificationCategory =
    status === 'Interview Scheduled'
      ? 'interview_alert'
      : status === 'Selected'
        ? 'hiring_confirmation'
        : 'application_update';

  if (language === 'hi') {
    const title =
      status === 'Interview Scheduled'
        ? 'साक्षात्कार निमंत्रण!'
        : status === 'Selected'
          ? 'बधाई हो! आपका चयन हुआ'
          : `आवेदन अपडेट: ${status}`;
    return {
      category,
      title,
      message: `${employerName} ने "${jobTitle}" के लिए आपके आवेदन की स्थिति "${status}" कर दी है।`,
    };
  }

  if (language === 'te') {
    const title =
      status === 'Interview Scheduled'
        ? 'ఇంటర్వ్యూ ఆహ్వానం!'
        : status === 'Selected'
          ? 'అభినందనలు! మీరు ఎంపికయ్యారు'
          : `దరఖాస్తు అప్‌డేట్: ${status}`;
    return {
      category,
      title,
      message: `${employerName} సంస్థ "${jobTitle}" కోసం మీ దరఖాస్తు స్థితిని "${status}"గా మార్చింది.`,
    };
  }

  const title =
    status === 'Interview Scheduled'
      ? 'Interview Invitation!'
      : status === 'Selected'
        ? 'Hiring Confirmation!'
        : `Application Update: ${status}`;
  return {
    category,
    title,
    message: `${employerName} updated your application for ${jobTitle} to ${status}.`,
  };
}

export function formatRelativeTimestamp(iso: string, lang: LanguageCode = 'en'): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) {
    return lang === 'hi' ? 'अभी-अभी' : lang === 'te' ? 'ఇప్పుడే' : 'Just now';
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    if (lang === 'hi') return `${diffMin} मिनट पहले`;
    if (lang === 'te') return `${diffMin} నిమిషాల క్రితం`;
    return diffMin === 1 ? '1 minute ago' : `${diffMin} minutes ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  const now = new Date();
  const then = new Date(ts);
  if (now.toDateString() === then.toDateString()) {
    if (lang === 'hi') return `आज (${diffHr} घंटे पहले)`;
    if (lang === 'te') return `ఈరోజు (${diffHr} గం. క్రితం)`;
    return 'Today';
  }
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) {
    return lang === 'hi' ? 'कल' : lang === 'te' ? 'నిన్న' : 'Yesterday';
  }
  if (diffDays < 7) {
    return lang === 'hi' ? `${diffDays} दिन पहले` : lang === 'te' ? `${diffDays} రోజుల క్రితం` : `${diffDays} days ago`;
  }
  return iso.slice(0, 10);
}

export function isRecentlyPosted(createdAt: string, hoursWindow = 72): boolean {
  const ts = new Date(createdAt).getTime();
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts <= hoursWindow * 60 * 60 * 1000;
}

export const NOTIFICATION_UI_LABELS: Record<
  LanguageCode,
  {
    title: string;
    subtitle: string;
    all: string;
    newJobs: string;
    nearbyJobs: string;
    applicationUpdates: string;
    interviewAlerts: string;
    markRead: string;
    markAllRead: string;
    clearRead: string;
    deleteBtn: string;
    viewJob: string;
    applyNow: string;
    applied: string;
    viewLocation: string;
    listen: string;
    saveJob: string;
    saved: string;
    empty: string;
    newBadge: string;
    settingsTitle: string;
    enablePush: string;
    pushActive: string;
    pushDenied: string;
    pushUnsupported: string;
    detectLocation: string;
    noNotificationsYet: string;
    viewAll: string;
    salaryLabel: string;
    experienceLabel: string;
    matchLabel: string;
    vacanciesLabel: string;
    distanceFromYou: string;
    distanceUnavailable: string;
  }
> = {
  en: {
    title: 'Notifications',
    subtitle: 'Smart multilingual job alerts, nearby openings, and application updates.',
    all: 'All Notifications',
    newJobs: 'New Jobs',
    nearbyJobs: 'Nearby Jobs',
    applicationUpdates: 'Application Updates',
    interviewAlerts: 'Interview Alerts',
    markRead: 'Mark as read',
    markAllRead: 'Mark all as read',
    clearRead: 'Clear read',
    deleteBtn: 'Delete',
    viewJob: 'View Job',
    applyNow: 'Apply Now',
    applied: 'Applied',
    viewLocation: 'View Location',
    listen: 'Listen',
    saveJob: 'Save Job',
    saved: 'Saved',
    empty: 'No notifications in this category yet.',
    newBadge: 'New',
    settingsTitle: 'Notification Preferences',
    enablePush: 'Enable Push Alerts',
    pushActive: 'Push enabled',
    pushDenied: 'Blocked in browser',
    pushUnsupported: 'Not supported',
    detectLocation: 'Detect My Location',
    noNotificationsYet: 'You are all caught up.',
    viewAll: 'View all notifications',
    salaryLabel: 'Salary',
    experienceLabel: 'Experience',
    matchLabel: 'Job Match',
    vacanciesLabel: 'Vacancies',
    distanceFromYou: 'from your selected location',
    distanceUnavailable: 'Distance unavailable',
  },
  hi: {
    title: 'सूचनाएँ',
    subtitle: 'स्मार्ट बहुभाषी नौकरी अलर्ट, पास की नौकरियाँ और आवेदन अपडेट।',
    all: 'सभी सूचनाएँ',
    newJobs: 'नई नौकरियाँ',
    nearbyJobs: 'पास की नौकरियाँ',
    applicationUpdates: 'आवेदन अपडेट',
    interviewAlerts: 'साक्षात्कार अलर्ट',
    markRead: 'पढ़ा चिह्नित करें',
    markAllRead: 'सभी को पढ़ा मानें',
    clearRead: 'पढ़ी हुई हटाएँ',
    deleteBtn: 'हटाएँ',
    viewJob: 'नौकरी देखें',
    applyNow: 'अभी आवेदन करें',
    applied: 'आवेदन किया',
    viewLocation: 'स्थान देखें',
    listen: 'सुनें',
    saveJob: 'सेव करें',
    saved: 'सेव किया',
    empty: 'इस श्रेणी में अभी कोई सूचना नहीं है।',
    newBadge: 'नया',
    settingsTitle: 'सूचना सेटिंग्स',
    enablePush: 'पुश अलर्ट चालू करें',
    pushActive: 'पुश चालू है',
    pushDenied: 'ब्राउज़र में बंद',
    pushUnsupported: 'समर्थित नहीं',
    detectLocation: 'मेरा स्थान पहचानें',
    noNotificationsYet: 'कोई नई सूचना नहीं है।',
    viewAll: 'सभी सूचनाएँ देखें',
    salaryLabel: 'वेतन',
    experienceLabel: 'अनुभव',
    matchLabel: 'मैच स्कोर',
    vacanciesLabel: 'रिक्तियाँ',
    distanceFromYou: 'आपके चुने स्थान से',
    distanceUnavailable: 'दूरी उपलब्ध नहीं',
  },
  te: {
    title: 'నోటిఫికేషన్‌లు',
    subtitle: 'స్మార్ట్ బహుభాషా ఉద్యోగ అలర్ట్‌లు, సమీప పనులు మరియు దరఖాస్తు అప్‌డేట్‌లు.',
    all: 'అన్ని నోటిఫికేషన్‌లు',
    newJobs: 'కొత్త ఉద్యోగాలు',
    nearbyJobs: 'సమీప ఉద్యోగాలు',
    applicationUpdates: 'దరఖాస్తు అప్‌డేట్‌లు',
    interviewAlerts: 'ఇంటర్వ్యూ అలర్ట్‌లు',
    markRead: 'చదివినట్లు గుర్తించు',
    markAllRead: 'అన్నీ చదివినట్లు',
    clearRead: 'చదివినవి తొలగించు',
    deleteBtn: 'తొలగించు',
    viewJob: 'ఉద్యోగం చూడండి',
    applyNow: 'ఇప్పుడే దరఖాస్తు',
    applied: 'దరఖాస్తు చేశారు',
    viewLocation: 'స్థలం చూడండి',
    listen: 'వినండి',
    saveJob: 'సేవ్',
    saved: 'సేవ్ అయింది',
    empty: 'ఈ విభాగంలో ఇంకా నోటిఫికేషన్‌లు లేవు.',
    newBadge: 'కొత్త',
    settingsTitle: 'నోటిఫికేషన్ సెట్టింగ్స్',
    enablePush: 'పుష్ అలర్ట్‌లు ఆన్ చేయండి',
    pushActive: 'పుష్ ఆన్‌లో ఉంది',
    pushDenied: 'బ్రౌజర్‌లో బ్లాక్ అయింది',
    pushUnsupported: 'మద్దతు లేదు',
    detectLocation: 'నా లొకేషన్ గుర్తించండి',
    noNotificationsYet: 'కొత్త నోటిఫికేషన్‌లు లేవు.',
    viewAll: 'అన్ని నోటిఫికేషన్‌లు చూడండి',
    salaryLabel: 'జీతం',
    experienceLabel: 'అనుభవం',
    matchLabel: 'మ్యాచ్ స్కోర్',
    vacanciesLabel: 'ఖాళీలు',
    distanceFromYou: 'మీరు ఎంచుకున్న స్థలం నుండి',
    distanceUnavailable: 'దూరం అందుబాటులో లేదు',
  },
};
