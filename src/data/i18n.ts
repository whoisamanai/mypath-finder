import type { FaqItem, Lang } from '../types/transit';
import { CITIES } from './cities';

export const UI_COPY: Record<
  Lang,
  {
    brandTitle: string;
    tabChat: string;
    tabRoutes: string;
    tabParcel: string;
    ask: string;
    clear: string;
    routesHeadPrefix: string;
    routesSub: string;
    faqHead: string;
    faqSub: string;
    faqSearchPh: string;
    noFaqMatch: string;
    voiceErr: string;
    listening: string;
    voiceReady: string;
    copy: string;
    copied: string;
    showFull: string;
    hideFull: string;
    forwardPill: string;
    reversePill: string;
    fullRoutePill: string;
    intercityPill: string;
    strictLoop: string;
    optLoop: string;
    connectingTitle: string;
    allRoutesTitle: string;
    allRoutesHint: string;
    directTitle: string;
    interchangeTitle: string;
    citySearchPh: string;
    noCityMatch: string;
    altCorridorLabel: string;
    smartSearching: string;
    aiTag: string;
    offlineBadge: string;
    installApp: string;
    installIOS: string;
    heroTitle: string;
    heroSubtitle: string;
    routesLabel: string;
    citiesLabel: string;
    retry: string;
    switchedCityPrefix: string;
  }
