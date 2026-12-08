/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface SrtSegment {
  id: number;
  startTime: string;
  endTime: string;
  text: string;
  translatedText?: string;
}

export interface DubbingJob {
  id: string;
  status: "pending" | "processing" | "completed" | "failed";
  progress: number;
  message: string;
  logs?: string[];
  resultUrl?: string;
  audioResultUrl?: string;
  error?: string;
}

export interface TranslationJob {
  id: string;
  status: "pending" | "processing" | "completed" | "failed";
  progress: number;
  message: string;
  logs?: string[];
  segments?: SrtSegment[];
  error?: string;
}

export type VoiceCategoryId =
  | "professional"
  | "podcast"
  | "storyteller"
  | "tutor"
  | "commercial"
  | "instructional"
  | "assistant"
  | "concierge"
  | "call_center"
  | "tech_support";

export type VoiceName =
  // Professional (7)
  | "cruz" | "elio" | "tova" | "zuri" | "gacrux" | "pulcherrima" | "schedar"
  // Call Center (7)
  | "daro" | "fola" | "hali" | "milo" | "achernar" | "charon" | "puck"
  // Concierge (7)
  | "arlo" | "cleo" | "finn" | "lora" | "fenrir" | "leda" | "orus"
  // Tech Support (6)
  | "enya" | "jett" | "knox" | "nyla" | "sadachbia" | "vindemiatrix"
  // Podcast (6)
  | "brio" | "jori" | "rami" | "veda" | "alnilam" | "laomedeia"
  // Storyteller (6)
  | "enzo" | "riko" | "sami" | "zali" | "achird" | "zubenelgenubi"
  // Digital Assistant (11)
  | "gero" | "neno" | "olin" | "tari" | "algieba" | "aoede" | "autonoe" | "callirrhoe" | "enceladus" | "iapetus" | "umbriel"
  // Tutor (7)
  | "bodi" | "lumi" | "sola" | "varo" | "sadaltager" | "sulafat" | "zephyr"
  // Commercial Voiceover (5)
  | "koda" | "nika" | "tavi" | "zeno" | "kore"
  // Instructional (8)
  | "kira" | "ludo" | "mako" | "rina" | "algenib" | "despina" | "erinome" | "rasalgethi";

export interface VoiceCategory {
  id: VoiceCategoryId;
  nameEn: string;
  nameFa: string;
  descEn: string;
  descFa: string;
  count: number;
}

export interface VoiceOption {
  id: VoiceName;
  name: string;
  category: VoiceCategoryId;
  pitchEn: string;
  pitchFa: string;
  descriptionEn: string;
  descriptionFa: string;
}

export const VOICE_CATEGORIES: VoiceCategory[] = [
  { id: "professional", nameEn: "Professional", nameFa: "حرفه‌ای و رسمی", descEn: "Business, news, corporate", descFa: "مناسب ویدیوهای رسمی، خبری و شرکتی", count: 7 },
  { id: "podcast", nameEn: "Podcast", nameFa: "پادکست و گفتگو", descEn: "Warm, intimate, conversational", descFa: "گرم، صمیمی و مناسب پادکست", count: 6 },
  { id: "storyteller", nameEn: "Storyteller", nameFa: "داستان‌گو و روایتگر", descEn: "Narrative, dramatic, engaging", descFa: "روایتگری جذاب، داستانی و مستند", count: 6 },
  { id: "tutor", nameEn: "Tutor", nameFa: "معلم و مدرس", descEn: "Clear, patient, educational", descFa: "آموزشی، صبورانه و قابل فهم", count: 7 },
  { id: "instructional", nameEn: "Instructional", nameFa: "آموزش گام‌به‌گام", descEn: "Tutorials, guides, how-to", descFa: "مناسب آموزش‌های فنی و راهنما", count: 8 },
  { id: "commercial", nameEn: "Commercial Voiceover", nameFa: "تیزر و تبلیغاتی", descEn: "Ads, promos, voiceovers", descFa: "تیزرهای تبلیغاتی و معرفی محصول", count: 5 },
  { id: "assistant", nameEn: "Digital Assistant", nameFa: "دستیار هوشمند", descEn: "Crisp, helpful, versatile", descFa: "روان، دقیق و همه‌کاره", count: 11 },
  { id: "concierge", nameEn: "Concierge", nameFa: "پذیرایی و راهنما", descEn: "Welcoming, polite, engaging", descFa: "خوش‌برخورد، محترمانه و راهنما", count: 7 },
  { id: "call_center", nameEn: "Call Center", nameFa: "مرکز تماس", descEn: "Clear, reassuring, responsive", descFa: "واضح، مطمئن و پاسخگو", count: 7 },
  { id: "tech_support", nameEn: "Tech Support", nameFa: "پشتیبانی فنی", descEn: "Direct, empathetic, calm", descFa: "مستقیم، همدلانه و آرام", count: 6 },
];

