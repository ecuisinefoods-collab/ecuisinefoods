import {
  BarChart3, BookOpen, Boxes, Bot, CalendarDays, ClipboardList, CreditCard,
  Database, Factory, Handshake, Image as ImageIcon, LayoutDashboard, MapPin, PanelsTopLeft,
  Megaphone, MessageSquare, Package, Receipt, Settings, ShieldCheck, ShoppingBag,
  Store, TicketPercent, TrendingUp, Trophy, Truck, Users, Wallet, type LucideIcon,
} from "lucide-react";

export type AdminTool = {
  label: string;
  href: string;
  description: string;
  action: string;
  icon: LucideIcon;
  roles: string[];
};

export type AdminToolGroup = {
  title: string;
  description: string;
  tools: AdminTool[];
};

export type AdminSection = {
  slug: string;
  href: string;
  label: string;
  shortDescription: string;
  description: string;
  icon: LucideIcon;
  groups: AdminToolGroup[];
};

const allStaffRoles = [
  "owner",
  "store_manager",
  "finance_officer",
  "marketing_manager",
  "order_officer",
  "analyst",
  "affiliate_manager",
];

export const adminSections: AdminSection[] = [
  {
    slug: "sales-fulfilment",
    href: "/admin/sections/sales-fulfilment",
    label: "Sales & Fulfilment",
    shortDescription: "Orders, offline sales, delivery and customer collections",
    description: "Manage customer orders from the website, record sales made outside the website, and coordinate how customers receive and pay for their purchases.",
    icon: ShoppingBag,
    groups: [
      {
        title: "Website orders",
        description: "Review customer orders submitted through the online store.",
        tools: [
          {
            label: "Customer orders",
            href: "/admin/orders",
            description: "View incoming orders, confirm order details, update fulfilment status and track each order through completion.",
            action: "Open customer orders",
            icon: ClipboardList,
            roles: ["owner", "store_manager", "order_officer", "finance_officer", "analyst"],
          },
        ],
      },
      {
        title: "Offline sales",
        description: "Record and review sales completed through channels outside the website.",
        tools: [
          {
            label: "Manual sales records",
            href: "/admin/manual-sales",
            description: "Record walk-in, WhatsApp, agent, retailer and other offline sales, including payment and outstanding balances.",
            action: "Open manual sales",
            icon: Receipt,
            roles: ["owner", "store_manager", "order_officer", "finance_officer", "analyst"],
          },
        ],
      },
      {
        title: "Retail and stockist network",
        description: "Maintain the business directory of approved stockists and retail partners.",
        tools: [
          {
            label: "Stockist directory",
            href: "/admin/stockists",
            description: "Add, update and review stockist details and the locations they serve.",
            action: "Manage stockists",
            icon: Store,
            roles: ["owner", "store_manager"],
          },
        ],
      },
      {
        title: "Delivery and collection",
        description: "Set the available ways customers can receive their orders.",
        tools: [
          {
            label: "Delivery settings",
            href: "/admin/delivery",
            description: "Configure delivery arrangements and the options available to customers.",
            action: "Manage delivery",
            icon: Truck,
            roles: ["owner", "store_manager"],
          },
          {
            label: "Pickup locations",
            href: "/admin/pickups",
            description: "Manage approved pickup points and the details customers need for collection.",
            action: "Manage pickup locations",
            icon: MapPin,
            roles: ["owner", "store_manager"],
          },
        ],
      },
      {
        title: "Checkout and payment settings",
        description: "Control the payment methods customers can select when placing an order.",
        tools: [
          {
            label: "Checkout and payments",
            href: "/admin/payments",
            description: "Manage checkout payment options and related payment settings.",
            action: "Open payment settings",
            icon: CreditCard,
            roles: ["owner", "store_manager"],
          },
        ],
      },
    ],
  },
  {
    slug: "products-supply",
    href: "/admin/sections/products-supply",
    label: "Products & Supply",
    shortDescription: "Inventory, suppliers, procurement and production",
    description: "Manage product availability and the supply operations behind the business—from stock control and supplier purchases to production batches and finished output.",
    icon: Boxes,
    groups: [
      {
        title: "Inventory management",
        description: "Monitor available product stock and keep an accurate record of stock changes.",
        tools: [
          {
            label: "Stock levels and movements",
            href: "/admin/inventory",
            description: "Review current inventory, record permitted stock adjustments and trace product movements.",
            action: "Manage inventory",
            icon: Boxes,
            roles: ["owner", "store_manager", "analyst"],
          },
        ],
      },
      {
        title: "Suppliers and procurement",
        description: "Maintain supplier information and record purchases of ingredients, packaging and other supplies.",
        tools: [
          {
            label: "Suppliers and purchases",
            href: "/admin/procurement",
            description: "Manage supplier records, purchasing activity, received supplies and supplier balances.",
            action: "Manage procurement",
            icon: ShoppingBag,
            roles: ["owner", "store_manager", "finance_officer", "analyst"],
          },
        ],
      },
      {
        title: "Production management",
        description: "Record production activity, material usage and finished batch output.",
        tools: [
          {
            label: "Production batches",
            href: "/admin/production",
            description: "Create and review production batch records, material usage, yield and finished output.",
            action: "Manage production",
            icon: Factory,
            roles: ["owner", "store_manager", "analyst"],
          },
        ],
      },
    ],
  },
  {
    slug: "content-studio",
    href: "/admin/sections/content-studio",
    label: "Content Studio",
    shortDescription: "Website content, product listings, media and campaigns",
    description: "Create and maintain the content customers see across the eCuisinefoods website—from product information and brand pages to website media, promotions and customer offers.",
    icon: PanelsTopLeft,
    groups: [
      {
        title: "Website pages and brand content",
        description: "Manage the main website messaging and the information customers use to understand the brand.",
        tools: [
          {
            label: "Storefront content editor",
            href: "/admin/storefront",
            description: "Update homepage wording, announcements, website content fields and social media links.",
            action: "Manage storefront content",
            icon: LayoutDashboard,
            roles: ["owner", "store_manager"],
          },
          {
            label: "Our Story page editor",
            href: "/admin/story",
            description: "Manage the public Our Story page, approved brand information, team details and page imagery.",
            action: "Manage Our Story",
            icon: BookOpen,
            roles: ["owner", "store_manager"],
          },
        ],
      },
      {
        title: "Website media and creative assets",
        description: "Manage the images and videos displayed across the homepage and Shop experience.",
        tools: [
          {
            label: "Website media library",
            href: "/admin/storefront/media",
            description: "Upload and organise homepage videos, mobile fallback imagery and Shop gallery images.",
            action: "Manage website media",
            icon: ImageIcon,
            roles: ["owner", "marketing_manager"],
          },
        ],
      },
      {
        title: "Product catalogue and listings",
        description: "Manage the product information and catalogue details presented to customers.",
        tools: [
          {
            label: "Product catalogue editor",
            href: "/admin/products",
            description: "Create and update product names, descriptions, images, categories, pack sizes, prices and product availability.",
            action: "Manage product catalogue",
            icon: Package,
            roles: ["owner", "store_manager"],
          },
        ],
      },
      {
        title: "Promotions and customer offers",
        description: "Create and manage the promotional content and discount offers presented to customers.",
        tools: [
          {
            label: "Promotions and banners",
            href: "/admin/promotions",
            description: "Create, update, schedule and arrange promotional banners and campaign slides displayed on the website.",
            action: "Manage promotions",
            icon: Megaphone,
            roles: ["owner", "marketing_manager"],
          },
          {
            label: "Coupons and offers",
            href: "/admin/coupons",
            description: "Create and update discount codes, offer rules, validity periods and customer eligibility.",
            action: "Manage coupons and offers",
            icon: TicketPercent,
            roles: ["owner", "marketing_manager"],
          },
        ],
      },
    ],
  },
  {
    slug: "growth-brand",
    href: "/admin/sections/growth-brand",
    label: "Growth & Brand",
    shortDescription: "Customer feedback and business relationships",
    description: "Manage customer feedback and incoming partnership opportunities that support trust, customer relationships and brand growth.",
    icon: Megaphone,
    groups: [
      {
        title: "Customer and partner relationships",
        description: "Review customer feedback and respond to enquiries from potential business partners.",
        tools: [
          {
            label: "Customer reviews",
            href: "/admin/reviews",
            description: "Review and manage feedback submitted by customers.",
            action: "Review customer feedback",
            icon: MessageSquare,
            roles: allStaffRoles,
          },
          {
            label: "Partnership enquiries",
            href: "/admin/partnerships",
            description: "Review and respond to business partnership and collaboration enquiries.",
            action: "View partnership enquiries",
            icon: Handshake,
            roles: ["owner", "store_manager", "marketing_manager"],
          },
        ],
      },
    ],
  },
  {
    slug: "affiliate-programme",
    href: "/admin/sections/affiliate-programme",
    label: "Affiliate Programme",
    shortDescription: "Applications, affiliate accounts, verified sales and payouts",
    description: "Manage the affiliate programme from application review and account administration to sales verification, performance tracking, commissions and payouts.",
    icon: Users,
    groups: [
      {
        title: "Applications and onboarding",
        description: "Review people applying to join the affiliate programme.",
        tools: [
          {
            label: "Affiliate applications",
            href: "/admin/affiliates",
            description: "Review submitted applications and approve or decline applicants.",
            action: "Review applications",
            icon: ClipboardList,
            roles: ["owner", "store_manager", "marketing_manager"],
          },
        ],
      },
      {
        title: "Affiliate accounts and support",
        description: "Manage affiliate profiles, account status, appeals and programme information.",
        tools: [
          {
            label: "Affiliate accounts",
            href: "/admin/affiliate-manager",
            description: "View affiliate profiles and manage account status and operational details.",
            action: "Manage affiliate accounts",
            icon: Users,
            roles: ["owner", "affiliate_manager"],
          },
          {
            label: "Appeals and account history",
            href: "/admin/affiliate-appeals",
            description: "Review affiliate appeals and access relevant account history.",
            action: "Review appeals",
            icon: ShieldCheck,
            roles: ["owner", "store_manager", "marketing_manager"],
          },
          {
            label: "Programme settings and resources",
            href: "/admin/affiliate-community",
            description: "Manage affiliate programme settings, announcements and shared training resources.",
            action: "Manage programme settings",
            icon: Settings,
            roles: ["owner"],
          },
        ],
      },
      {
        title: "Sales and performance",
        description: "Verify affiliate sales and monitor performance against programme targets.",
        tools: [
          {
            label: "Affiliate sales verification",
            href: "/admin/affiliate-sales",
            description: "Review sales submitted by affiliates and verify the supporting evidence.",
            action: "Verify affiliate sales",
            icon: Receipt,
            roles: ["owner"],
          },
          {
            label: "Targets and rewards",
            href: "/admin/affiliate-performance",
            description: "Set and monitor performance targets, levels and reward records.",
            action: "Manage targets and rewards",
            icon: Trophy,
            roles: ["owner"],
          },
          {
            label: "Affiliate stock transfers",
            href: "/admin/affiliate-stock",
            description: "Record and review product stock transferred to affiliates.",
            action: "Manage stock transfers",
            icon: Boxes,
            roles: ["owner"],
          },
        ],
      },
      {
        title: "Commissions and payouts",
        description: "Review affiliate earnings and manage payout records.",
        tools: [
          {
            label: "Commissions and settlements",
            href: "/admin/affiliates/commissions",
            description: "Review commission calculations, settlement records and outstanding amounts.",
            action: "Review commissions",
            icon: Wallet,
            roles: ["owner", "store_manager", "marketing_manager", "finance_officer", "analyst"],
          },
          {
            label: "Payout administration",
            href: "/admin/affiliate-payouts",
            description: "Manage affiliate payout records and payment processing.",
            action: "Manage payouts",
            icon: CreditCard,
            roles: ["owner"],
          },
        ],
      },
    ],
  },
  {
    slug: "finance-insights",
    href: "/admin/sections/finance-insights",
    label: "Finance & Insights",
    shortDescription: "Financial records, reporting and business performance",
    description: "Record and review business financial activity, understand sales performance and access the reports used to monitor the financial health of the business.",
    icon: Wallet,
    groups: [
      {
        title: "Board reporting",
        description: "Open a presentation-ready summary of recorded financial performance and the information still needed for complete board reporting.",
        tools: [
          {
            label: "Board financial dashboard",
            href: "/admin/finance-insights/dashboard",
            description: "Present tracked sales, financial reporting coverage and the records required to complete a reliable board financial pack.",
            action: "Open board dashboard",
            icon: LayoutDashboard,
            roles: ["owner", "finance_officer", "analyst"],
          },
        ],
      },
      {
        title: "Financial records",
        description: "Access the main finance workspace for recording and reviewing business money movement.",
        tools: [
          {
            label: "Financial management",
            href: "/admin/finance",
            description: "Record and review income, expenses, transfers, balances and financial approvals.",
            action: "Open financial management",
            icon: Wallet,
            roles: ["owner", "finance_officer", "analyst"],
          },
        ],
      },
      {
        title: "Reporting and analysis",
        description: "Review business performance and historical sales information.",
        tools: [
          {
            label: "Business performance analytics",
            href: "/admin/analytics",
            description: "Analyse sales and other available business performance information.",
            action: "View business analytics",
            icon: BarChart3,
            roles: ["owner", "store_manager", "finance_officer", "analyst"],
          },
          {
            label: "Historical sales records",
            href: "/admin/sales-counter",
            description: "Review and manage the historical sales figures recorded for the business.",
            action: "View historical sales",
            icon: TrendingUp,
            roles: ["owner"],
          },
        ],
      },
      {
        title: "Data exports and backups",
        description: "Download supported business information for reporting and record keeping.",
        tools: [
          {
            label: "Data exports and backups",
            href: "/admin/exports",
            description: "Export available business records and access supported backup tools.",
            action: "Open data exports",
            icon: Database,
            roles: ["owner"],
          },
        ],
      },
    ],
  },
  {
    slug: "people-system",
    href: "/admin/sections/people-system",
    label: "People & System",
    shortDescription: "Staff activities, team permissions and internal tools",
    description: "Manage the people and internal systems that support daily operations, including staff tasks, admin access and business knowledge resources.",
    icon: ShieldCheck,
    groups: [
      {
        title: "Data governance and maintenance",
        description: "Correct accidental operational entries and manage controlled business-data maintenance.",
        tools: [
          {
            label: "Data Management",
            href: "/admin/data-management",
            description: "Review and delete eligible mistaken orders or offline sales, inspect reset scope, and securely archive operational data before a Founder-only reset.",
            action: "Manage business data",
            icon: Database,
            roles: ["owner"],
          },
        ],
      },
      {
        title: "Staff activities and tasks",
        description: "View and coordinate work assigned across the business.",
        tools: [
          {
            label: "Staff tasks and activities",
            href: "/admin/activities",
            description: "Review assigned tasks, activity updates and completion records.",
            action: "Open staff activities",
            icon: CalendarDays,
            roles: allStaffRoles,
          },
        ],
      },
      {
        title: "Team access and permissions",
        description: "Control who can sign in to the admin workspace and what each role can access.",
        tools: [
          {
            label: "Team members and permissions",
            href: "/admin/team",
            description: "Manage admin team members, assigned roles and access permissions.",
            action: "Manage team access",
            icon: ShieldCheck,
            roles: ["owner"],
          },
        ],
      },
      {
        title: "Internal business tools",
        description: "Access the internal assistant and the reference information it can use.",
        tools: [
          {
            label: "Internal AI assistant",
            href: "/admin/assistant",
            description: "Open the internal assistant for supported business tasks.",
            action: "Open AI assistant",
            icon: Bot,
            roles: ["owner", "store_manager", "order_officer"],
          },
          {
            label: "AI knowledge library",
            href: "/admin/assistant/knowledge",
            description: "Manage reference information available to the internal assistant.",
            action: "Manage knowledge library",
            icon: BookOpen,
            roles: ["owner", "store_manager"],
          },
        ],
      },
    ],
  },
];

export function getVisibleAdminSections(role: string): AdminSection[] {
  if (!role) return [];
  return adminSections.filter(section =>
    section.groups.some(group =>
      group.tools.some(tool => tool.roles.includes(role))
    )
  );
}

export function getVisibleAdminTools(section: AdminSection, role: string): AdminToolGroup[] {
  return section.groups
    .map(group => ({
      ...group,
      tools: group.tools.filter(tool => tool.roles.includes(role)),
    }))
    .filter(group => group.tools.length > 0);
}

export function getRoleLabel(role: string): string {
  const labels: Record<string, string> = {
    owner: "Founder",
    store_manager: "Store manager",
    finance_officer: "Finance officer",
    marketing_manager: "Marketing manager",
    order_officer: "Order officer",
    analyst: "Business analyst",
    affiliate_manager: "Affiliate manager",
  };
  return labels[role] || role.replaceAll("_", " ");
}