> = {
  en: {
    brandTitle: 'Travel Guide',
    tabChat: 'Chat',
    tabRoutes: 'Routes',
    tabParcel: 'Parcel',
    ask: 'Ask',
    clear: 'Clear chat',
    routesHeadPrefix: 'All routes in',
    routesSub: 'Bi-directional corridors with stop order, diversions, loop rules, fares, and timings.',
    faqHead: 'Frequently asked questions',
    faqSub: 'Search curated and route-specific answers across all 11 cities.',
    faqSearchPh: 'Filter FAQs (e.g. Bhopal, Route 6, fare, Sanchi)...',
    noFaqMatch: 'No matching FAQs found. Try another keyword.',
    voiceErr: 'Voice input is not supported in this browser.',
    listening: 'Listening — edit text if needed, then press Ask.',
    voiceReady: 'Captured — edit if needed and press Ask.',
    copy: 'Copy',
    copied: 'Copied',
    showFull: 'Show full route',
    hideFull: 'Hide extra stops',
    forwardPill: 'Forward',
    reversePill: 'Reverse / Return',
    fullRoutePill: 'Bi-directional corridor',
    intercityPill: 'Shortest intercity route',
    strictLoop: 'Strict return loop',
    optLoop: 'Optional loop',
    connectingTitle: 'Connecting routes through',
    allRoutesTitle: 'All routes in',
    allRoutesHint: 'Tip: Enter a route ID (e.g. Route 2) or From → To to open its vertical timeline.',
    directTitle: 'Direct routes found',
    interchangeTitle: 'Best route with interchange',
    citySearchPh: 'Search 11 cities (Gwalior, Shivpuri, Guna, Sagar, Bhopal...)',
    noCityMatch: 'No matching cities found.',
    altCorridorLabel: 'Alternate highway corridor available',
    smartSearching: 'Checking smart search for your question...',
    aiTag: 'Smart search',
    offlineBadge: 'Offline — using cached routes',
    installApp: 'Install',
    installIOS: 'Install on iOS',
    heroTitle: 'Where are you headed?',
    heroSubtitle: 'Instant bi-directional tempo, auto, and highway bus routes across 11 cities.',
    routesLabel: 'routes',
    citiesLabel: '11 cities',
    retry: 'Retry',
    switchedCityPrefix: 'Switched city map to',
  },
  hi: {
    brandTitle: 'ट्रैवल गाइड',
    tabChat: 'चैट',
    tabRoutes: 'रूट्स',
    tabParcel: 'पार्सल',
    ask: 'पूछें',
    clear: 'चैट साफ़ करें',
    routesHeadPrefix: 'सभी रूट्स —',
    routesSub: 'बाइ-डायरेक्शनल कॉरिडोर, सटीक स्टॉप क्रम, डायवर्ज़न, लूप नियम, किराया और टाइमिंग।',
    faqHead: 'अक्सर पूछे जाने वाले सवाल',
    faqSub: 'सभी 11 शहरों के रूट और किराए से जुड़े त्वरित उत्तर खोजें।',
    faqSearchPh: 'FAQs खोजें (जैसे भोपाल, रूट 6, किराया, साँची)...',
    noFaqMatch: 'कोई मिलता-जुलता सवाल नहीं मिला। दूसरा शब्द लिखें।',
    voiceErr: 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है।',
    listening: 'सुन रहा हूँ — ज़रूरत हो तो सुधारें, फिर पूछें दबाएँ।',
    voiceReady: 'टेक्स्ट भर गया है — सुधार कर पूछें दबाएँ।',
    copy: 'कॉपी',
    copied: 'कॉपी हो गया',
    showFull: 'पूरा रूट दिखाएँ',
    hideFull: 'बाकी स्टॉप छुपाएँ',
    forwardPill: 'सीधा रूट',
    reversePill: 'रिवर्स / रिटर्न',
    fullRoutePill: 'बाइ-डायरेक्शनल कॉरिडोर',
    intercityPill: 'सबसे छोटा इंटरसिटी रूट',
    strictLoop: 'स्ट्रिक्ट रिटर्न लूप',
    optLoop: 'ऑप्शनल लूप',
    connectingTitle: 'यहाँ से गुजरने वाले रूट्स',
    allRoutesTitle: 'सभी रूट्स —',
    allRoutesHint: 'टिप: किसी रूट की टाइमलाइन देखने के लिए रूट नंबर (जैसे रूट 2) या कहाँ से कहाँ जाना है लिखें।',
    directTitle: 'सीधे रूट्स मिले',
    interchangeTitle: 'इंटरचेंज के साथ सबसे अच्छा रूट',
    citySearchPh: '11 शहर खोजें (ग्वालियर, शिवपुरी, गुना, सागर, भोपाल...)',
    noCityMatch: 'कोई शहर नहीं मिला।',
    altCorridorLabel: 'वैकल्पिक हाईवे मार्ग भी उपलब्ध',
    smartSearching: 'स्मार्ट सर्च से आपका सवाल समझा जा रहा है...',
    aiTag: 'स्मार्ट सर्च',
    offlineBadge: 'ऑफ़लाइन — कैश किए गए रूट्स उपयोग हो रहे हैं',
    installApp: 'इंस्टॉल',
    installIOS: 'iOS पर इंस्टॉल करें',
    heroTitle: 'कहाँ जाना है?',
    heroSubtitle: '11 शहरों में बाइ-डायरेक्शनल टेम्पो, ऑटो और हाईवे बस रूट्स की तुरंत जानकारी।',
    routesLabel: 'रूट्स',
    citiesLabel: '11 शहर',
    retry: 'फिर से कोशिश करें',
    switchedCityPrefix: 'मैप बदला गया:',
  },
};

export const MORAR_LOOP_TEXT: Record<Lang, string> = {
  en: 'Morar Loop (Baradari Morar → Civil Hospital → 7 No. → MH → Baradari Morar)',
  hi: 'मुरार लूप (बारादरी मुरार → सिविल हॉस्पिटल → 7 नं. → MH → बारादरी मुरार)',
};

export const PHOOLBAGH_WARN: Record<Lang, string> = {
  en: 'Diversion: Due to construction at Phoolbagh, Routes 8 & 2 currently pass via Baija Tal / Gwalior Zoo between Padav and Nadi Gate.',
  hi: 'डायवर्ज़न: फूल बाग कंस्ट्रक्शन के कारण अभी रूट 8 व रूट 2 पड़ाव और नदी गेट के बीच बैजा ताल / ग्वालियर ज़ू की साइड से जाते हैं।',
};

export const TIGRA_TIP: Record<Lang, string> = {
  en: 'Last mile to Tigra Dam: Reach Girwai Naka / Gol Pahadiya first, then take a sharing or private auto to Tigra Dam.',
  hi: 'तिघरा डैम आखिरी हिस्सा: पहले गिरवाई नाका / गोल पहाड़िया पहुँचें, वहाँ से शेयरिंग या प्राइवेट ऑटो से तिघरा डैम जाएँ।',
};