export const DUBBING_VOICES: VoiceOption[] = [
  // Professional (7)
  { id: "cruz", name: "Cruz", category: "professional", pitchEn: "Deep pitch", pitchFa: "بم و عمیق", descriptionEn: "Poised and professional", descriptionFa: "باوقار و کاملاً حرفه‌ای" },
  { id: "elio", name: "Elio", category: "professional", pitchEn: "Medium pitch", pitchFa: "متوسط", descriptionEn: "Calm and comforting", descriptionFa: "آرام و اطمینان‌بخش" },
  { id: "tova", name: "Tova", category: "professional", pitchEn: "Medium-low pitch", pitchFa: "متوسط رو به بم", descriptionEn: "Resonant and soothing", descriptionFa: "طنین‌انداز و دلنشین" },
  { id: "zuri", name: "Zuri", category: "professional", pitchEn: "Medium pitch", pitchFa: "متوسط", descriptionEn: "Natural and clear", descriptionFa: "طبیعی و شفاف" },
  { id: "gacrux", name: "Gacrux", category: "professional", pitchEn: "Middle pitch", pitchFa: "میانه", descriptionEn: "Mature", descriptionFa: "پخته و جاافتاده" },
  { id: "pulcherrima", name: "Pulcherrima", category: "professional", pitchEn: "Middle pitch", pitchFa: "میانه", descriptionEn: "Forward", descriptionFa: "رسا و مصمم" },
  { id: "schedar", name: "Schedar", category: "professional", pitchEn: "Lower middle pitch", pitchFa: "میانه رو به بم", descriptionEn: "Even", descriptionFa: "یکنواخت و متعادل" },

  // Call Center (7)
  { id: "daro", name: "Daro", category: "call_center", pitchEn: "Low pitch", pitchFa: "بم", descriptionEn: "Confident and clear", descriptionFa: "بااعتمادبه‌نفس و واضح" },
  { id: "fola", name: "Fola", category: "call_center", pitchEn: "Medium pitch", pitchFa: "متوسط", descriptionEn: "Clear and friendly", descriptionFa: "شفاف و دوستانه" },
  { id: "hali", name: "Hali", category: "call_center", pitchEn: "Medium-high pitch", pitchFa: "متوسط رو به زیر", descriptionEn: "Calm and comforting", descriptionFa: "آرام و دلگرم‌کننده" },
  { id: "milo", name: "Milo", category: "call_center", pitchEn: "Low pitch", pitchFa: "بم", descriptionEn: "Quiet and intimate", descriptionFa: "ملایم و صمیمی" },
  { id: "achernar", name: "Achernar", category: "call_center", pitchEn: "Higher pitch", pitchFa: "زیر", descriptionEn: "Soft", descriptionFa: "نرم و لطیف" },
  { id: "charon", name: "Charon", category: "call_center", pitchEn: "Lower pitch", pitchFa: "بم", descriptionEn: "Informative", descriptionFa: "اطلاع‌رسان و جدی" },
  { id: "puck", name: "Puck", category: "call_center", pitchEn: "Middle pitch", pitchFa: "میانه", descriptionEn: "Upbeat", descriptionFa: "پرانرژی و شاداب" },

  // Concierge (7)
  { id: "arlo", name: "Arlo", category: "concierge", pitchEn: "Deep pitch", pitchFa: "عمیق", descriptionEn: "Confident and clear", descriptionFa: "مطمئن و شفاف" },
  { id: "cleo", name: "Cleo", category: "concierge", pitchEn: "Medium-high pitch", pitchFa: "متوسط رو به زیر", descriptionEn: "Warm and engaging", descriptionFa: "گرم و گیرا" },
  { id: "finn", name: "Finn", category: "concierge", pitchEn: "Low pitch", pitchFa: "بم", descriptionEn: "Warm and approachable", descriptionFa: "گرم و خوش‌برخورد" },
  { id: "lora", name: "Lora", category: "concierge", pitchEn: "Medium pitch", pitchFa: "متوسط", descriptionEn: "Clear and friendly", descriptionFa: "واضح و صمیمی" },
  { id: "fenrir", name: "Fenrir", category: "concierge", pitchEn: "Lower middle pitch", pitchFa: "میانه رو به بم", descriptionEn: "Excitable", descriptionFa: "پرشور و هیجان‌انگیز" },
  { id: "leda", name: "Leda", category: "concierge", pitchEn: "Higher pitch", pitchFa: "زیر", descriptionEn: "Youthful", descriptionFa: "جوان و پرطراوت" },
  { id: "orus", name: "Orus", category: "concierge", pitchEn: "Lower middle pitch", pitchFa: "میانه رو به بم", descriptionEn: "Firm", descriptionFa: "محکم و قاطع" },

  // Tech Support (6)
  { id: "enya", name: "Enya", category: "tech_support", pitchEn: "Medium pitch", pitchFa: "متوسط", descriptionEn: "Direct and professional", descriptionFa: "مستقیم و حرفه‌ای" },
  { id: "jett", name: "Jett", category: "tech_support", pitchEn: "Deep pitch", pitchFa: "عمیق", descriptionEn: "Warm and empathetic", descriptionFa: "گرم و همدلانه" },
  { id: "knox", name: "Knox", category: "tech_support", pitchEn: "Low pitch", pitchFa: "بم", descriptionEn: "Warm and conversational", descriptionFa: "گرم و محاوره‌ای" },
  { id: "nyla", name: "Nyla", category: "tech_support", pitchEn: "Medium-high pitch", pitchFa: "متوسط رو به زیر", descriptionEn: "Direct and professional", descriptionFa: "صریح و حرفه‌ای" },
  { id: "sadachbia", name: "Sadachbia", category: "tech_support", pitchEn: "Lower pitch", pitchFa: "بم", descriptionEn: "Lively", descriptionFa: "زنده و پویا" },
  { id: "vindemiatrix", name: "Vindemiatrix", category: "tech_support", pitchEn: "Middle pitch", pitchFa: "میانه", descriptionEn: "Gentle", descriptionFa: "ملایم و آرام" },

  // Podcast (6)
  { id: "brio", name: "Brio", category: "podcast", pitchEn: "Medium-low pitch", pitchFa: "متوسط رو به بم", descriptionEn: "Quiet and intimate", descriptionFa: "آرام و صمیمی" },
  { id: "jori", name: "Jori", category: "podcast", pitchEn: "Medium-low pitch", pitchFa: "متوسط رو به بم", descriptionEn: "Warm and approachable", descriptionFa: "گرم و خودمانی" },
  { id: "rami", name: "Rami", category: "podcast", pitchEn: "Low pitch", pitchFa: "بم", descriptionEn: "Warm and approachable", descriptionFa: "گرم و دلنشین" },
  { id: "veda", name: "Veda", category: "podcast", pitchEn: "High pitch", pitchFa: "زیر", descriptionEn: "Warm and approachable", descriptionFa: "گرم و گیرا" },
  { id: "alnilam", name: "Alnilam", category: "podcast", pitchEn: "Lower middle pitch", pitchFa: "میانه رو به بم", descriptionEn: "Firm", descriptionFa: "محکم و استوار" },
  { id: "laomedeia", name: "Laomedeia", category: "podcast", pitchEn: "Higher pitch", pitchFa: "زیر", descriptionEn: "Upbeat", descriptionFa: "سرزنده و خوش‌ریتم" },

  // Storyteller (6)
  { id: "enzo", name: "Enzo", category: "storyteller", pitchEn: "Low pitch", pitchFa: "بم", descriptionEn: "Crisp and eager", descriptionFa: "تندوتیز و مشتاق" },
  { id: "riko", name: "Riko", category: "storyteller", pitchEn: "Deep pitch", pitchFa: "عمیق", descriptionEn: "Confident and clear", descriptionFa: "مطمئن و رسا" },
  { id: "sami", name: "Sami", category: "storyteller", pitchEn: "Low pitch", pitchFa: "بم", descriptionEn: "Cool and confident", descriptionFa: "خونسرد و مطمئن" },
  { id: "zali", name: "Zali", category: "storyteller", pitchEn: "Medium pitch", pitchFa: "متوسط", descriptionEn: "Warm and empathetic", descriptionFa: "گرم و احساسی" },
  { id: "achird", name: "Achird", category: "storyteller", pitchEn: "Lower middle pitch", pitchFa: "میانه رو به بم", descriptionEn: "Friendly", descriptionFa: "دوستانه و صمیمی" },
  { id: "zubenelgenubi", name: "Zubenelgenubi", category: "storyteller", pitchEn: "Lower middle pitch", pitchFa: "میانه رو به بم", descriptionEn: "Casual", descriptionFa: "راحت و خودمانی" },

  // Digital Assistant (11)
  { id: "gero", name: "Gero", category: "assistant", pitchEn: "Low pitch", pitchFa: "بم", descriptionEn: "Clear and friendly", descriptionFa: "واضح و دوستانه" },
  { id: "neno", name: "Neno", category: "assistant", pitchEn: "Deep pitch", pitchFa: "عمیق", descriptionEn: "Deep and velvety", descriptionFa: "عمیق و مخملی" },
  { id: "olin", name: "Olin", category: "assistant", pitchEn: "Low pitch", pitchFa: "بم", descriptionEn: "Light and precise", descriptionFa: "سبک و دقیق" },
  { id: "tari", name: "Tari", category: "assistant", pitchEn: "Medium pitch", pitchFa: "متوسط", descriptionEn: "Confident and clear", descriptionFa: "مطمئن و شفاف" },
  { id: "algieba", name: "Algieba", category: "assistant", pitchEn: "Lower pitch", pitchFa: "بم", descriptionEn: "Smooth", descriptionFa: "روان و یکدست" },
  { id: "aoede", name: "Aoede", category: "assistant", pitchEn: "Middle pitch", pitchFa: "میانه", descriptionEn: "Breezy", descriptionFa: "سبک و خوش‌آهنگ" },
  { id: "autonoe", name: "Autonoe", category: "assistant", pitchEn: "Middle pitch", pitchFa: "میانه", descriptionEn: "Bright", descriptionFa: "روشن و شفاف" },
  { id: "callirrhoe", name: "Callirrhoe", category: "assistant", pitchEn: "Middle pitch", pitchFa: "میانه", descriptionEn: "Easy-going", descriptionFa: "راحت و بی‌تکلف" },
  { id: "enceladus", name: "Enceladus", category: "assistant", pitchEn: "Lower pitch", pitchFa: "بم", descriptionEn: "Breathy", descriptionFa: "نفس‌دار و نرم" },
  { id: "iapetus", name: "Iapetus", category: "assistant", pitchEn: "Lower middle pitch", pitchFa: "میانه رو به بم", descriptionEn: "Clear", descriptionFa: "واضح و گویا" },
  { id: "umbriel", name: "Umbriel", category: "assistant", pitchEn: "Lower middle pitch", pitchFa: "میانه رو به بم", descriptionEn: "Easy-going", descriptionFa: "آرام و بی‌تکلف" },

  // Tutor (7)
  { id: "bodi", name: "Bodi", category: "tutor", pitchEn: "Low pitch", pitchFa: "بم", descriptionEn: "Quiet and intimate", descriptionFa: "آرام و نزدیک" },
  { id: "lumi", name: "Lumi", category: "tutor", pitchEn: "Low pitch", pitchFa: "بم", descriptionEn: "Warm and approachable", descriptionFa: "گرم و قابل دسترس" },
  { id: "sola", name: "Sola", category: "tutor", pitchEn: "Very high pitch", pitchFa: "بسیار زیر", descriptionEn: "Gentle and relaxed", descriptionFa: "ملایم و آسوده" },
  { id: "varo", name: "Varo", category: "tutor", pitchEn: "Low pitch", pitchFa: "بم", descriptionEn: "Laid-back and chill", descriptionFa: "آرام و بی‌تنش" },
  { id: "sadaltager", name: "Sadaltager", category: "tutor", pitchEn: "Middle pitch", pitchFa: "میانه", descriptionEn: "Knowledgeable", descriptionFa: "دانشمندانه و مسلط" },
  { id: "sulafat", name: "Sulafat", category: "tutor", pitchEn: "Middle pitch", pitchFa: "میانه", descriptionEn: "Warm", descriptionFa: "گرم و صمیمی" },
  { id: "zephyr", name: "Zephyr", category: "tutor", pitchEn: "Higher pitch", pitchFa: "زیر", descriptionEn: "Bright", descriptionFa: "درخشان و روشن" },

  // Commercial Voiceover (5)
  { id: "koda", name: "Koda", category: "commercial", pitchEn: "Medium-low pitch", pitchFa: "متوسط رو به بم", descriptionEn: "Direct and helpful", descriptionFa: "مستقیم و راهگشا" },
  { id: "nika", name: "Nika", category: "commercial", pitchEn: "Medium pitch", pitchFa: "متوسط", descriptionEn: "Warm and approachable", descriptionFa: "گرم و جذب‌کننده" },
  { id: "tavi", name: "Tavi", category: "commercial", pitchEn: "Medium-high pitch", pitchFa: "متوسط رو به زیر", descriptionEn: "Quiet and intimate", descriptionFa: "ملایم و صمیمی" },
  { id: "zeno", name: "Zeno", category: "commercial", pitchEn: "Medium-high pitch", pitchFa: "متوسط رو به زیر", descriptionEn: "Cool and confident", descriptionFa: "جذاب و بااعتمادبه‌نفس" },
  { id: "kore", name: "Kore", category: "commercial", pitchEn: "Middle pitch", pitchFa: "میانه", descriptionEn: "Firm", descriptionFa: "محکم و رسا" },

  // Instructional (8)
  { id: "kira", name: "Kira", category: "instructional", pitchEn: "Medium pitch", pitchFa: "متوسط", descriptionEn: "Cool and confident", descriptionFa: "مسلط و مطمئن" },
  { id: "ludo", name: "Ludo", category: "instructional", pitchEn: "Low pitch", pitchFa: "بم", descriptionEn: "Confident and clear", descriptionFa: "مطمئن و شفاف" },
  { id: "mako", name: "Mako", category: "instructional", pitchEn: "Low pitch", pitchFa: "بم", descriptionEn: "Energetic and colorful", descriptionFa: "پرانرژی و جذاب" },
  { id: "rina", name: "Rina", category: "instructional", pitchEn: "Medium pitch", pitchFa: "متوسط", descriptionEn: "Gentle and relaxed", descriptionFa: "نرم و آرام" },
  { id: "algenib", name: "Algenib", category: "instructional", pitchEn: "Lower pitch", pitchFa: "بم", descriptionEn: "Gravelly", descriptionFa: "خش‌دار و خاص" },
  { id: "despina", name: "Despina", category: "instructional", pitchEn: "Middle pitch", pitchFa: "میانه", descriptionEn: "Smooth", descriptionFa: "روان و سلیس" },
  { id: "erinome", name: "Erinome", category: "instructional", pitchEn: "Middle pitch", pitchFa: "میانه", descriptionEn: "Clear", descriptionFa: "شفاف و گویا" },
  { id: "rasalgethi", name: "Rasalgethi", category: "instructional", pitchEn: "Middle pitch", pitchFa: "میانه", descriptionEn: "Informative", descriptionFa: "آموزشی و دقیق" },
];

export const TARGET_LANGUAGES = [
  { code: "fa", name: "Persian (فارسی)" },
  { code: "ku", name: "Kurdish (کُردی)" },
  { code: "en", name: "English" },
  { code: "ar", name: "Arabic (العربية)" },
  { code: "es", name: "Spanish (Español)" },
  { code: "fr", name: "French (Français)" },
  { code: "de", name: "German (Deutsch)" },
  { code: "it", name: "Italian (Italiano)" },
  { code: "tr", name: "Turkish (Türkçe)" },
  { code: "ru", name: "Russian (Русский)" },
  { code: "zh-Hans", name: "Simplified Chinese (简体中文)" },
  { code: "ja", name: "Japanese (日本語)" },
  { code: "ko", name: "Korean (한국어)" },
  { code: "hi", name: "Hindi (हिन्दी)" },
  { code: "pt-BR", name: "Portuguese (Português)" },
  { code: "pl", name: "Polish (Polski)" },
];
