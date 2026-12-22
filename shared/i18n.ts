import type { ApplicationStatus, LanguageCode } from './types.ts';

export interface TranslationDict {
  brand: string;
  tagline: string;
  nav: {
    home: string;
    jobs: string;
    hire: string;
    howItWorks: string;
    evaluation: string;
    about: string;
    contact: string;
    login: string;
    dashboard: string;
    logout: string;
    mic: string;
    applications: string;
    profile: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    ctaWorker: string;
    ctaEmployer: string;
    secondaryLink: string;
  };
  steps: {
    language: string;
    profile: string;
    jobs: string;
  };
  languagePage: {
    title: string;
    subtitle: string;
    spokenHint: string;
    listenBtn: string;
    continueBtn: string;
  };
  voice: {
    title: string;
    subtitle: string;
    consentTitle: string;
    consentText: string;
    consentCheck: string;
    tapAndSpeak: string;
    recording: string;
    startRecording: string;
    stopRecording: string;
    reRecord: string;
    uploadAudio: string;
    transcriptLabel: string;
    transcriptPlaceholder: string;
    manualHint: string;
    generateProfile: string;
    generating: string;
    findJobsBtn: string;
    examplesHeading: string;
    activeProviderLabel: string;
  };
  jobs: {
    title: string;
    subtitle: string;
    topMatches: string;
    browseAll: string;
    listen: string;
    viewDetails: string;
    applyNow: string;
    applied: string;
    saveJob: string;
    saved: string;
    whyMatch: string;
    vacancies: string;
    perMonth: string;
    experience: string;
    years: string;
    fresher: string;
    distance: string;
    noMatches: string;
    rankingFormulaNote: string;
  };
  common: {
    loading: string;
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    close: string;
    demoMode: string;
    liveMode: string;
    installApp: string;
    offlineNotice: string;
    syntheticLabel: string;
    notEvaluated: string;
  };
  statuses: Record<ApplicationStatus, string>;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDict> = {
  en: {
    brand: 'Kaam Saathi',
    tagline: 'Find Work by Talking',
    nav: {
      home: 'Home',
      jobs: 'Find Jobs',
      hire: 'Hire Workers',
      howItWorks: 'How It Works',
      evaluation: 'Evaluation',
      about: 'About',
      contact: 'Contact',
      login: 'Sign In',
      dashboard: 'Dashboard',
      logout: 'Sign Out',
      mic: 'Speak',
      applications: 'Applications',
      profile: 'Profile',
    },
    hero: {
      eyebrow: 'Voice-first multilingual employment platform',
      title: 'Find Work by Talking.',
      subtitle:
        'Speak in your language. Discover the right job with AI-powered multilingual job matching.',
      ctaWorker: 'Find a Job',
      ctaEmployer: 'Hire Workers',
      secondaryLink: 'See how it works',
    },
    steps: {
      language: 'Language',
      profile: 'Profile',
      jobs: 'Jobs',
    },
    languagePage: {
      title: 'Choose your language',
      subtitle: 'All buttons, instructions, and spoken job readings will adapt to your selection.',
      spokenHint: 'Tap Listen to hear spoken instructions in each language.',
      listenBtn: 'Listen',
      continueBtn: 'Continue to Voice Profile',
    },
    voice: {
      title: 'Tell us about your work',
      subtitle: 'Speak naturally about your occupation, years of experience, area, and expected monthly salary.',
      consentTitle: 'Voice recording consent',
      consentText: 'Audio is processed solely to create your editable transcript and worker profile. We do not store raw recordings unnecessarily.',
      consentCheck: 'I consent to microphone recording for transcript generation.',
      tapAndSpeak: 'Tap and speak',
      recording: 'Recording in progress',
      startRecording: 'Start Recording',
      stopRecording: 'Stop Recording',
      reRecord: 'Re-record',
      uploadAudio: 'Upload Audio',
      transcriptLabel: 'Editable transcript',
      transcriptPlaceholder: 'Your spoken words will appear here, or type your work details manually.',
      manualHint: 'No microphone? Type or load a sample transcript below.',
      generateProfile: 'Generate Profile',
      generating: 'Extracting profile...',
      findJobsBtn: 'Find Jobs for Me',
      examplesHeading: 'Multilingual demo transcript examples',
      activeProviderLabel: 'Active speech provider',
    },
    jobs: {
      title: 'Jobs for You',
      subtitle: 'Ranked dynamically using semantic similarity, experience compatibility, and wage compatibility.',
      topMatches: 'Top 5 Recommended',
      browseAll: 'Browse All Jobs',
      listen: 'Listen',
      viewDetails: 'Details',
      applyNow: 'Apply Now',
      applied: 'Applied',
      saveJob: 'Save',
      saved: 'Saved',
      whyMatch: 'Why This Match?',
      vacancies: 'vacancies',
      perMonth: '/month',
      experience: 'Experience',
      years: 'yrs',
      fresher: 'Fresher ok',
      distance: 'km away',
      noMatches: 'No jobs match your current filters.',
      rankingFormulaNote: 'Ranking score uses R = 0.40S + 0.20E + 0.00L + 0.40W. It is a ranking score, not a hiring probability.',
    },
    common: {
      loading: 'Loading...',
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      close: 'Close',
      demoMode: 'Demo Mode',
      liveMode: 'Live Mode',
      installApp: 'Install App',
      offlineNotice: 'You are offline. Cached interface resources remain available.',
      syntheticLabel: 'Synthetic demonstration data',
      notEvaluated: 'Not evaluated',
    },
    statuses: {
      Applied: 'Applied',
      'Under Review': 'Under Review',
      Shortlisted: 'Shortlisted',
      'Interview Scheduled': 'Interview Scheduled',
      Selected: 'Selected',
      Rejected: 'Rejected',
    },
  },
  hi: {
    brand: 'काम साथी',
    tagline: 'बोलकर काम खोजें',
    nav: {
      home: 'होम',
      jobs: 'काम खोजें',
      hire: 'कर्मचारी खोजें',
      howItWorks: 'कैसे काम करता है',
      evaluation: 'मूल्यांकन',
      about: 'परिचय',
      contact: 'संपर्क',
      login: 'लॉगिन',
      dashboard: 'डैशबोर्ड',
      logout: 'लॉगआउट',
      mic: 'बोलें',
      applications: 'आवेदन',
      profile: 'प्रोफ़ाइल',
    },
    hero: {
      eyebrow: 'वॉयस-फर्स्ट बहुभाषी रोजगार मंच',
      title: 'बोलकर काम खोजें।',
      subtitle:
        'अपनी भाषा में बोलें। AI-आधारित बहुभाषी मैचिंग से अपने लिए सही काम खोजें।',
      ctaWorker: 'काम खोजें',
      ctaEmployer: 'कर्मचारी रखें',
      secondaryLink: 'कैसे काम करता है देखें',
    },
    steps: {
      language: 'भाषा',
      profile: 'प्रोफ़ाइल',
      jobs: 'नौकरियाँ',
    },
    languagePage: {
      title: 'अपनी भाषा चुनें',
      subtitle: 'सभी बटन, निर्देश और नौकरी विवरण आपकी चुनी हुई भाषा में दिखाई देंगे।',
      spokenHint: 'अपनी भाषा में निर्देश सुनने के लिए सुनें बटन दबाएँ।',
      listenBtn: 'सुनें',
      continueBtn: 'वॉयस प्रोफ़ाइल पर जाएँ',
    },
    voice: {
      title: 'अपने काम के बारे में बताएँ',
      subtitle: 'अपना पेशा, अनुभव के वर्ष, इलाका और अपेक्षित मासिक वेतन बोलकर बताएँ।',
      consentTitle: 'आवाज़ रिकॉर्डिंग सहमति',
      consentText: 'ऑडियो का उपयोग केवल आपकी लिखित प्रोफ़ाइल बनाने के लिए होता है। हम अनावश्यक रूप से रिकॉर्डिंग सेव नहीं करते।',
      consentCheck: 'मैं ट्रांसक्रिप्ट बनाने के लिए माइक्रोफोन रिकॉर्डिंग की सहमति देता/देती हूँ।',
      tapAndSpeak: 'टैप करें और बोलें',
      recording: 'रिकॉर्डिंग जारी है',
      startRecording: 'रिकॉर्डिंग शुरू करें',
      stopRecording: 'रिकॉर्डिंग रोकें',
      reRecord: 'दोबारा रिकॉर्ड करें',
      uploadAudio: 'ऑडियो अपलोड करें',
      transcriptLabel: 'संपादनीय ट्रांसक्रिप्ट',
      transcriptPlaceholder: 'आपकी बोली हुई बात यहाँ दिखेगी, या सीधे टाइप करें।',
      manualHint: 'माइक नहीं है? नीचे टाइप करें या उदाहरण लोड करें।',
      generateProfile: 'प्रोफ़ाइल बनाएँ',
      generating: 'प्रोफ़ाइल तैयार हो रही है...',
      findJobsBtn: 'मेरे लिए काम खोजें',
      examplesHeading: 'बहुभाषी डेमो ट्रांसक्रिप्ट उदाहरण',
      activeProviderLabel: 'सक्रिय स्पीच प्रदाता',
    },
    jobs: {
      title: 'आपके लिए नौकरियाँ',
      subtitle: 'अर्थ समानता, अनुभव और वेतन अनुकूलता के आधार पर रैंक की गई नौकरियाँ।',
      topMatches: 'शीर्ष 5 सुझाव',
      browseAll: 'सभी नौकरियाँ देखें',
      listen: 'सुनें',
      viewDetails: 'विवरण',
      applyNow: 'आवेदन करें',
      applied: 'आवेदन किया',
      saveJob: 'सहेजें',
      saved: 'सहेजा गया',
      whyMatch: 'यह मैच क्यों?',
      vacancies: 'पद',
      perMonth: '/महीना',
      experience: 'अनुभव',
      years: 'साल',
      fresher: 'नए भी आवेदन करें',
      distance: 'किमी दूर',
      noMatches: 'आपके फ़िल्टर के अनुसार कोई नौकरी नहीं मिली।',
      rankingFormulaNote: 'रैंकिंग स्कोर सूत्र: R = 0.40S + 0.20E + 0.00L + 0.40W। यह नियुक्ति की संभावना नहीं है।',
    },
    common: {
      loading: 'लोड हो रहा है...',
      save: 'सहेजें',
      cancel: 'रद्द करें',
      delete: 'हटाएँ',
      edit: 'बदलें',
      close: 'बंद करें',
      demoMode: 'डेमो मोड',
      liveMode: 'लाइव मोड',
      installApp: 'ऐप इंस्टॉल करें',
      offlineNotice: 'आप ऑफ़लाइन हैं। कैश किए गए पेज उपलब्ध हैं।',
      syntheticLabel: 'सिंथेटिक डेमो डेटा',
      notEvaluated: 'मूल्यांकित नहीं',
    },
    statuses: {
      Applied: 'आवेदन किया',
      'Under Review': 'समीक्षाधीन',
      Shortlisted: 'शॉर्टलिस्ट',
      'Interview Scheduled': 'साक्षात्कार तय',
      Selected: 'चयनित',
      Rejected: 'अस्वीकृत',
    },
  },
  te: {
    brand: 'కామ్ సాథీ',
    tagline: 'మాట్లాడుతూ పని కనుగొనండి',
    nav: {
      home: 'హోమ్',
      jobs: 'పనులు చూడండి',
      hire: 'కార్మికులను నియమించండి',
      howItWorks: 'ఇది ఎలా పనిచేస్తుంది',
      evaluation: 'మూల్యాంకనం',
      about: 'గురించి',
      contact: 'సంప్రదించండి',
      login: 'సైన్ ఇన్',
      dashboard: 'డ్యాష్‌బోర్డ్',
      logout: 'సైన్ అవుట్',
      mic: 'మాట్లాడండి',
      applications: 'దరఖాస్తులు',
      profile: 'ప్రొఫైల్',
    },
    hero: {
      eyebrow: 'వాయిస్-ఫస్ట్ బహుభాషా ఉపాధి వేదిక',
      title: 'మాట్లాడుతూ పని కనుగొనండి.',
      subtitle:
        'మీ భాషలో మాట్లాడండి. AI-ఆధారిత బహుభాషా మ్యాచింగ్‌తో మీకు సరిపోయే పనిని కనుగొనండి.',
      ctaWorker: 'పని కనుగొనండి',
      ctaEmployer: 'కార్మికులను నియమించండి',
      secondaryLink: 'ఇది ఎలా పనిచేస్తుందో చూడండి',
    },
    steps: {
      language: 'భాష',
      profile: 'ప్రొఫైల్',
      jobs: 'ఉద్యోగాలు',
    },
    languagePage: {
      title: 'మీ భాషను ఎంచుకోండి',
      subtitle: 'అన్ని బటన్లు, సూచనలు మరియు ఉద్యోగ వివరాలు మీ భాషలో కనిపిస్తాయి.',
      spokenHint: 'మీ భాషలో సూచనలను వినడానికి వినండి బటన్ నొక్కండి.',
      listenBtn: 'వినండి',
      continueBtn: 'వాయిస్ ప్రొఫైల్‌కు వెళ్లండి',
    },
    voice: {
      title: 'మీ పని గురించి చెప్పండి',
      subtitle: 'మీ వృత్తి, అనుభవం, ప్రాంతం మరియు ఆశించే నెలవారీ జీతం గురించి మాట్లాడండి.',
      consentTitle: 'వాయిస్ రికార్డింగ్ అనుమతి',
      consentText: 'మీ ట్రాన్స్‌క్రిప్ట్ మరియు ప్రొఫైల్ రూపొందించడానికి మాత్రమే ఆడియో ఉపయోగించబడుతుంది.',
      consentCheck: 'ట్రాన్స్‌క్రిప్ట్ కోసం మైక్రోఫోన్ రికార్డింగ్‌కు నేను అంగీకరిస్తున్నాను.',
      tapAndSpeak: 'నొక్కి మాట్లాడండి',
      recording: 'రికార్డింగ్ జరుగుతోంది',
      startRecording: 'రికార్డింగ్ ప్రారంభించండి',
      stopRecording: 'రికార్డింగ్ ఆపండి',
      reRecord: 'మళ్లీ రికార్డ్ చేయండి',
      uploadAudio: 'ఆడియో అప్‌లోడ్',
      transcriptLabel: 'సవరించదగిన ట్రాన్స్‌క్రిప్ట్',
      transcriptPlaceholder: 'మీరు మాట్లాడినది ఇక్కడ కనిపిస్తుంది లేదా టైప్ చేయండి.',
      manualHint: 'మైక్రోఫోన్ లేదా? క్రింద టైప్ చేయండి లేదా నమూనా ఎంచుకోండి.',
      generateProfile: 'ప్రొఫైల్ రూపొందించండి',
      generating: 'ప్రొఫైల్ తయారవుతోంది...',
      findJobsBtn: 'నాకు పనులు చూపించు',
      examplesHeading: 'బహుభాషా డెమో ఉదాహరణలు',
      activeProviderLabel: 'ప్రస్తుత స్పీచ్ సర్వీస్',
    },
    jobs: {
      title: 'మీకు సరిపోయే ఉద్యోగాలు',
      subtitle: 'అర్థ సారూప్యత, అనుభవం మరియు జీత అనుకూలత ఆధారంగా ర్యాంక్ చేయబడింది.',
      topMatches: 'టాప్ 5 సిఫార్సులు',
      browseAll: 'అన్ని ఉద్యోగాలు',
      listen: 'వినండి',
      viewDetails: 'వివరాలు',
      applyNow: 'దరఖాస్తు చేయండి',
      applied: 'దరఖాస్తు చేశారు',
      saveJob: 'సేవ్',
      saved: 'సేవ్ చేయబడింది',
      whyMatch: 'ఇది ఎందుకు సరిపోతుంది?',
      vacancies: 'ఖాళీలు',
      perMonth: '/నెల',
      experience: 'అనుభవం',
      years: 'సంవత్సరాలు',
      fresher: 'ఫ్రెషర్ అర్హులు',
      distance: 'కి.మీ దూరం',
      noMatches: 'మీ ఫిల్టర్‌లకు సరిపోయే ఉద్యోగాలు లేవు.',
      rankingFormulaNote: 'ర్యాంకింగ్ సూత్రం: R = 0.40S + 0.20E + 0.00L + 0.40W. ఇది నియామక సంభావ్యత కాదు.',
    },
    common: {
      loading: 'లోడ్ అవుతోంది...',
      save: 'సేవ్',
      cancel: 'రద్దు',
      delete: 'తొలగించు',
      edit: 'సవరించు',
      close: 'మూసివేయండి',
      demoMode: 'డెమో మోడ్',
      liveMode: 'లైవ్ మోడ్',
      installApp: 'యాప్ ఇన్‌స్టాల్ చేయండి',
      offlineNotice: 'మీరు ఆఫ్‌లైన్‌లో ఉన్నారు. క్యాష్ చేయబడిన పేజీలు అందుబాటులో ఉన్నాయి.',
      syntheticLabel: 'సింథటిక్ డెమో డేటా',
      notEvaluated: 'మూల్యాంకనం కాలేదు',
    },
    statuses: {
      Applied: 'దరఖాస్తు చేశారు',
      'Under Review': 'పరిశీలనలో ఉంది',
      Shortlisted: 'షార్ట్‌లిస్ట్',
      'Interview Scheduled': 'ఇంటర్వ్యూ నిర్ణయించబడింది',
      Selected: 'ఎంపికయ్యారు',
      Rejected: 'తిరస్కరించబడింది',
    },
  },
};

export const SPOKEN_INSTRUCTIONS: Record<LanguageCode, string> = {
  en: 'Welcome to Kaam Saathi. Choose your language, tap the microphone button, and speak about your work, experience, location, and expected monthly salary.',
  hi: 'काम साथी में आपका स्वागत है। अपनी भाषा चुनें, माइक्रोफोन बटन दबाएँ और अपने काम, अनुभव, इलाके और वेतन के बारे में बोलें।',
  te: 'కామ్ సాథీకి స్వాగతం. మీ భాషను ఎంచుకోండి, మైక్రోఫోన్ బటన్ నొక్కి మీ పని, అనుభవం, ప్రాంతం మరియు జీతం గురించి మాట్లాడండి.',
};