export const CANCER_TIP: Record<Lang, string> = {
  en: 'Cancer Pahadi tip: Reach Jayarogya (JA) / GRMC via R-9 or R-113. Take a left and sharing auto up the hill for Cancer Hospital & Mandhare Ki Mata Mandir.',
  hi: 'कैंसर पहाड़ी टिप: R-9 या R-113 से जयारोग्य (JA) / GRMC पहुँचें। वहाँ से लेफ़्ट लेकर शेयरिंग ऑटो से कैंसर हॉस्पिटल व मांढरे की माता मंदिर जाएँ।',
};

export const GWL_HOSP_TIP: Record<Lang, string> = {
  en: 'Gwalior Civil Hospital (Aamkhoh): Located near Aamkhoh / Bus Stand on Routes 9 & 113. For Civil Hospital Morar, search "Morar Hospital" (Route 6).',
  hi: 'ग्वालियर सिविल हॉस्पिटल (आमखो): यह आमखो / बस स्टैंड के पास रूट 9 व 113 पर है। मुरार सिविल हॉस्पिटल के लिए "मुरार हॉस्पिटल" (रूट 6) खोजें।',
};

export const TL_TAGS: Record<Lang, Record<string, string>> = {
  en: {
    'Parshuram Chowk': 'R-9 turns to Govindpuri',
    'High Court': 'Alkapuri / New High Court',
    'Jayarogya Hospital': 'GRMC · Left auto to Cancer Pahadi & Mandhare Ki Mata',
    'Aamkhoh': 'Near Gwalior Civil Hospital & Ayurvedic College',
    'Civil Hospital Morar': 'Morar Hospital (R-6)',
    'Phoolbagh': 'Diversion via Baija Tal / Zoo',
    'Gol Pahadiya': 'Girwai Naka · Auto to Tigra Dam',
    'Gola Ka Mandir': 'Near Sun Temple',
    'Kilagate': 'Gwalior Fort & Koteshwar',
    'Pitambara Peeth': 'Famous Shakti Peeth (8 min from Bus Stand)',
    'Sonagiri Turn': 'Sharing auto to Sonagiri Jain Temples',
    'Bateshwar Temples': 'Historic temple cluster near Padavali & Mitawali',
    'Orchha Railway Station': 'Sharing autos to Ram Raja Temple (~15 min) & Jhansi',
    'Orchha Ram Raja Temple': 'Heart of Orchha · Walkable to Jahangir Mahal',
    'Elite Chauraha': 'Central junction of Jhansi city',
    'Jhansi Fort (Rani Mahal)': 'Historic Rani Lakshmibai Fort',
    'Datia Bus Stand': 'Shortest interchange hub between Bhind & Jhansi',
    'Biaora (Rajgarh)': 'NH-46 / NH-52 major highway junction',
    'Sanchi Stupa': 'UNESCO World Heritage Buddhist Monument',
    'AIIMS Bhopal': 'Major medical hub on East Bhopal corridor',
    'Ater Fort (Chambal Ghat)': 'Historic fort overlooking Chambal ravines',
  },
  hi: {
    'Parshuram Chowk': 'यहाँ से R-9 गोविंदपुरी मुड़ता है',
    'High Court': 'अलकापुरी / न्यू हाई कोर्ट',
    'Jayarogya Hospital': 'GRMC · लेफ़्ट ऑटो से कैंसर पहाड़ी व मांढरे की माता',
    'Aamkhoh': 'ग्वालियर सिविल हॉस्पिटल व आयुर्वेदिक कॉलेज के पास',
    'Civil Hospital Morar': 'मुरार हॉस्पिटल (R-6)',
    'Phoolbagh': 'बैजा ताल / ज़ू साइड डायवर्ज़न',
    'Gol Pahadiya': 'गिरवाई नाका · तिघरा डैम ऑटो',
    'Gola Ka Mandir': 'सन टेंपल के पास',
    'Kilagate': 'ग्वालियर फोर्ट व कोटेश्वर',
    'Pitambara Peeth': 'प्रसिद्ध शक्तिपीठ (बस स्टैंड से ~8 मिनट)',
    'Sonagiri Turn': 'सोनगिरि जैन मंदिरों के लिए शेयरिंग ऑटो',
    'Bateshwar Temples': 'पडावली व मितावली के पास ऐतिहासिक मंदिर समूह',
    'Orchha Railway Station': 'राम राजा मंदिर (~15 मिनट) व झाँसी के लिए शेयरिंग ऑटो',
    'Orchha Ram Raja Temple': 'ओरछा का मुख्य मंदिर · जहांगीर महल पास में',
    'Elite Chauraha': 'झाँसी शहर का मुख्य चौराहा',
    'Jhansi Fort (Rani Mahal)': 'ऐतिहासिक रानी लक्ष्मीबाई किला',
    'Datia Bus Stand': 'भिंड और झाँसी के बीच सबसे छोटा इंटरचेंज हब',
    'Biaora (Rajgarh)': 'NH-46 / NH-52 प्रमुख हाईवे जंक्शन',
    'Sanchi Stupa': 'यूनेस्को विश्व धरोहर बौद्ध स्तूप',
    'AIIMS Bhopal': 'पूर्वी भोपाल कॉरिडोर का प्रमुख चिकित्सा केंद्र',
    'Ater Fort (Chambal Ghat)': 'चंबल नदी के किनारे ऐतिहासिक किला',
  },
};

