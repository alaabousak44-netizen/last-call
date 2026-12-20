import type { OfferCategory, OfferStatus, ReservationStatus } from "./types";

export const UI_COPY = {
  brand: {
    name: "LastCall",
    tagline: "Save good food. Pay less. Support local kitchens.",
    description:
      "LastCall connects neighborhood bakeries, cafes, restaurants, and grocers across Turkey with customers rescuing fresh surplus food at up to 60% off.",
  },
  nav: {
    explore: "Explore Offers",
    howItWorks: "How It Works",
    forPartners: "For Businesses",
    customerDashboard: "My Reservations",
    partnerDashboard: "Partner Studio",
    newOffer: "Post Offer",
    login: "Sign In",
    register: "Join LastCall",
    logout: "Sign Out",
  },
  categories: {
    BAKERY: {
      label: "Bakery",
      subtitle: "Simit, village bread & warm loaves",
    },
    MEALS: {
      label: "Meals",
      subtitle: "Chef plates, bowls & prepared dinners",
    },
    PASTRIES: {
      label: "Pastries",
      subtitle: "Baklava, künefe & fine Turkish sweets",
    },
    GROCERIES: {
      label: "Groceries",
      subtitle: "Seasonal produce & pantry crates",
    },
    OTHER: {
      label: "Other",
      subtitle: "Deli surprises, juices & specialty bags",
    },
  } satisfies Record<OfferCategory, { label: string; subtitle: string }>,
  offerStatus: {
    ACTIVE: "Live",
    DRAFT: "Draft",
    PAUSED: "Paused",
    ARCHIVED: "Archived",
  } satisfies Record<OfferStatus, string>,
  reservationStatus: {
    RESERVED: "Ready for Pickup",
    PICKED_UP: "Collected",
    CANCELLED: "Cancelled",
    EXPIRED: "Expired",
  } satisfies Record<ReservationStatus, string>,
  home: {
    badge: "Istanbul • Izmir • Ankara • Local Food Rescue",
    heroTitle: "Fresh local surplus, rescued before closing time.",
    heroSubtitle:
      "Reserve unsold artisan bread, prepared meals, pastries, and market baskets from neighborhood food spots at 40–60% off—then pay directly at pickup in Turkish Lira.",
    searchPlaceholder: "Search simit, baklava, mantı, bakery name...",
    searchCta: "Find Offers",
    featuredHeading: "Fresh on LastCall right now",
    featuredSubheading: "Live surplus baskets posted by partner businesses ready for collection.",
    howItWorksHeading: "Three effortless steps from kitchen to table",
    steps: [
      {
        number: "01",
        title: "Local spots post daily surplus",
        description:
          "Bakeries, restaurants, and grocers list unsold portions with discounted lira prices and a clear pickup window.",
      },
      {
        number: "02",
        title: "Reserve online in seconds",
        description:
          "Choose your quantity, lock in your basket immediately, and receive a unique LastCall pickup code—no card required.",
      },
      {
        number: "03",
        title: "Collect & pay at the counter",
        description:
          "Show your pickup code during the collection window, pay the business directly in Turkish Lira, and enjoy quality food saved from waste.",
      },
    ],
    partnerBannerTitle: "Own a bakery, café, restaurant, or market?",
    partnerBannerSubtitle:
      "Turn end-of-day surplus into recovered revenue and introduce new local regulars to your craft—with zero upfront fees.",
    partnerBannerCta: "Register Your Business",
  },
  explore: {
    title: "Explore surplus food offers",
    subtitle: "Discover active discounted baskets available for pickup today across Turkey.",
    emptyTitle: "No surplus offers match your filters",
    emptyBody:
      "Try clearing your search terms or switching categories to explore other neighborhood kitchens.",
    clearFilters: "Reset all filters",
  },
  auth: {
    loginTitle: "Welcome back to LastCall",
    loginSubtitle: "Sign in to manage reservations, check pickup codes, or publish surplus offers.",
    registerTitle: "Create your LastCall account",
    registerSubtitle: "Join as a customer rescuing local meals or register your food business.",
    customerRoleLabel: "I want to rescue food",
    partnerRoleLabel: "I run a food business",
  },
  dashboard: {
    customerTitle: "My Reservations",
    customerSubtitle: "Track your active pickup codes, upcoming collection windows, and food rescued.",
    partnerTitle: "Partner Studio",
    partnerSubtitle: "Manage your live surplus offers, verify customer pickup codes, and track recovery.",
  },
} as const;
