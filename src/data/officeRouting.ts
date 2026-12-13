import { DocType, LanguageCode } from '../types';

export interface RequiredFieldSpec {
  key: string;
  label: string;
  labelPattern: RegExp;
  questions: Record<LanguageCode, string>;
}

export interface OnlinePortalSpec {
  name: string;
  url: string;
}

export interface OfficeRoutingRule {
  docType: DocType;
  label: string;
  officeTitle: string;
  officeReason: string;
  typicalPlace: string;
  onlinePortal?: OnlinePortalSpec;
  onlineNote: string;
  keywords: RegExp;
  requiredFields: RequiredFieldSpec[];
}

const COMMON_NAME_FIELD: RequiredFieldSpec = {
  key: 'name',
  label: 'Name',
  labelPattern: /^(applicant\s*)?(full\s*)?(name|citizen|petitioner|नाम|नाव|ಹೆಸರು|പേര്|નામ|ਨਾਂ|ନାମ|নাম|نام)$/i,
  questions: {
    hi: 'कृपया अपना पूरा नाम बताइए।',
    en: 'Could you please tell me your full name?',
    ta: 'உங்கள் முழுப் பெயரைச் சொல்ல முடியுமா?',
    bn: 'দয়া করে আপনার পুরো নাম বলুন।',
    te: 'దయచేసి మీ పూర్తి పేరు చెప్పండి.',
    mr: 'कृपया तुमचे पूर्ण नाव सांगा.',
    kn: 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರನ್ನು ಹೇಳಿ.',
    ml: 'ദയവായി നിങ്ങളുടെ മുഴുവൻ പേര് പറയാമോ?',
    gu: 'કૃપા કરીને તમારું પૂરું નામ જણાવો.',
    pa: 'ਕਿਰਪਾ ਕਰਕੇ ਆਪਣਾ ਪੂਰਾ ਨਾਮ ਦੱਸੋ।',
    or: 'ଦୟାକରି ଆପଣଙ୍କ ପୂରା ନାମ କୁହନ୍ତୁ।',
    as: 'অনুগ্ৰহ কৰি আপোনাৰ সম্পূৰ্ণ নাম কওক।',
    ur: 'براہِ کرم اپنا پورا نام بتائیے۔',
  },
};

const COMMON_LOCATION_FIELD: RequiredFieldSpec = {
  key: 'location',
  label: 'Location (Village/District)',
  labelPattern: /^(location|village|ward|block|taluk|taluka|tehsil|mandal|sub-?division|district|address|city|town|place|गाँव|ग्राम|जिला|ज़िला|जिल्हा|ब्लॉक|तहसील|तालुका|प्रखंड|पता|கிராமம்|ஊர்|வார்டு|வட்டம்|தாலுகா|மாவட்டம்|మండలం|జిల్లా|গ্রাম|জেলা|ಗ್ರಾಮ|ತಾಲೂಕು|ಜಿಲ್ಲೆ|വില്ലേജ്|താലൂക്ക്|ജില്ല|ગામ|તાલુકો|જિલ્લો|ਪਿੰਡ|ਤਹਿਸੀਲ|ਜ਼ਿਲ੍ਹਾ|ଗାଁ|ବ୍ଲକ|ଜିଲ୍ଲା|গাঁও|জিলা|گاؤں|تحصیل|ضلع)/i,
  questions: {
    hi: 'आप किस गाँव या वार्ड, ब्लॉक और ज़िले से बोल रहे हैं?',
    en: 'Which village or ward, block, and district are you from?',
    ta: 'நீங்கள் எந்த கிராமம் அல்லது வார்டு, வட்டம் மற்றும் மாவட்டத்தைச் சேர்ந்தவர்?',
    bn: 'আপনি কোন গ্রাম বা ওয়ার্ড, ব্লক ও জেলা থেকে বলছেন?',
    te: 'మీరు ఏ గ్రామం లేదా వార్డు, మండలం మరియు జిల్లా నుండి మాట్లాడుతున్నారు?',
    mr: 'तुम्ही कोणत्या गाव किंवा वॉर्ड, तालुका आणि जिल्ह्यातून बोलत आहात?',
    kn: 'ನೀವು ಯಾವ ಗ್ರಾಮ ಅಥವಾ ವಾರ್ಡ್, ತಾಲೂಕು ಮತ್ತು ಜಿಲ್ಲೆಯಿಂದ ಮಾತನಾಡುತ್ತಿದ್ದೀರಿ?',
    ml: 'നിങ്ങൾ ഏത് ഗ്രാമം അല്ലെങ്കിൽ വാർഡ്, താലൂക്ക്, ജില്ലയിൽ നിന്നാണ്?',
    gu: 'તમે કયા ગામ કે વોર્ડ, તાલુકા અને જિલ્લામાંથી બોલો છો?',
    pa: 'ਤੁਸੀਂ ਕਿਸ ਪਿੰਡ ਜਾਂ ਵਾਰਡ, ਬਲਾਕ ਅਤੇ ਜ਼ਿਲ੍ਹੇ ਤੋਂ ਬੋਲ ਰਹੇ ਹੋ?',
    or: 'ଆପଣ କେଉଁ ଗାଁ ବା ୱାର୍ଡ, ବ୍ଲକ ଏବଂ ଜିଲ୍ଲାରୁ କହୁଛନ୍ତି?',
    as: 'আপুনি কোন গাঁও বা ৱাৰ্ড, ব্লক আৰু জিলাৰ পৰা কৈছে?',
    ur: 'آپ کس گاؤں یا وارڈ، بلاک اور ضلع سے بول رہے ہیں؟',
  },
};

