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
  perks: string[];
  aspectTitle: string;
  aspectBoth: string;
  aspectOne: string;
  brandTitle: string;
  brandLocked: string;
};

const en: Record<CreateTier, CreateCopy> = {
  pack1: {
    titles: { source: "Source", style: "Style", voice: "Voice", language: "Language", music: "Background music" },
    notes: {
      source: ["Website URL, PowerPoint/PDF, or Word", "One language for the video", "Up to 60 seconds"],
      style: ["Professional", "Friendly and Storytelling are locked"],
      voice: ["Female", "Male"],
      language: ["English", "Simplified Chinese", "Other languages are locked"],
      music: ["Random (auto), or 2 tech tracks", "Warm and corporate tracks are locked"],
    },
    summary: "This video",
    style: "Style",
    voice: "Voice",
    language: "Language",
    music: "Music",
    credits: "Videos left",
    generate: "Generate",
    perks: ["One aspect: 16:9 or 9:16", "SRT subtitle file", "Edit the narration before render", "End card: Made with XOOMOTION"],
    aspectTitle: "Aspect",
    aspectBoth: "16:9 and 9:16 are delivered together on the $24.90 and $59.90 packs.",
    aspectOne: "This pack delivers one shape. Pick landscape or portrait.",
    brandTitle: "Brand",
    brandLocked: "A logo on a white plate and a brand colour need the $59.90 pack.",
  },
  pack3: {
    titles: { source: "Source", style: "Style", voice: "Voice", language: "Language", music: "Background music" },
    notes: {
      source: ["Website URL, PowerPoint/PDF, or Word", "One language for the video", "Up to 60 seconds"],
      style: ["Professional", "Friendly", "Storytelling"],
      voice: ["Young man", "Young woman", "Deep male", "Mature female", "Play a sample before the video is made"],
      language: ["English", "Simplified Chinese", "Japanese", "Korean", "Spanish", "The other languages need the $59.90 pack"],
      music: ["Random (auto)", "2 tech tracks", "2 warm tracks", "Corporate tracks need the $59.90 pack"],
    },
    summary: "This video",
    style: "Style",
    voice: "Voice",
    language: "Language",
    music: "Music",
    credits: "Videos left",
    generate: "Generate",
    perks: ["16:9 and 9:16 together", "SRT subtitle file", "Edit the narration before render", "One free re-generate", "No XOOMOTION end card"],
    aspectTitle: "Aspect",
    aspectBoth: "16:9 and 9:16 are delivered together.",
    aspectOne: "This pack delivers one shape.",
    brandTitle: "Brand",
    brandLocked: "A logo on a white plate and a brand colour need the $59.90 pack.",
  },
  pack6: {
    titles: { source: "Source", style: "Style", voice: "Voice", language: "Language", music: "Background music" },
    notes: {
      source: ["Website URL, PowerPoint/PDF, or Word", "One language for the video", "Up to 90 seconds"],
      style: ["Professional", "Friendly", "Storytelling"],
      voice: ["Young man", "Young woman", "Deep male", "Mature female", "Play a sample before the video is made"],
      language: ["All 12 languages"],
      music: ["Random (auto)", "2 tech tracks", "2 warm tracks", "2 corporate tracks"],
    },
    summary: "This video",
    style: "Style",
    voice: "Voice",
    language: "Language",
    music: "Music",
    credits: "Videos left",
    generate: "Generate",
    perks: ["16:9 and 9:16 together", "SRT subtitle file", "Edit the narration before render", "One free re-generate", "No XOOMOTION end card", "Your logo and brand colour"],
    aspectTitle: "Aspect",
    aspectBoth: "16:9 and 9:16 are delivered together.",
    aspectOne: "This pack delivers one shape.",
    brandTitle: "Brand",
    brandLocked: "A logo on a white plate and a brand colour need the $59.90 pack.",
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
      music: ["随机（自动），或 2 首科技", "温暖和商务已锁定"],
    },
    summary: "这条视频",
    style: "风格",
    voice: "声音",
    language: "语言",
    music: "音乐",
    credits: "剩余视频",
    generate: "生成",
    perks: ["只出一种画幅：16:9 或 9:16", "自动字幕文件 SRT", "旁白文稿可修改", "含 XOOMOTION 片尾"],
    aspectTitle: "画幅",
    aspectBoth: "$24.90 和 $59.90 会同时给出横版和竖版。",
    aspectOne: "这个额度包只出一种画幅。请选择横版或竖版。",
    brandTitle: "品牌",
    brandLocked: "右下角白色底托上的 Logo 和品牌色需要 $59.90 额度包。",
  },
  pack3: {
    titles: { source: "来源", style: "风格", voice: "声音", language: "语言", music: "背景音乐" },
    notes: {
      source: ["网站网址、PowerPoint/PDF 或 Word", "一条视频一种语言", "最长 60 秒"],
      style: ["专业", "亲和", "讲故事"],
      voice: ["青年男声", "青年女声", "低沉男声", "成熟女声", "制作前可试听"],
      language: ["英语", "简体中文", "日语", "韩语", "西班牙语", "其余语言需要 $59.90 额度包"],
      music: ["随机（自动）", "2 首科技", "2 首温暖", "商务需要 $59.90 额度包"],
    },
    summary: "这条视频",
    style: "风格",
    voice: "声音",
    language: "语言",
    music: "音乐",
    credits: "剩余视频",
    generate: "生成",
    perks: ["横版+竖版同时出", "自动字幕文件 SRT", "旁白文稿可修改", "免费重做一次", "无水印片尾"],
    aspectTitle: "画幅",
    aspectBoth: "横版 16:9 和竖版 9:16 会一起交付。",
    aspectOne: "这个额度包只出一种画幅。",
    brandTitle: "品牌",
    brandLocked: "右下角白色底托上的 Logo 和品牌色需要 $59.90 额度包。",
  },
  pack6: {
    titles: { source: "来源", style: "风格", voice: "声音", language: "语言", music: "背景音乐" },
    notes: {
      source: ["网站网址、PowerPoint/PDF 或 Word", "一条视频一种语言", "最长 90 秒"],
      style: ["专业", "亲和", "讲故事"],
      voice: ["青年男声", "青年女声", "低沉男声", "成熟女声", "制作前可试听"],
      language: ["全部 12 种语言"],
      music: ["随机（自动）", "2 首科技", "2 首温暖", "2 首商务"],
    },
    summary: "这条视频",
    style: "风格",
    voice: "声音",
    language: "语言",
    music: "音乐",
    credits: "剩余视频",
    generate: "生成",
    perks: ["横版+竖版同时出", "自动字幕文件 SRT", "旁白文稿可修改", "免费重做一次", "无水印片尾", "上传自己的 Logo 和品牌色"],
    aspectTitle: "画幅",
    aspectBoth: "横版 16:9 和竖版 9:16 会一起交付。",
    aspectOne: "这个额度包只出一种画幅。",
    brandTitle: "品牌",
    brandLocked: "右下角白色底托上的 Logo 和品牌色需要 $59.90 额度包。",
  },
};

export function createCopy(locale: string, tier: CreateTier): CreateCopy {
  return (locale === "zh-CN" ? zh : en)[tier];
}
