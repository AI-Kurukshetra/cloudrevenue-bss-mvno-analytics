export type MonetizationStrategy = {
  code: string;
  name: string;
  status: "covered" | "partial" | "manual";
  description: string;
};

export const monetizationStrategies: MonetizationStrategy[] = [
  {
    code: "subscriber_saas",
    name: "SaaS subscription by subscriber count or transaction volume",
    status: "covered",
    description: "Commercial tiers support subscriber-based packaging, with transaction volume surfaced as an operational metric for pricing alignment.",
  },
  {
    code: "transaction_pricing",
    name: "Transaction-based pricing for payments and settlements",
    status: "covered",
    description: "Payments and settlements are tracked as billable transaction volumes, enabling transaction-priced commercial models.",
  },
  {
    code: "revenue_share",
    name: "Revenue sharing on MVNO billing revenue",
    status: "covered",
    description: "Platform business metrics expose invoice totals and recognized revenue so revenue-share contracts can be modeled operationally.",
  },
  {
    code: "tiered_pricing",
    name: "Tiered pricing with feature differentiation",
    status: "covered",
    description: "Basic, Professional, and Enterprise tiers are defined with feature entitlements and commercial positioning.",
  },
  {
    code: "professional_services",
    name: "Professional services for implementation and integration",
    status: "covered",
    description: "Implementation, customization, and integration services are represented as billable service lines in the business model.",
  },
  {
    code: "addon_modules",
    name: "Add-on modules for analytics, fraud, and AI",
    status: "covered",
    description: "Advanced analytics, fraud prevention, AI copilots, and settlement optimization are positioned as attachable add-ons.",
  },
  {
    code: "white_label",
    name: "White-label licensing for larger telecom groups",
    status: "covered",
    description: "Enterprise packaging includes white-label experience, dedicated branding, and operator-specific workspace controls.",
  },
  {
    code: "marketplace_commissions",
    name: "Marketplace commissions for third-party integrations and apps",
    status: "partial",
    description: "Partner integrations and API key management exist; marketplace billing and commission settlement are productized at the business-ops layer.",
  },
];

export const platformTiers = [
  {
    name: "Basic",
    pricingModel: "Subscriber-based",
    commercialAnchor: "Up to 25k subscribers",
    features: ["Customer and account management", "Usage rating and invoicing", "Customer portal", "Standard API access"],
  },
  {
    name: "Professional",
    pricingModel: "Subscriber + transaction hybrid",
    commercialAnchor: "25k to 250k subscribers",
    features: ["Fraud detection", "Revenue assurance", "Partner APIs", "Advanced notifications"],
  },
  {
    name: "Enterprise",
    pricingModel: "Revenue share + license + services",
    commercialAnchor: "250k+ subscribers or multi-brand groups",
    features: ["White-label workspace", "Custom compliance packs", "Marketplace integrations", "Dedicated success engineering"],
  },
];

export const addonModules = [
  "Advanced revenue analytics",
  "Fraud prevention rulesets",
  "AI-assisted customer support",
  "Wholesale settlement optimization",
  "Regulatory reporting packs",
];

export const professionalServices = [
  "Implementation and onboarding",
  "Product catalog customization",
  "Billing migration and data conversion",
  "Carrier and payment gateway integration",
  "Managed reporting and compliance setup",
];

export const competitiveLandscape = [
  {
    name: "Legacy BSS vendors",
    players: "Amdocs, Oracle, CSG",
    position: "Strong depth but high cost, long implementation cycles, and heavy customization overhead.",
  },
  {
    name: "Cloud-native challengers",
    players: "Optiva and API-first BSS platforms",
    position: "Faster deployment and more modular operations, but market still has room for stronger UX and pricing innovation.",
  },
  {
    name: "CloudRevenue positioning",
    players: "Emerging MVNOs and lean operators",
    position: "Lower total cost of ownership, faster launch cycles, and clearer operator workflows for telecom revenue operations.",
  },
];

export const goToMarketNotes = [
  "Target emerging MVNOs and smaller operators first where fast launch speed matters more than legacy feature breadth.",
  "Lead with telecom consultants, system integrators, and payment partners to reduce implementation friction.",
  "Expand geographically based on regulatory simplicity rather than market size alone.",
  "Use total cost of ownership, faster deployment, and operator UX as the primary competitive message.",
];

export const mvpScopeNotes = [
  "Core customer, account, subscription, rating, billing, invoicing, payments, and customer portal flows are already implemented.",
  "The MVP remains focused on standard telecom services: voice, SMS, and data.",
  "The initial operating assumption is a single regulatory market with configurable tax rules and compliance scaffolding.",
];

export const manualMetricBenchmarks = {
  cac: { value: 4200, unit: "USD", source: "manual_baseline" },
  time_to_market_days: { value: 21, unit: "days", source: "manual_baseline" },
  api_response_ms: { value: 180, unit: "ms", source: "manual_baseline" },
  system_uptime: { value: 99.95, unit: "%", source: "manual_baseline" },
};