const COMMON_ISSUE_FIELD: RequiredFieldSpec = {
  key: 'issue',
  label: 'Problem Details',
  labelPattern: /^(issue|problem|grievance|complaint|subject|matter|details|समस्या|समस्ये|பிரச்சனை|সমস্যা|సమస్య|अडचण|ಸಮಸ್ಯೆ|പ്രശ്നം|સમસ્યા|ਸਮੱਸਿਆ|ସମସ୍ୟା|مسئلہ)/i,
  questions: {
    hi: 'कृपया संक्षेप में बताइए कि क्या समस्या हुई है और आप क्या सहायता चाहते हैं?',
    en: 'Could you briefly describe what happened and what help you need?',
    ta: 'என்ன பிரச்சனை நடந்தது மற்றும் என்ன உதவி தேவை என்பதைச் சுருக்கமாகச் சொல்லுங்கள்.',
    bn: 'কী সমস্যা হয়েছে এবং আপনি কী সাহায্য চান তা সংক্ষেপে বলুন।',
    te: 'ఏమి సమస్య జరిగిందో మరియు మీకు ఏ సహాయం కావాలో సంక్షిప్తంగా చెప్పండి.',
    mr: 'नेमकी काय समस्या झाली आहे आणि तुम्हाला काय मदत हवी आहे ते थोडक्यात सांगा.',
    kn: 'ಏನು ಸಮಸ್ಯೆ ಆಗಿದೆ ಮತ್ತು ನಿಮಗೆ ಯಾವ ಸಹಾಯ ಬೇಕು ಎಂಬುದನ್ನು ಸಂಕ್ಷಿಪ್ತವಾಗಿ ಹೇಳಿ.',
    ml: 'എന്താണ് പ്രശ്നം എന്നും എന്ത് സഹായമാണ് വേണ്ടതെന്നും ചുരുക്കി പറയാമോ?',
    gu: 'શું સમસ્યા થઈ છે અને તમને કઈ મદદ જોઈએ છે તે ટૂંકમાં જણાવો.',
    pa: 'ਕਿਰਪਾ ਕਰਕੇ ਸੰਖੇਪ ਵਿੱਚ ਦੱਸੋ ਕਿ ਕੀ ਸਮੱਸਿਆ ਹੋਈ ਹੈ ਅਤੇ ਤੁਹਾਨੂੰ ਕੀ ਮਦਦ ਚਾਹੀਦੀ ਹੈ?',
    or: 'କଣ ଅସୁବିଧା ହୋଇଛି ଏବଂ ଆପଣ କି ସାହାଯ୍ୟ ଚାହୁଁଛନ୍ତି ସଂକ୍ଷେପରେ କୁହନ୍ତୁ।',
    as: 'কি সমস্যা হৈছে আৰু আপোনাক কি সহায় লাগে চমুকৈ কওক।',
    ur: 'براہِ کرم مختصر بتائیے کہ کیا مسئلہ ہوا ہے اور آپ کو کیا مدد چاہیے؟',
  },
};

