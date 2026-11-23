export type Dictionary = {
  meta: { title: string; description: string; ogTitle: string };
  nav: {
    how: string;
    samples: string;
    features: string;
    pricing: string;
    faq: string;
    login: string;
    signup: string;
    dashboard: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    urlLabel: string;
    urlPlaceholder: string;
    urlCta: string;
    uploadCta: string;
    note: string;
  };
  how: {
    eyebrow: string;
    title: string;
    steps: { title: string; body: string }[];
  };
  samples: {
    eyebrow: string;
    title: string;
    intro: string;
    placeholder: string;
    items: { title: string; caption: string; format: string; language: string }[];
  };
  features: {
    eyebrow: string;
    title: string;
    items: { title: string; body: string }[];
  };
  pricing: {
    eyebrow: string;
    title: string;
    note: string;
    oneTime: string;
    perMonth: string;
    cta: string;
    popular: string;
    videos: string;
    videoOne: string;
    oneLanguage: string;
    bothLanguages: string;
    bothFormats: string;
    logo: string;
    endCard: string;
    names: { single: string; starter: string; pro: string };
    blurbs: { single: string; starter: string; pro: string };
  };
  faq: { eyebrow: string; title: string; items: { q: string; a: string }[] };
  footer: { blurb: string; company: string; rights: string; contact: string };
  auth: {
    loginTitle: string;
    signupTitle: string;
    email: string;
    password: string;
    name: string;
    loginCta: string;
    signupCta: string;
    magicCta: string;
    magicHint: string;
    noAccount: string;
    hasAccount: string;
    badLogin: string;
    magicLocal: string;
    passwordRule: string;
  };
  app: {
    credits: string;
    tier: string;
    newVideo: string;
    jobs: string;
    empty: string;
    logout: string;
    billing: string;
    status: Record<string, string>;
    notConfiguredTitle: string;
    notConfiguredBody: string;
  };
  start: {
    title: string;
    intro: string;
    urlLabel: string;
    fileLabel: string;
    languages: string;
    languageHint: string;
    submit: string;
    needAccount: string;
  };
  job: {
    scriptTitle: string;
    narration: string;
    caption: string;
    focus: string;
    save: string;
    render: string;
    rendering: string;
    download: string;
    landscape: string;
    portrait: string;
    failed: string;
    retry: string;
    endCard: string;
    headline: string;
    url: string;
    contact: string;
    back: string;
    provider: string;
    noCredits: string;
  };
  checkout: {
    successTitle: string;
    successBody: string;
    cancelTitle: string;
    cancelBody: string;
    stripeMissing: string;
    backPricing: string;
    toDashboard: string;
  };
};
