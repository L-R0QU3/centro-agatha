import type { Messages } from "./es";

/** English translations. Must keep the same shape as es.ts (checked by TypeScript). */
export const en: Messages = {
  meta: {
    siteTitle: "Centro Agatha",
    homeTitle: "Centro Agatha · Online and in-person psychotherapy",
    therapistsTitle: "Our therapists · Centro Agatha",
    notFoundTitle: "Page not found · Centro Agatha",
  },
  a11y: {
    skipToContent: "Skip to content",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    mainNav: "Main navigation",
    changeLanguage: "Change language",
  },
  nav: {
    home: "Home",
    therapists: "Therapists",
    match: "Find YOUR therapist",
    blog: "Blog",
    contact: "Contact",
    book: "Book a session",
  },
  common: {
    demo: "Demo",
    demoTitle: "Demo data: fictional content created for this portfolio",
    loading: "Loading…",
    retry: "Try again",
    errorTitle: "We couldn't load this information",
    errorText: "Check your connection or try again in a few seconds.",
    backHome: "Back to home",
    seeMore: "See more",
    yearsExperience_one: "{{count}} year of experience",
    yearsExperience_other: "{{count}} years of experience",
  },
  ageGroups: {
    child: "Children",
    teen: "Teens",
    adult: "Adults",
  },
  modalities: {
    online: "Online",
    presential: "In person",
  },
  languages: {
    es: "Spanish",
    en: "English",
  },
  home: {
    hero: {
      eyebrow: "Psychotherapy center · Providencia, Santiago",
      title: "Welcome to your space",
      text: "Together we'll find a therapist who fits your needs, so you can build a bond that creates a safe, close and caring space for your process.",
      ctaMatch: "Find YOUR therapist",
      ctaBook: "Book a session",
      quote:
        "Psychotherapy is a confrontation with oneself, where rather than a struggle, there must be a reconciliation",
      quoteAuthor: "Viktor Frankl",
    },
    community: {
      title: "Our community invites you to:",
      intro:
        "At Centro Agatha we are committed to making YOUR experience different. Our team hopes you can begin your process in a safe space built together, where you can share your needs and work on what brought you here.",
      missionLabel: "Mission",
      mission:
        "To support each person's mental health through harmony, in a safe, warm space that we build together.",
      visionLabel: "Vision",
      vision:
        "To be a therapeutic community recognized for innovation, professional care and an integral, personalized approach.",
      values: [
        "Building, together, a safe and suitable space for our community",
        "Offering an integral and personalized approach to every client",
        "Nurturing an environment of innovation and professional care for our team",
      ],
    },
    proposals: {
      title: "What we offer",
      items: [
        "Video call and in-person sessions",
        "Full attention to your process",
        "A safe space",
        "Different areas to address your needs",
        "Social responsibility",
      ],
    },
    experience: {
      title: "Your experience with psychotherapy",
      text1:
        "Daring to start therapy isn't always easy. That's why we want to walk with you as you begin your own process, or your child's.",
      text2:
        "Through our Enlace Vincular service, we hope you can connect with the right therapist for the needs of your new process.",
      linkTitle: "Enlace Vincular",
      linkText:
        "If you still have questions, we offer a free, personalized consultation before you start, to help you choose your next therapist.",
      linkCta: "Request a free consultation",
    },
    team: {
      title: "Our therapists",
      points: [
        "Our therapists work under clinical supervision, which lets us approach each case in a complementary way.",
        "Psychotherapists specialized in different areas, working with children, teens and adults.",
        "Our therapeutic community supports each client through learning, growth and caring for their distress.",
        "Every member of our team is chosen according to the vision that shapes our community.",
      ],
      cta: "Meet the whole team",
    },
    care: {
      title: "How we work",
      items: [
        {
          title: "Online and in-person therapy",
          text: "Adapted to your needs and preferences, from a place of trust and growth for your wellbeing.",
        },
        {
          title: "Psychological support",
          text: "We help you understand your inner world and move forward in your process alongside a professional.",
        },
        {
          title: "Care with other health professionals",
          text: "Multidisciplinary care that promotes wellbeing in a safe space, aligned with the center's approach.",
        },
        {
          title: "Talks and workshops",
          text: "Sessions designed to give you practical tools and useful knowledge for your mental wellbeing.",
        },
      ],
    },
    testimonials: {
      title: "What people say",
      note: "Demo testimonials, written for this portfolio project.",
    },
    quoteBand: "Personal wellbeing is a gift only you can give yourself",
    location: {
      title: "Where and when",
      address: "Address",
      hours: "Opening hours",
      contact: "Contact",
      map: "View on map",
      closed: "Closed",
    },
  },
  therapists: {
    title: "Our therapists",
    intro:
      "A team of psychotherapists under clinical supervision, specialized in different areas and stages of life.",
    demoNotice:
      "These profiles are fictional and were created for this portfolio project. They are not the center's real team.",
    filters: {
      title: "Filter",
      ageGroup: "Who is it for?",
      modality: "Format",
      topic: "Topic",
      anyTopic: "All topics",
      all: "All",
      clear: "Clear filters",
    },
    results_one: "{{count}} therapist",
    results_other: "{{count}} therapists",
    emptyTitle: "No therapists match those filters",
    emptyText:
      "Try removing a filter or write to us: with Enlace Vincular we'll help you choose, free of charge.",
    viewProfile: "View profile",
    supervisor: "Clinical supervisor",
    englishSessions: "Sessions in English",
    couples: "Couples therapy",
  },
  profile: {
    back: "Back to the team",
    about: "About their work",
    approach: "Approach",
    attends: "Works with",
    modality: "Format",
    languages: "Languages",
    topics: "Topics they work with",
    schedule: "Weekly reference schedule",
    scheduleNote: "Bookable time slots are shown in the online scheduler.",
    book: "Book with {{name}}",
    notFoundTitle: "We couldn't find this profile",
    notFoundText: "The link may be wrong or the profile may no longer be available.",
  },
  comingSoon: {
    title: "Coming soon",
    text: "This section is under construction and will arrive in an upcoming phase of the project.",
    phases: {
      match: "The Match system to find your therapist arrives in phase 4.",
      agenda: "Online booking arrives in phase 5.",
      blog: "The blog and resources arrive in phase 7.",
      contact: "The contact form arrives in phase 7.",
    },
  },
  notFound: {
    title: "Page not found",
    text: "The page you're looking for doesn't exist or has moved.",
  },
  footer: {
    tagline: "Supporting your mental health through harmony",
    explore: "Explore",
    visit: "Visit us",
    write: "Write to us",
    demoContact: "Fictional email and WhatsApp (demo)",
    disclaimer: "Portfolio project — not the center's official website",
    credits:
      "Proposal developed for Centro Agatha in 2024 with Innovo Soluciones, rebuilt with my current stack by",
  },
};