export const OFFICE_ROUTING_TABLE: Record<DocType, OfficeRoutingRule> = {
  pension_complaint: {
    docType: 'pension_complaint',
    label: 'Pension Complaint',
    officeTitle: 'District Social Welfare Officer',
    officeReason:
      'Old-age, widow, and disability social security pensions are verified and released by the District Social Welfare Officer.',
    typicalPlace: 'District Collectorate / Social Welfare Office / Block Office',
    onlinePortal: {
      name: 'CPGRAMS Public Grievance Portal',
      url: 'https://pgportal.gov.in/',
    },
    onlineNote:
      'Pension complaints can also be submitted online via CPGRAMS or through your state pension portal / nearest Common Service Centre (CSC).',
    keywords: /pension|पेंशन|वृद्धावस्था|विधवा|widow\s+pension|old[\s-]*age|divyang|दिव्यांग|पेन्शन|ओய்வூதியம்|ஓய்வூதியம்|முதியோர்|விதவை|পেনশন|పెన్షన్|ಪಿಂಚಣಿ|ಪೆನ್ಶನ್|ವೃದ್ಧಾಪ್ಯ|ವಿಧವಾ|പെൻഷൻ|വാർദ്ധക്യ|પેન્શન|વૃદ્ધાવસ્થા|ਪੈਨਸ਼ਨ|ਬੁਢਾਪਾ|ପେନସନ|ଭତ୍ତା|পেন্সন|পেনচন|پینشن|پنشن|بیوہ/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'pension_id',
        label: 'Pension ID',
        labelPattern: /pension\s*id|ppo|scheme\s*id|beneficiary\s*id|पेंशन\s*आईडी/i,
        questions: {
          hi: 'आपका पेंशन आईडी नंबर क्या है?',
          en: 'What is your Pension ID number?',
          ta: 'உங்கள் ஓய்வூதிய அடையாள எண் (Pension ID) என்ன?',
          bn: 'আপনার পেনশন আইডি নম্বর কী?',
          te: 'మీ పెన్షన్ ఐడి నంబర్ ఏమిటి?',
          mr: 'तुमचा पेन्शन आयडी क्रमांक काय आहे?',
          kn: 'ನಿಮ್ಮ ಪಿಂಚಣಿ ಐಡಿ ಸಂಖ್ಯೆ ಏನು?',
          ml: 'നിങ്ങളുടെ പെൻഷൻ ഐഡി നമ്പർ എന്താണ്?',
          gu: 'તમારો પેન્શન આઈડી નંબર શું છે?',
          pa: 'ਤੁਹਾਡਾ ਪੈਨਸ਼ਨ ਆਈਡੀ ਨੰਬਰ ਕੀ ਹੈ?',
          or: 'ଆପଣଙ୍କ ପେନସନ ଆଇଡି ନମ୍ବର କଣ?',
          as: 'আপোনাৰ পেন্সন আইডি নম্বৰ কি?',
          ur: 'آپ کا پنشن آئی ڈی نمبر کیا ہے؟',
        },
      },
      {
        key: 'last_paid',
        label: 'Last Paid Month',
        labelPattern: /last\s*paid|last\s*payment|since|stopped|month|duration|पिछली\s*बार|कब\s*से/i,
        questions: {
          hi: 'पिछली बार आपकी पेंशन किस महीने में आई थी?',
          en: 'Which month did you last receive your pension?',
          ta: 'கடைசியாக எந்த மாதத்தில் உங்கள் ஓய்வூதியம் வந்தது?',
          bn: 'শেষ কোন মাসে আপনি পেনশন পেয়েছিলেন?',
          te: 'చివరిసారిగా మీ పెన్షన్ ఏ నెలలో వచ్చింది?',
          mr: 'शेवटच्या वेळी तुमचे पेन्शन कोणत्या महिन्यात आले होते?',
          kn: 'ಕೊನೆಯ ಬಾರಿ ನಿಮ್ಮ ಪಿಂಚಣಿ ಯಾವ ತಿಂಗಳಲ್ಲಿ ಬಂದಿತ್ತು?',
          ml: 'അവസാനമായി ഏത് മാസത്തിലാണ് നിങ്ങൾക്ക് പെൻഷൻ ലഭിച്ചത്?',
          gu: 'છેલ્લે તમને પેન્શન કયા મહિનામાં મળ્યું હતું?',
          pa: 'ਆਖ਼ਰੀ ਵਾਰ ਤੁਹਾਡੀ ਪੈਨਸ਼ਨ ਕਿਸ ਮਹੀਨੇ ਆਈ ਸੀ?',
          or: 'ଶେଷ ଥର ଆପଣଙ୍କ ପେନସନ କେଉଁ ମାସରେ ଆସିଥିଲା?',
          as: 'শেষবাৰ আপোনাৰ পেন্সন কোন মাহত আহিছিল?',
          ur: 'آخری بار آپ کی پنشن کس مہینے میں آئی تھی؟',
        },
      },
    ],
  },

  rti_application: {
    docType: 'rti_application',
    label: 'RTI Application',
    officeTitle: 'Public Information Officer (PIO)',
    officeReason:
      'Applications under Section 6(1) of the RTI Act, 2005 must be addressed to the department Public Information Officer (PIO).',
    typicalPlace: 'PIO desk at the concerned department office (or Block / District office)',
    onlinePortal: {
      name: 'RTI Online Portal (Central Govt)',
      url: 'https://rtionline.gov.in/',
    },
    onlineNote:
      'Central Govt RTI requests can be filed on rtionline.gov.in; for state offices, use your state RTI portal or submit in person / by Speed Post with ₹10 fee.',
    keywords: /\brti\b|right to information|सूचना का अधिकार|आरटीआई|\bpio\b|information\s+under\s+section|ஆர்டிஐ|தகவல்\s+அறியும்|आरटीआय|আরটিআই|ఆర్టీఐ|ಆರ್‌ಟಿಐ|ಮಾಹಿತಿ\s*ಹಕ್ಕು|ആർടിഐ|വിവരാവകാശ|આરટીઆઈ|માહિતી\s*અધિકાર|ਆਰਟੀਆਈ|ਸੂਚਨਾ\s*ਦਾ\s*ਅਧਿਕਾਰ|ଆରଟିଆଇ|ସୂଚନା\s*ଅଧিকার|আৰটিআই|تھ|حقِ\s*معلومات|آر\s*ٹی\s*آئی/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'department',
        label: 'Department / Office',
        labelPattern: /department|office|ministry|panchayat|municipality|विभाग|कार्यालय/i,
        questions: {
          hi: 'आप किस सरकारी विभाग या कार्यालय से जानकारी माँग रहे हैं?',
          en: 'Which government department or office are you seeking information from?',
          ta: 'எந்த அரசுத் துறை அல்லது அலுவலகத்திடமிருந்து தகவல் கேட்கிறீர்கள்?',
          bn: 'আপনি কোন সরকারি বিভাগ বা অফিস থেকে তথ্য চাইছেন?',
          te: 'మీరు ఏ ప్రభుత్వ విభాగం లేదా కార్యాలయం నుండి సమాచారం కోరుతున్నారు?',
          mr: 'तुम्ही कोणत्या सरकारी विभागाकडून किंवा कार्यालयाकडून माहिती मागत आहात?',
          kn: 'ನೀವು ಯಾವ ಸರ್ಕಾರಿ ಇಲಾಖೆ ಅಥವಾ ಕಚೇರಿಯಿಂದ ಮಾಹಿತಿ ಕೇಳುತ್ತಿದ್ದೀರಿ?',
          ml: 'നിങ്ങൾ ഏത് സർക്കാർ വകുപ്പിൽ നിന്നോ ഓഫീസിൽ നിന്നോ ആണ് വിവരങ്ങൾ തേടുന്നത്?',
          gu: 'તમે કયા સરકારી વિભાગ કે કચેરી પાસેથી માહિતી માગી રહ્યા છો?',
          pa: 'ਤੁਸੀਂ ਕਿਸ ਸਰਕਾਰੀ ਵਿਭਾਗ ਜਾਂ ਦਫ਼ਤਰ ਤੋਂ ਜਾਣਕਾਰੀ ਮੰਗ ਰਹੇ ਹੋ?',
          or: 'ଆପଣ କେଉଁ ସରକାରୀ ବିଭାଗ ବା ଅଫିସରୁ ସୂଚନା ମାଗୁଛନ୍ତି?',
          as: 'আপুনি কোনটো চৰকাৰী বিভাগ বা কাৰ্যালয়ৰ পৰা তথ্য বিচাৰিছে?',
          ur: 'آپ کس سرکاری محکمے یا دفتر سے معلومات مانگ رہے ہیں؟',
        },
      },
      {
        key: 'information_sought',
        label: 'Information Requested',
        labelPattern: /information|question|record|issue|problem|subject|जानकारी/i,
        questions: {
          hi: 'आप ठीक-ठीक कौन सी जानकारी या दस्तावेज़ की कॉपी चाहते हैं?',
          en: 'What specific information or copies of records would you like to request?',
          ta: 'எந்தக் குறிப்பிட்ட தகவல் அல்லது ஆவண நகல்களைக் கேட்க விரும்புகிறீர்கள்?',
          bn: 'আপনি ঠিক কোন তথ্য বা নথির কপি চাইছেন?',
          te: 'మీరు ఖచ్చితంగా ఏ సమాచారం లేదా రికార్డుల కాపీలు కోరుతున్నారు?',
          mr: 'तुम्हाला नेमकी कोणती माहिती किंवा कागदपत्रांची प्रत हवी आहे?',
          kn: 'ನಿಮಗೆ ನಿಖರವಾಗಿ ಯಾವ ಮಾಹಿತಿ ಅಥವಾ ದಾಖಲೆಗಳ ಪ್ರತಿಗಳು ಬೇಕು?',
          ml: 'നിങ്ങൾക്ക് കൃത്യമായി ഏത് വിവരങ്ങളോ രേഖകളുടെ പകർപ്പുകളോ ആണ് വേണ്ടത്?',
          gu: 'તમને ચોક્કસ કઈ માહિતી અથવા દસ્તાવેજોની નકલ જોઈએ છે?',
          pa: 'ਤੁਸੀਂ ਠੀਕ-ਠੀਕ ਕਿਹੜੀ ਜਾਣਕਾਰੀ ਜਾਂ ਦਸਤਾਵੇਜ਼ਾਂ ਦੀ ਕਾਪੀ ਚਾਹੁੰਦੇ ਹੋ?',
          or: 'ଆପଣ ଠିକ୍ କେଉଁ ସୂଚନା କିମ୍ବା କାଗଜପତ୍ରର ନକଲ ଚାହୁଁଛନ୍ତି?',
          as: 'আপুনি ঠিক কি তথ্য বা নথিৰ কপি বিচাৰিছে?',
          ur: 'آپ کو بالکل کون سی معلومات یا دستاویزات کی نقل چاہیے؟',
        },
      },
    ],
  },

  ration_card_request: {
    docType: 'ration_card_request',
    label: 'Ration Card Request',
    officeTitle: 'District Food & Civil Supplies Officer',
    officeReason:
      'Ration card issuance, member updates, and PDS grain complaints are handled by the District Food & Civil Supplies Officer.',
    typicalPlace: 'District Food & Civil Supplies Office / Block Supply Office',
    onlinePortal: {
      name: 'NFSA Citizen Portal',
      url: 'https://nfsa.gov.in/',
    },
    onlineNote:
      'Ration card requests can also be initiated via the NFSA / state food portal or at your nearest Common Service Centre (CSC).',
    keywords: /ration|rashan|राशन|रेशन|\bpds\b|\bbpl\b|aay|nfsa|food\s*grain|अनाज|कोटेदार|dealer|ரேஷன்|அரிசி|arisi|chawal|चावल|biyyam|బియ్యం|রেশন|ಪಡಿತರ|ರೇಷನ್|ಅಕ್ಕಿ|akki|റേഷൻ|അരി|રેશન|અનાજ|રાશન|ਰਾਸ਼ਨ|ਅਨਾਜ|ରେସନ|ଚାଉଳ|ৰেচন|চাউল|راشن|اناج/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'ration_card_id',
        label: 'Ration Card / Application Ref',
        labelPattern: /ration\s*card|card\s*number|application\s*(id|number|ref)|राशन\s*कार्ड/i,
        questions: {
          hi: 'आपका राशन कार्ड नंबर या आवेदन संख्या क्या है?',
          en: 'What is your Ration Card number or application reference?',
          ta: 'உங்கள் ரேஷன் கார்டு எண் அல்லது விண்ணப்ப எண் என்ன?',
          bn: 'আপনার রেশন কার্ড নম্বর বা আবেদন নম্বর কী?',
          te: 'మీ రేషన్ కార్డు నంబర్ లేదా దరఖాస్తు సంఖ్య ఏమిటి?',
          mr: 'तुमचा रेशन कार्ड क्रमांक किंवा अर्ज क्रमांक काय आहे?',
          kn: 'ನಿಮ್ಮ ಪಡಿತರ ಚೀಟಿ (ರೇಷನ್ ಕಾರ್ಡ್) ಸಂಖ್ಯೆ ಅಥವಾ ಅರ್ಜಿ ಸಂಖ್ಯೆ ಏನು?',
          ml: 'നിങ്ങളുടെ റേഷൻ കാർഡ് നമ്പർ അല്ലെങ്കിൽ അപേക്ഷാ നമ്പർ എന്താണ്?',
          gu: 'તમારો રેશન કાર્ડ નંબર અથવા અરજી નંબર શું છે?',
          pa: 'ਤੁਹਾਡਾ ਰਾਸ਼ਨ ਕਾਰਡ ਨੰਬਰ ਜਾਂ ਅਰਜ਼ੀ ਨੰਬਰ ਕੀ ਹੈ?',
          or: 'ଆପଣଙ୍କ ରେସନ କାର୍ଡ ନମ୍ବର କିମ୍ବା ଆବେଦନ ନମ୍ବର କଣ?',
          as: 'আপোনাৰ ৰেচন কাৰ্ড নম্বৰ বা আবেদন নম্বৰ কি?',
          ur: 'آپ کا راشن کارڈ نمبر یا درخواست نمبر کیا ہے؟',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  land_record_correction: {
    docType: 'land_record_correction',
    label: 'Land Record Correction',
    officeTitle: 'Tehsildar',
    officeReason:
      'Land record corrections, Khata/Khasra entries, and mutation orders fall under the local Tehsildar / Revenue Circle Officer.',
    typicalPlace: 'Tehsil / Taluka Revenue Office (Revenue Circle Office)',
    onlineNote:
      'Submit in person at the Tehsil office, or check your state Bhulekh / land records portal through your nearest Common Service Centre (CSC).',
    keywords: /land|जमीन|ज़मीन|जमिनी|khasra|khatauni|khata|patta|pattai|jamabandi|mutation|दाखिल\s*खारिज|भूमि|खसरा|खतौनी|tehsil|நிலம்|பட்டா|சர்வே|জমি|భూమి|ಭೂಮಿ|ಜಮೀನು|ಪಹಣಿ|ಆರ್‌ಟಿಸಿ|ഭൂമി|സ്ഥലം|പട്ടയം|જમીન|ખાતા|સર્વે|ਜ਼ਮੀਨ|ਜਮੀਨ|ਇੰਤਕਾਲ|ଜମି|ପଟ୍ଟା|ମାଟି|মাটি|জমী|زمین|اراضی|پٹہ|کھاتہ/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'land_ref',
        label: 'Khata / Khasra / Plot No.',
        labelPattern: /khata|khasra|survey|plot|patta|land\s*(id|no|ref)|खसरा|खतौनी/i,
        questions: {
          hi: 'आपकी ज़मीन का खाता, खसरा या सर्वे नंबर क्या है?',
          en: 'What is your land Khata, Khasra, or Survey number?',
          ta: 'உங்கள் நிலத்தின் பட்டா அல்லது சர்வே எண் என்ன?',
          bn: 'আপনার জমির খতিয়ান বা দাগ নম্বর কী?',
          te: 'మీ భూమి యొక్క ఖాతా లేదా సర్వే నంబర్ ఏమిటి?',
          mr: 'तुमच्या जमिनीचा सातबारा, गट किंवा सर्व्हे क्रमांक काय आहे?',
          kn: 'ನಿಮ್ಮ ಜಮೀನಿನ ಖಾತಾ, ಪಹಣಿ ಅಥವಾ ಸರ್ವೆ ಸಂಖ್ಯೆ ಏನು?',
          ml: 'നിങ്ങളുടെ ഭൂമിയുടെ സർവേ നമ്പർ അല്ലെങ്കിൽ തണ്ടപ്പേർ നമ്പർ എന്താണ്?',
          gu: 'તમારી જમીનનો ખાતા, ખસરા કે સર્વે નંબર શું છે?',
          pa: 'ਤੁਹਾਡੀ ਜ਼ਮੀਨ ਦਾ ਖਾਤਾ, ਖਸਰਾ ਜਾਂ ਸਰਵੇ ਨੰਬਰ ਕੀ ਹੈ?',
          or: 'ଆପଣଙ୍କ ଜମିର ଖାତା, ଖତିଆନ ବା ପ୍ଲଟ୍ ନମ୍ବର କଣ?',
          as: 'আপোনাৰ মাটিৰ খাটা, পট্টা বা দাগ নম্বৰ কি?',
          ur: 'آپ کی زمین کا کھاتہ، خسرہ یا سروے نمبر کیا ہے؟',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  wage_complaint: {
    docType: 'wage_complaint',
    label: 'Wage / MGNREGA Complaint',
    officeTitle: 'Block Development Officer (BDO)',
    officeReason:
      'MGNREGA job card payments and rural wage disputes are overseen by the Block Development Officer (BDO) / Programme Officer.',
    typicalPlace: 'Block Development Office (BDO) / Gram Panchayat Office',
    onlinePortal: {
      name: 'CPGRAMS Public Grievance Portal',
      url: 'https://pgportal.gov.in/',
    },
    onlineNote:
      'Wage grievances can also be filed online via CPGRAMS or tracked at the Block / Gram Panchayat office.',
    keywords: /mgnrega|nrega|मनरेगा|नरेगा|job\s*card|wage|मजदूरी|मज़दूरी|unpaid\s*work|muster\s*roll|दिहाड़ी|sambalam|சம்பளம்|வேலை\s*அட்டை|కూలి|মজুরি|కూలీ|ಕೂಲಿ|ಸಂಬಳ|കൂലി|വേതനം|મજૂરી|ਮਜ਼ਦੂਰੀ|ਮਨਰੇਗਾ|ମଜୁରି|ମନରେଗା|মজুৰি|مزدوری|اجرت/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'job_card_id',
        label: 'Job Card / Work Reference',
        labelPattern: /job\s*card|work\s*(id|ref)|employer|muster|जॉब\s*कार्ड/i,
        questions: {
          hi: 'आपका मनरेगा जॉब कार्ड नंबर या काम की जगह का नाम क्या है?',
          en: 'What is your MGNREGA Job Card number or workplace reference?',
          ta: 'உங்கள் மகாத்மா காந்தி ஊரக வேலை அட்டை எண் அல்லது பணியிடம் என்ன?',
          bn: 'আপনার মনরেগা জব কার্ড নম্বর বা কাজের জায়গার নাম কী?',
          te: 'మీ ఉపాధి హామీ జాబ్ కార్డు నంబర్ లేదా పని ప్రదేశం ఏమిటి?',
          mr: 'तुमचा मनरेगा जॉब कार्ड क्रमांक किंवा कामाचे ठिकाण कोणते आहे?',
          kn: 'ನಿಮ್ಮ ನರೇಗಾ ಜಾಬ್ ಕಾರ್ಡ್ ಸಂಖ್ಯೆ ಅಥವಾ ಕೆಲಸದ ಸ್ಥಳದ ಹೆಸರು ಏನು?',
          ml: 'നിങ്ങളുടെ തൊഴിലുറപ്പ് ജോബ് കാർഡ് നമ്പർ അല്ലെങ്കിൽ ജോലി സ്ഥലം എന്താണ്?',
          gu: 'તમારો મનરેગા જોબ કાર્ડ નંબર અથવા કામનું સ્થળ શું છે?',
          pa: 'ਤੁਹਾਡਾ ਮਨਰੇਗਾ ਜੌਬ ਕਾਰਡ ਨੰਬਰ ਜਾਂ ਕੰਮ ਵਾਲੀ ਥਾਂ ਦਾ ਨਾਮ ਕੀ ਹੈ?',
          or: 'ଆପଣଙ୍କ ମନରେଗା ଜବ୍ କାର୍ଡ ନମ୍ବର କିମ୍ବା କାମ ସ୍ଥାନର ନାମ କଣ?',
          as: 'আপোনাৰ মনৰেগা জব কাৰ্ড নম্বৰ বা কামৰ ঠাইৰ নাম কি?',
          ur: 'آپ کا منریگا جاب کارڈ نمبر یا کام کی جگہ کا نام کیا ہے؟',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  public_grievance: {
    docType: 'public_grievance',
    label: 'Public Grievance',
    officeTitle: 'District Magistrate / Collector',
    officeReason:
      'General civic infrastructure, PM-KISAN, water, electricity, road, and cross-departmental public grievances are escalated to the District Collector.',
    typicalPlace: 'District Collectorate (Jan Sunwai / Collector Office)',
    onlinePortal: {
      name: 'CPGRAMS Public Grievance Portal',
      url: 'https://pgportal.gov.in/',
    },
    onlineNote:
      'Public grievances can also be filed online anytime on CPGRAMS (pgportal.gov.in) or via your state grievance portal.',
    keywords: /pm[\s-]*kisan|पीएम\s*किसान|cpgrams|water|पानी|thanni|தண்ணீர்|handpump|road|सड़क|சாலை|electricity|बिजली|மின்சாரம்|drain|नाली|street\s*light|grievance|शिकायत|ನೀರು|ರಸ್ತೆ|ವಿದ್ಯುತ್|വെള്ളം|റോഡ്|വൈദ്യുതി|પાણી|રસ્તો|વીજળી|ਪਾਣੀ|ਸੜਕ|ਬਿਜਲੀ|ପାଣି|ରାସ୍ତା|ବିଜୁଳି|পানী|ৰাস্তা|বিদ্যুৎ|پانی|سڑک|بجلی|شکایت/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      COMMON_ISSUE_FIELD,
    ],
  },

  police_complaint: {
    docType: 'police_complaint',
    label: 'Police Complaint',
    officeTitle: 'Station House Officer (SHO)',
    officeReason:
      'Local law-and-order incidents, missing property, and non-emergency complaints are lodged first with the jurisdictional Station House Officer (SHO).',
    typicalPlace: 'Local Police Station (Thana) in your area',
    onlineNote:
      'Submit in person at your local Police Station (and collect a stamped receiving copy). For online cyber fraud only, report at cybercrime.gov.in.',
    keywords: /police|पुलिस|\bfir\b|थाना|thana|theft|चोरी|stolen|harass|fraud|धोखाधड़ी|cheating|ಪೊಲೀಸ್|ಕಳ್ಳತನ|പോലീസ്|മോഷണം|પોલીસ|ચોરી|ਪੁਲਿਸ|ਚੋਰੀ|ପୋଲିସ|ଚୋରି|পুলিচ|چوری|پولیس|تھانہ/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'incident_date',
        label: 'Incident Date',
        labelPattern: /incident\s*date|date|when|since|तारीख|कब/i,
        questions: {
          hi: 'यह घटना किस तारीख को हुई थी?',
          en: 'On what date did this incident happen?',
          ta: 'இந்த சம்பவம் எந்தத் தேதியில் நடந்தது?',
          bn: 'এই ঘটনাটি কোন তারিখে ঘটেছিল?',
          te: 'ఈ సంఘటన ఏ తేదీన జరిగింది?',
          mr: 'ही घटना कोणत्या तारखेला घडली?',
          kn: 'ಈ ಘಟನೆ ಯಾವ ದಿನಾಂಕದಂದು ನಡೆಯಿತು?',
          ml: 'ഈ സംഭവം ഏത് തീയതിയിലാണ് നടന്നത്?',
          gu: 'આ ઘટના કઈ તારીખે બની હતી?',
          pa: 'ਇਹ ਘਟਨਾ ਕਿਸ ਤਾਰੀਖ਼ ਨੂੰ ਵਾਪਰੀ ਸੀ?',
          or: 'ଏହି ଘଟଣା କେଉଁ ତାରିଖରେ ଘଟିଥିଲା?',
          as: 'এই ঘটনাটো কোন তাৰিখে ঘটিছিল?',
          ur: 'یہ واقعہ کس تاریخ کو پیش آیا تھا؟',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  consumer_complaint: {
    docType: 'consumer_complaint',
    label: 'Consumer Complaint',
    officeTitle: 'District Consumer Commission / Grievance Officer',
    officeReason:
      'Defective goods, overcharging, and denied refunds are addressed to the Seller Grievance Officer or District Consumer Commission.',
    typicalPlace: 'District Consumer Disputes Redressal Commission',
    onlinePortal: {
      name: 'National Consumer Helpline (NCH)',
      url: 'https://consumerhelpline.gov.in/',
    },
    onlineNote:
      'You can file a consumer grievance online on National Consumer Helpline (consumerhelpline.gov.in) or call 1915.',
    keywords: /consumer|refund|defective|warranty|overcharg|billing|telecom|gas\s*cylinder|ग्राहक|रिफंड|ಗ್ರಾಹಕ|ഉപഭോക്തൃ|ગ્રાહક|ਖਪਤਕਾਰ|ଗ୍ରାହକ|গ্ৰাহক|صارف|ریفنڈ/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'bill_ref',
        label: 'Company / Bill Reference',
        labelPattern: /company|seller|shop|bill|invoice|order|receipt|कंपनी|बिल/i,
        questions: {
          hi: 'कंपनी या दुकान का नाम और बिल नंबर क्या है?',
          en: 'What is the company or shop name and bill/order number?',
          ta: 'நிறுவனம் அல்லது கடையின் பெயர் மற்றும் ரசீது எண் என்ன?',
          bn: 'কোম্পানি বা দোকানের নাম ও বিলের নম্বর কী?',
          te: 'కంపెనీ లేదా దుకాణం పేరు మరియు బిల్లు నంబర్ ఏమిటి?',
          mr: 'कंपनी किंवा दुकानाचे नाव आणि बिल क्रमांक काय आहे?',
          kn: 'ಕಂಪನಿ ಅಥವಾ ಅಂಗಡಿಯ ಹೆಸರು ಮತ್ತು ಬಿಲ್ ಸಂಖ್ಯೆ ಏನು?',
          ml: 'കമ്പനിയുടെയോ കടയുടെയോ പേരും ബിൽ നമ്പറും എന്താണ്?',
          gu: 'કંપની કે દુકાનનું નામ અને બિલ નંબર શું છે?',
          pa: 'ਕੰਪਨੀ ਜਾਂ ਦੁਕਾਨ ਦਾ ਨਾਮ ਅਤੇ ਬਿੱਲ ਨੰਬਰ ਕੀ ਹੈ?',
          or: 'କମ୍ପାନୀ ବା ଦୋକାନର ନାମ ଏବଂ ବିଲ୍ ନମ୍ବର କଣ?',
          as: 'কোম্পানী বা দোকানৰ নাম আৰু বিল নম্বৰ কি?',
          ur: 'کمپنی یا دکان کا نام اور بل نمبر کیا ہے؟',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  bank_complaint: {
    docType: 'bank_complaint',
    label: 'Bank Complaint',
    officeTitle: 'Branch Manager',
    officeReason:
      'Account holds, failed transfers, KYC updates, and passbook issues are resolved first by the bank Branch Manager.',
    typicalPlace: 'Your Home Bank Branch (Branch Manager desk)',
    onlinePortal: {
      name: 'RBI Complaint Management System (CMS)',
      url: 'https://cms.rbi.org.in/',
    },
    onlineNote:
      'Submit at your bank branch first and take a dated receipt. If unresolved after 30 days, file online on the RBI CMS portal.',
    keywords: /bank|बैंक|branch|passbook|atm|upi|kyc|deducted|खाता|loan|क्रेडिट|ಬ್ಯಾಂಕ್|ಖಾತೆ|ബാങ്ക്|അക്കൗണ്ട്|બેંક|ખાતું|ਬੈਂਕ|ਖਾਤਾ|ବ୍ୟାଙ୍କ|ଖାତা|বেংক|بینک|کھاتہ/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'bank_ref',
        label: 'Bank & Branch Name',
        labelPattern: /bank|branch|account\s*last|ifsc|बैंक|शाखा/i,
        questions: {
          hi: 'आपके बैंक और शाखा (ब्रांच) का नाम क्या है? (पूरा खाता नंबर न बताएं)',
          en: 'What is your bank and branch name? (Please do not share your full account number.)',
          ta: 'உங்கள் வங்கி மற்றும் கிளையின் பெயர் என்ன? (முழு கணக்கு எண்ணைச் சொல்ல வேண்டாம்)',
          bn: 'আপনার ব্যাংক ও শাখার নাম কী? (সম্পূর্ণ অ্যাকাউন্ট নম্বর বলবেন না)',
          te: 'మీ బ్యాంకు మరియు బ్రాంచ్ పేరు ఏమిటి? (పూర్తి ఖాతా నంబర్ చెప్పకండి)',
          mr: 'तुमच्या बँकेचे आणि शाखेचे नाव काय आहे? (पूर्ण खाते क्रमांक सांगू नका)',
          kn: 'ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಮತ್ತು ಶಾಖೆಯ ಹೆಸರು ಏನು? (ದಯವಿಟ್ಟು ಪೂರ್ಣ ಖಾತೆ ಸಂಖ್ಯೆ ಹೇಳಬೇಡಿ)',
          ml: 'നിങ്ങളുടെ ബാങ്കിന്റെയും ശാഖയുടെയും പേര് എന്താണ്? (മുഴുവൻ അക്കൗണ്ട് നമ്പർ പറയേണ്ടതില്ല)',
          gu: 'તમારી બેંક અને શાખાનું નામ શું છે? (કૃપા કરીને પૂરો ખાતા નંબર ન જણાવો)',
          pa: 'ਤੁਹਾਡੇ ਬੈਂਕ ਅਤੇ ਸ਼ਾਖਾ ਦਾ ਨਾਮ ਕੀ ਹੈ? (ਪੂਰਾ ਖਾਤਾ ਨੰਬਰ ਨਾ ਦੱਸੋ)',
          or: 'ଆପଣଙ୍କ ବ୍ୟାଙ୍କ ଏବଂ ଶାଖାର ନାମ କଣ? (ଦୟାକରି ସମ୍ପୂର୍ଣ୍ଣ ଆକାଉଣ୍ଟ ନମ୍ବର କୁହନ୍ତୁ ନାହିଁ)',
          as: 'আপোনাৰ বেংক আৰু শাখাৰ নাম কি? (সম্পূৰ্ণ একাউণ্ট নম্বৰ নক’ব)',
          ur: 'آپ کے بینک اور برانچ کا نام کیا ہے؟ (براہِ کرم مکمل اکاؤنٹ نمبر نہ بتائیں)',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  scholarship_appeal: {
    docType: 'scholarship_appeal',
    label: 'Scholarship Appeal',
    officeTitle: 'District Welfare / Education Officer',
    officeReason:
      'Pending pre-matric and post-matric student scholarships are processed by the District Welfare / Education Officer.',
    typicalPlace: 'District Collectorate / District Welfare or Education Office',
    onlinePortal: {
      name: 'National Scholarship Portal (NSP)',
      url: 'https://scholarships.gov.in/',
    },
    onlineNote:
      'Check status on National Scholarship Portal (scholarships.gov.in) or escalate pending disbursements via CPGRAMS (pgportal.gov.in).',
    keywords: /scholarship|छात्रवृत्ति|stipend|school|college|student|matric|फीस|ವಿದ್ಯಾರ್ಥಿವೇತನ|സ്കോളർഷിപ്പ്|શિષ્યવૃત્તિ|ਵਜ਼ੀਫ਼ਾ|ବୃତ୍ତି|জলপানি|وظیفہ|اسکالرشپ/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'scholarship_id',
        label: 'Scholarship Application ID',
        labelPattern: /scholarship|application\s*id|registration|school|college|छात्रवृत्ति/i,
        questions: {
          hi: 'आपकी छात्रवृत्ति आवेदन संख्या या स्कूल/कॉलेज का नाम क्या है?',
          en: 'What is your scholarship application ID or school/college name?',
          ta: 'உங்கள் கல்வி உதவித்தொகை விண்ணப்ப எண் அல்லது பள்ளி/கல்லூரி பெயர் என்ன?',
          bn: 'আপনার বৃত্তির আবেদন নম্বর বা স্কুল/কলেজের নাম কী?',
          te: 'మీ స్కాలర్‌షిప్ దరఖాస్తు ఐడి లేదా పాఠశాల/కళాశాల పేరు ఏమిటి?',
          mr: 'तुमचा शिष्यवृत्ती अर्ज क्रमांक किंवा शाळा/महाविद्यालयाचे नाव काय आहे?',
          kn: 'ನಿಮ್ಮ ವಿದ್ಯಾರ್ಥಿವೇತನ ಅರ್ಜಿ ಸಂಖ್ಯೆ ಅಥವಾ ಶಾಲೆ/ಕಾಲೇಜಿನ ಹೆಸರು ಏನು?',
          ml: 'നിങ്ങളുടെ സ്കോളർഷിപ്പ് അപേക്ഷാ നമ്പർ അല്ലെങ്കിൽ സ്കൂൾ/കോളേജിന്റെ പേര് എന്താണ്?',
          gu: 'તમારો શિષ્યવૃત્તિ અરજી નંબર અથવા શાળા/કોલેજનું નામ શું છે?',
          pa: 'ਤੁਹਾਡੀ ਵਜ਼ੀਫ਼ਾ ਅਰਜ਼ੀ ਨੰਬਰ ਜਾਂ ਸਕੂਲ/ਕਾਲਜ ਦਾ ਨਾਮ ਕੀ ਹੈ?',
          or: 'ଆପଣଙ୍କ ବୃତ୍ତି ଆବେଦନ ନମ୍ବର କିମ୍ବା ସ୍କୁଲ/କଲେଜର ନାମ କଣ?',
          as: 'আপোনাৰ জলপানি আবেদন নম্বৰ বা স্কুল/কলেজৰ নাম কি?',
          ur: 'آپ کا اسکالرشپ درخواست نمبر یا اسکول/کالج کا نام کیا ہے؟',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  health_service_complaint: {
    docType: 'health_service_complaint',
    label: 'Health Service Complaint',
    officeTitle: 'Chief Medical Officer (CMO)',
    officeReason:
      'Government hospital care, medicine shortages, and Ayushman Bharat service issues are overseen by the Chief Medical Officer (CMO).',
    typicalPlace: 'CMO Office / District Government Hospital',
    onlinePortal: {
      name: 'CPGRAMS Public Grievance Portal',
      url: 'https://pgportal.gov.in/',
    },
    onlineNote:
      'Submit at the CMO / Hospital Medical Superintendent office, or file online via CPGRAMS (pgportal.gov.in).',
    keywords: /hospital|अस्पताल|doctor|डॉक्टर|medicine|दवा|health|स्वास्थ्य|ayushman|आयुष्मान|phc|chc|clinic|ಆಸ್ಪತ್ರೆ|ವೈದ್ಯ|ആശുപത്രി|മരുന്ന്|હોસ્પિટલ|દવા|ਹਸਪਤਾਲ|ਦਵਾਈ|ଡାକ୍ତରଖାନା|ଔଷଧ|চিকিৎসালয়|ঔষধ|ہسپتال|دوائی|ڈاکٹر/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'hospital_name',
        label: 'Hospital / Health Centre',
        labelPattern: /hospital|clinic|phc|chc|centre|center|अस्पताल/i,
        questions: {
          hi: 'यह किस सरकारी अस्पताल या स्वास्थ्य केंद्र से जुड़ी समस्या है?',
          en: 'Which government hospital or health centre is this regarding?',
          ta: 'இது எந்த அரசு மருத்துவமனை அல்லது சுகாதார நிலையம் தொடர்பானது?',
          bn: 'এটি কোন সরকারি হাসপাতাল বা স্বাস্থ্য কেন্দ্র সংক্রান্ত সমস্যা?',
          te: 'ఇది ఏ ప్రభుత్వ ఆసుపత్రి లేదా ఆరోగ్య కేంద్రానికి సంబంధించినది?',
          mr: 'ही समस्या कोणत्या सरकारी रुग्णालयाशी किंवा आरोग्य केंद्राशी संबंधित आहे?',
          kn: 'ಇದು ಯಾವ ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆ ಅಥವಾ ಆರೋಗ್ಯ ಕೇಂದ್ರಕ್ಕೆ ಸಂബന്ധಿಸಿದೆ?',
          ml: 'ഇത് ഏത് സർക്കാർ ആശുപത്രിയോ ആരോഗ്യ കേന്ദ്രമോ സംബന്ധിച്ചാണ്?',
          gu: 'આ કઈ સરકારી હોસ્પિટલ કે આરોગ્ય કેન્દ્રને લગતી સમસ્યા છે?',
          pa: 'ਇਹ ਕਿਸ ਸਰਕਾਰੀ ਹਸਪਤਾਲ ਜਾਂ ਸਿਹਤ ਕੇਂਦਰ ਨਾਲ ਸਬੰਧਤ ਸਮੱਸਿਆ ਹੈ?',
          or: 'ଏହା କେଉଁ ସରକାରୀ ଡାକ୍ତରଖାନା ବା ସ୍ୱାସ୍ଥ୍ୟ କେନ୍ଦ୍ର ସହ ଜଡିତ?',
          as: 'এইটো কোনখন চৰকাৰী চিকিৎসালয় বা স্বাস্থ্য কেন্দ্ৰৰ সৈতে জড়িত?',
          ur: 'یہ کس سرکاری ہسپتال یا صحت مرکز سے متعلق مسئلہ ہے؟',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  other_application: {
    docType: 'other_application',
    label: 'Civic Application',
    officeTitle: 'Sub-Divisional Magistrate (SDM)',
    officeReason:
      'General citizen petitions and certificates without a single line department are directed to the Sub-Divisional Magistrate (SDM).',
    typicalPlace: 'Sub-Divisional Office (SDM / Tehsil Complex)',
    onlineNote:
      'Ask at your SDM / Tehsil counter or nearest Common Service Centre (CSC) if an online state e-District form is needed.',
    keywords: /certificate|प्रमाण\s*पत्र|income|caste|domicile|birth|death|application|अर्ज़ी|ಪ್ರಮಾಣಪತ್ರ|സർട്ടിഫിക്കറ്റ്|પ્રમાણપત્ર|ਸਰਟੀਫਿਕੇਟ|ପ୍ରମାଣପତ୍ର|প্ৰমাণপত্ৰ|سرٹیفکیٹ|درخواست/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      COMMON_ISSUE_FIELD,
    ],
  },
};

export const ROUTING_DETECTION_ORDER: DocType[] = [
  'rti_application',
  'pension_complaint',
  'ration_card_request',
  'land_record_correction',
  'wage_complaint',
  'police_complaint',
  'bank_complaint',
  'health_service_complaint',
  'scholarship_appeal',
  'consumer_complaint',
  'public_grievance',
  'other_application',
];

export function detectDocTypeFromRoutingTable(text: string): DocType {
  for (const docType of ROUTING_DETECTION_ORDER) {
    if (OFFICE_ROUTING_TABLE[docType].keywords.test(text)) {
      return docType;
    }
  }
  return 'public_grievance';
}