export const FALLBACK_LINES: Record<Lang, string[]> = {
  hi: [
    'यह स्टॉप या रूट नहीं मिल पाया — कृपया सही नाम लिखें, जैसे "ग्वालियर से भोपाल" या "रूट 6"।',
    'अभी इस नाम से कोई कॉरिडोर नहीं मिला। शहर बदलकर या पास का प्रमुख चौराहा लिखकर दोबारा खोजें।',
  ],
  en: [
    'Could not match that stop or route. Try a route ID (e.g. Route 6) or a trip like "Gwalior to Bhopal".',
    'No matching corridor found yet. Try naming a nearby major stop or switching cities above.',
  ],
};

export const CURATED_FAQS: FaqItem[] = [
  {
    qEn: 'What are the two main highway corridors from Gwalior to Bhopal?',
    aEn: '1) NH-46 Corridor via Shivpuri, Guna, and Biaora (~6 hr 45 min). 2) NH-44 / NH-146 Bundelkhand–Sagar Corridor via Datia, Jhansi, Sagar, and Vidisha (~8 hr 10 min).',
    qHi: 'ग्वालियर से भोपाल जाने के दो मुख्य हाईवे मार्ग कौन-से हैं?',
    aHi: '1) NH-46 मार्ग: शिवपुरी, गुना और ब्यावरा होते हुए (~6 घंटे 45 मिनट)। 2) NH-44 / NH-146 मार्ग: दतिया, झाँसी, सागर और विदिशा होते हुए (~8 घंटे 10 मिनट)।',
  },
  {
    qEn: 'How many tempo routes are documented in Gwalior?',
    aEn: 'There are 11 documented corridors in Gwalior: R-1, R-2, R-4, R-5, R-6, R-8, R-9, R-113, R-17, R-24, and the Bahodapur Link.',
    qHi: 'ग्वालियर में कुल कितने टेम्पो रूट्स हैं?',
    aHi: 'ग्वालियर में कुल 11 प्रमुख कॉरिडोर हैं: R-1, R-2, R-4, R-5, R-6, R-8, R-9, R-113, R-17, R-24 और बहोड़ापुर लिंक।',
  },
  {
    qEn: 'What is the shortest route from Bhind to Jhansi?',
    aEn: 'Take the direct highway bus from Bhind via Lahar and Bhander to Datia (~115 min), then connect via NH-44 bus or MEMU train from Datia to Jhansi (~45 min).',
    qHi: 'भिंड से झाँसी जाने का सबसे छोटा रास्ता कौन-सा है?',
    aHi: 'भिंड से लहार और भांडेर होते हुए दतिया (~115 मिनट) जाएँ, और वहाँ से NH-44 बस या मेमू ट्रेन से झाँसी (~45 मिनट) पहुँचें।',
  },
  {
    qEn: 'How do I travel from Sagar to Bhopal by road?',
    aEn: 'Take a direct NH-146 bus from Sagar Bus Stand via Rahatgarh, Gyaraspur, Vidisha, and Raisen to Bhopal ISBT/Nadra (~175 minutes).',
    qHi: 'सागर से भोपाल सड़क मार्ग से कैसे जाएँ?',
    aHi: 'सागर बस स्टैंड से राहतगढ़, ग्यारसपुर, विदिशा और रायसेन होते हुए भोपाल ISBT/नादरा के लिए सीधी NH-146 बसें चलती हैं (~175 मिनट)।',
  },
  {
    qEn: 'How to visit Sanchi Stupa from Vidisha or Bhopal?',
    aEn: 'Sanchi Stupa is 22 minutes from Vidisha by auto/bus and ~50 minutes from Bhopal on the Vidisha highway.',
    qHi: 'विदिशा या भोपाल से साँची स्तूप कैसे जाएँ?',
    aHi: 'साँची स्तूप विदिशा से ऑटो/बस द्वारा ~22 मिनट और भोपाल से विदिशा हाईवे पर ~50 मिनट की दूरी पर है।',
  },
  {
    qEn: 'How do I travel from Jhansi Railway Station to Orchha Ram Raja Temple?',
    aEn: 'Frequent sharing autos and tempos run from Jhansi Railway Station (VGLJ) and Bus Stand via Orchha Railway Station to Ram Raja Temple in ~48 minutes (₹25–₹40).',
    qHi: 'झाँसी रेलवे स्टेशन से ओरछा राम राजा मंदिर कैसे जाएँ?',
    aHi: 'झाँसी स्टेशन (VGLJ) और बस स्टैंड से ओरछा रेलवे स्टेशन होते हुए राम राजा मंदिर के लिए हर 5–10 मिनट में शेयरिंग ऑटो व टेम्पो मिलते हैं (~48 मिनट)।',
  },
];

