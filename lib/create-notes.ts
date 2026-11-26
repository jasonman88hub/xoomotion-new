export type CreateTier = "pack1" | "pack3" | "pack6";
export type CreateStep = "source" | "style" | "voice" | "language" | "music";

export type CreateCopy = {
  titles: Record<CreateStep, string>;
  notes: Record<CreateStep, string[]>;
  summary: string;
  style: string;
  voice: string;
  language: string;
  music: string;
  credits: string;
  generate: string;
};

const en: Record<CreateTier, CreateCopy> = {
  pack1: {
    titles: { source: "Source", style: "Style", voice: "Voice", language: "Language", music: "Background music" },
    notes: {
      source: ["Website URL, PowerPoint/PDF, or Word", "One language for the video", "Up to 60 seconds"],
      style: ["Professional", "Friendly and Storytelling are locked"],
      voice: ["Female", "Male"],
      language: ["English", "Simplified Chinese", "Other languages are locked"],
      music: ["Tech upbeat", "Warm storytelling, Calm corporate, and No music are locked"],
    },
    summary: "This video",
    style: "Style",
    voice: "Voice",
    language: "Language",
    music: "Music",
    credits: "Videos left",
    generate: "Generate",
  },
  pack3: {
    titles: { source: "Source", style: "Style", voice: "Voice", language: "Language", music: "Background music" },
    notes: {
      source: ["Website URL, PowerPoint/PDF, or Word", "One language for the video", "Up to 60 seconds"],
      style: ["Professional", "Friendly", "Storytelling"],
      voice: ["Young man", "Young woman", "Deep male", "Mature female", "Play a sample before the video is made"],
      language: ["English", "Simplified Chinese", "Japanese", "Korean", "Spanish", "The other languages need the $59.90 pack"],
      music: ["Tech upbeat", "Warm storytelling", "Calm corporate", "No music"],
    },
    summary: "This video",
    style: "Style",
    voice: "Voice",
    language: "Language",
    music: "Music",
    credits: "Videos left",
    generate: "Generate",
  },
  pack6: {
    titles: { source: "Source", style: "Style", voice: "Voice", language: "Language", music: "Background music" },
    notes: {
      source: ["Website URL, PowerPoint/PDF, or Word", "One language for the video", "Up to 90 seconds"],
      style: ["Professional", "Friendly", "Storytelling"],
      voice: ["Young man", "Young woman", "Deep male", "Mature female", "Play a sample before the video is made"],
      language: ["All 12 languages"],
      music: ["Tech upbeat", "Warm storytelling", "Calm corporate", "No music"],
    },
    summary: "This video",
    style: "Style",
    voice: "Voice",
    language: "Language",
    music: "Music",
    credits: "Videos left",
    generate: "Generate",
  },
};

const zh: Record<CreateTier, CreateCopy> = {
  pack1: {
    titles: { source: "来源", style: "风格", voice: "声音", language: "语言", music: "背景音乐" },
    notes: {
      source: ["网站网址、PowerPoint/PDF 或 Word", "一条视频一种语言", "最长 60 秒"],
      style: ["专业", "亲和和讲故事已锁定"],
      voice: ["女声", "男声"],
      language: ["英语", "简体中文", "其他语言已锁定"],
      music: ["科技动感", "温暖叙事、沉稳商务和无音乐已锁定"],
    },
    summary: "这条视频",
    style: "风格",
    voice: "声音",
    language: "语言",
    music: "音乐",
    credits: "剩余视频",
    generate: "生成",
  },
  pack3: {
    titles: { source: "来源", style: "风格", voice: "声音", language: "语言", music: "背景音乐" },
    notes: {
      source: ["网站网址、PowerPoint/PDF 或 Word", "一条视频一种语言", "最长 60 秒"],
      style: ["专业", "亲和", "讲故事"],
      voice: ["青年男声", "青年女声", "低沉男声", "成熟女声", "制作前可试听"],
      language: ["英语", "简体中文", "日语", "韩语", "西班牙语", "其余语言需要 $59.90 额度包"],
      music: ["科技动感", "温暖叙事", "沉稳商务", "无音乐"],
    },
    summary: "这条视频",
    style: "风格",
    voice: "声音",
    language: "语言",
    music: "音乐",
    credits: "剩余视频",
    generate: "生成",
  },
  pack6: {
    titles: { source: "来源", style: "风格", voice: "声音", language: "语言", music: "背景音乐" },
    notes: {
      source: ["网站网址、PowerPoint/PDF 或 Word", "一条视频一种语言", "最长 90 秒"],
      style: ["专业", "亲和", "讲故事"],
      voice: ["青年男声", "青年女声", "低沉男声", "成熟女声", "制作前可试听"],
      language: ["全部 12 种语言"],
      music: ["科技动感", "温暖叙事", "沉稳商务", "无音乐"],
    },
    summary: "这条视频",
    style: "风格",
    voice: "声音",
    language: "语言",
    music: "音乐",
    credits: "剩余视频",
    generate: "生成",
  },
};

export function createCopy(locale: string, tier: CreateTier): CreateCopy {
  return (locale === "zh-CN" ? zh : en)[tier];
}