export const ALL_FAQS: FaqItem[] = (() => {
  const list: FaqItem[] = [...CURATED_FAQS];
  Object.values(CITIES).forEach((c) => {
    c.routes.forEach((r) => {
      const first = r.stops[0];
      const last = r.stops[r.stops.length - 1];
      const mid = r.stops[Math.floor(r.stops.length / 2)];
      const totalTime = r.mins[r.mins.length - 1] || 20;

      list.push({
        cityKey: c.key,
        qEn: `[${c.nameEn}] Which tempo/bus goes from ${first} to ${last}?`,
        aEn: `Take ${r.id} (${r.name}) in ${c.nameEn}. Travel time is ~${totalTime} min, frequency is ${r.freq}, and typical fare is ${r.fare}.`,
        qHi: `[${c.nameHi}] ${first} से ${last} के लिए कौन-सा रूट चलता है?`,
        aHi: `${c.nameHi} में ${r.id} (${r.name}) लें। कुल समय लगभग ${totalTime} मिनट, फ्रीक्वेंसी ${r.freq} और किराया ${r.fare} है।`,
      });

      list.push({
        cityKey: c.key,
        qEn: `[${c.nameEn}] Can I travel in reverse from ${last} back to ${first} on ${r.id}?`,
        aEn: `Yes, ${r.id} (${r.name}) is bi-directional and operates both ways between ${first} and ${last} from ${r.timing}.`,
        qHi: `[${c.nameHi}] क्या ${r.id} पर ${last} से वापस ${first} आ सकते हैं?`,
        aHi: `हाँ, ${r.id} (${r.name}) बाइ-डायरेक्शनल है और ${r.timing} तक दोनों दिशाओं में चलता है।`,
      });

      if (mid && mid !== first && mid !== last) {
        list.push({
          cityKey: c.key,
          qEn: `[${c.nameEn}] Does ${r.id} stop at ${mid}?`,
          aEn: `Yes, ${mid} is an official stop on ${r.id} (${r.name}) between ${first} and ${last}.`,
          qHi: `[${c.nameHi}] क्या ${r.id} का स्टॉप ${mid} पर है?`,
          aHi: `हाँ, ${first} और ${last} के बीच ${mid} पर ${r.id} (${r.name}) का स्टॉप है।`,
        });
      }
    });
  });
  return list;
})();
