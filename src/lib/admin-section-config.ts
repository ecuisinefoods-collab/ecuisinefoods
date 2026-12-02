import {
  BarChart3, BookOpen, Boxes, CalendarDays, ClipboardList, CreditCard, Database, Factory,
  Handshake, Image as ImageIcon, LayoutDashboard, MapPin, Megaphone, MessageSquare,
  Package, Receipt, Settings, ShieldCheck, ShoppingBag, Store, TicketPercent,
  TrendingUp, Trophy, Truck, Users, Wallet, Bot, type LucideIcon,
} from "lucide-react";

export type AdminTool = { label: string; href: string; description: string; icon: LucideIcon; roles: string[] };
export type AdminToolGroup = { title: string; description: string; tools: AdminTool[] };
export type AdminSection = {
  slug: string; href: string; label: string; shortDescription: string; description: string;
  icon: LucideIcon; accent: "green" | "purple" | "gold" | "blue" | "sage" | "slate";
  groups: AdminToolGroup[];
};
const allStaffRoles = ["owner","store_manager","finance_officer","marketing_manager","order_officer","analyst","affiliate_manager"];

export const adminSections: AdminSection[] = [
  { slug:"sales-fulfilment", href:"/admin/sections/sales-fulfilment", label:"Sales & Fulfilment", shortDescription:"Orders, sales, delivery and collections", description:"Manage customer orders and offline sales, coordinate your sales network, and keep delivery and payment settings organised.", icon:ShoppingBag, accent:"green", groups:[
    { title:"Orders & sales", description:"Manage orders from the website and sales recorded outside the store.", tools:[
      { label:"Customer orders", href:"/admin/orders", description:"Review incoming website orders, update order progress and manage fulfilment.", icon:ClipboardList, roles:["owner","store_manager","order_officer","finance_officer","analyst"] },
      { label:"Manual sales", href:"/admin/manual-sales", description:"Record offline sales, payment details, customer balances and sales returns.", icon:Receipt, roles:["owner","store_manager","order_officer","finance_officer","analyst"] },
    ]},
    { title:"Sales network", description:"Keep track of the retail and stockist network.", tools:[
      { label:"Stockist directory", href:"/admin/stockists", description:"Manage stockist records and the locations serving customers.", icon:Store, roles:["owner","store_manager"] },
    ]},
    { title:"Delivery & collection", description:"Configure how customers receive their orders.", tools:[
      { label:"Delivery setup", href:"/admin/delivery", description:"Manage delivery options and fulfilment arrangements.", icon:Truck, roles:["owner","store_manager"] },
      { label:"Pickup locations", href:"/admin/pickups", description:"Manage available pickup points and collection information.", icon:MapPin, roles:["owner","store_manager"] },
    ]},
    { title:"Checkout & payments", description:"Control the payment options presented during checkout.", tools:[
      { label:"Checkout & payment settings", href:"/admin/payments", description:"Manage checkout payment methods and related settings.", icon:CreditCard, roles:["owner","store_manager"] },
    ]},
  ]},
  { slug:"products-supply", href:"/admin/sections/products-supply", label:"Products & Supply", shortDescription:"Catalogue, inventory, procurement and production", description:"Manage the product catalogue and the operational flow that keeps products available, from stock control and supplier purchases to production batches.", icon:Boxes, accent:"sage", groups:[
    { title:"Product catalogue", description:"Maintain the products and pack sizes offered to customers.", tools:[
      { label:"Products & pack sizes", href:"/admin/products", description:"Manage product information, variants, pack sizes and pricing.", icon:Package, roles:["owner","store_manager"] },
    ]},
    { title:"Inventory control", description:"Monitor stock availability and movements.", tools:[
      { label:"Inventory & stock movements", href:"/admin/inventory", description:"Review stock levels, stock adjustments and movement history.", icon:Boxes, roles:["owner","store_manager","analyst"] },
    ]},
    { title:"Procurement & production", description:"Coordinate raw materials, suppliers and manufacturing activity.", tools:[
      { label:"Procurement & suppliers", href:"/admin/procurement", description:"Record purchases, manage suppliers and monitor supplier balances.", icon:ShoppingBag, roles:["owner","store_manager","finance_officer","analyst"] },
      { label:"Production & batches", href:"/admin/production", description:"Plan and record production batches, ingredient usage and output.", icon:Factory, roles:["owner","store_manager","analyst"] },
    ]},
  ]},
  { slug:"growth-brand", href:"/admin/sections/growth-brand", label:"Growth & Brand", shortDescription:"Marketing, storefront and customer engagement", description:"Manage how customers discover, understand and engage with the brand across the online storefront and marketing channels.", icon:Megaphone, accent:"purple", groups:[
    { title:"Storefront & brand content", description:"Keep the online storefront and brand information current.", tools:[
      { label:"Storefront editor", href:"/admin/storefront", description:"Manage key storefront content and presentation.", icon:LayoutDashboard, roles:["owner","store_manager"] },
      { label:"Media library", href:"/admin/storefront/media", description:"Organise images and other media used across the storefront.", icon:ImageIcon, roles:["owner","store_manager","marketing_manager"] },
      { label:"Our Story editor", href:"/admin/story", description:"Manage the brand story and related website content.", icon:BookOpen, roles:["owner","store_manager"] },
    ]},
    { title:"Marketing & promotions", description:"Manage promotional activity and customer offers.", tools:[
      { label:"Promotions & banners", href:"/admin/promotions", description:"Create and manage promotional content shown to customers.", icon:Megaphone, roles:["owner","marketing_manager"] },
      { label:"Coupons & offers", href:"/admin/coupons", description:"Manage discount codes and customer offers.", icon:TicketPercent, roles:["owner","marketing_manager"] },
    ]},
    { title:"Customer relationships", description:"Review customer feedback and incoming business enquiries.", tools:[
      { label:"Customer reviews", href:"/admin/reviews", description:"Review and manage customer feedback submitted through the website.", icon:MessageSquare, roles:allStaffRoles },
      { label:"Partnership enquiries", href:"/admin/partnerships", description:"Review partnership and collaboration enquiries.", icon:Handshake, roles:["owner","store_manager","marketing_manager"] },
    ]},
  ]},
  { slug:"affiliate-programme", href:"/admin/sections/affiliate-programme", label:"Affiliate Programme", shortDescription:"Affiliate onboarding, sales and performance", description:"Run the affiliate programme from one dedicated workspace, including applications, affiliate accounts, verified sales, performance, settlements and programme settings.", icon:Users, accent:"gold", groups:[
    { title:"Applications & onboarding", description:"Review applicants and manage programme entry.", tools:[
      { label:"Applications & approvals", href:"/admin/affiliates", description:"Review affiliate applications and approve eligible applicants.", icon:ClipboardList, roles:["owner","store_manager","marketing_manager"] },
    ]},
    { title:"Affiliate management", description:"Manage affiliate accounts, support cases and programme configuration.", tools:[
      { label:"Affiliate team & account controls", href:"/admin/affiliate-manager", description:"Manage affiliate profiles, account status and operational details.", icon:Users, roles:["owner","affiliate_manager"] },
      { label:"Appeals & account history", href:"/admin/affiliate-appeals", description:"Review affiliate appeals and account history.", icon:ShieldCheck, roles:["owner","store_manager","marketing_manager"] },
      { label:"Portal & programme settings", href:"/admin/affiliate-community", description:"Manage affiliate portal settings, announcements and programme resources.", icon:Settings, roles:["owner"] },
    ]},
    { title:"Sales & performance", description:"Verify sales activity and manage performance targets.", tools:[
      { label:"Sales verification", href:"/admin/affiliate-sales", description:"Review evidence and verify affiliate-reported customer sales.", icon:Receipt, roles:["owner"] },
      { label:"Targets & rewards", href:"/admin/affiliate-performance", description:"Manage performance levels, targets and reward tracking.", icon:Trophy, roles:["owner"] },
      { label:"Stock transfers", href:"/admin/affiliate-stock", description:"Review and record stock transfers to affiliates.", icon:Boxes, roles:["owner"] },
    ]},
    { title:"Commissions & settlement", description:"Monitor earnings, settlements and payout administration.", tools:[
      { label:"Commissions & settlement", href:"/admin/affiliates/commissions", description:"Review commission and settlement records.", icon:Wallet, roles:["owner","store_manager","marketing_manager","finance_officer","analyst"] },
      { label:"Payout administration", href:"/admin/affiliate-payouts", description:"Manage affiliate payout records and processing.", icon:Wallet, roles:["owner"] },
    ]},
  ]},
  { slug:"finance-insights", href:"/admin/sections/finance-insights", label:"Finance & Insights", shortDescription:"Financial records, reporting and business performance", description:"Understand the financial position of the business, manage financial records and use reporting tools to make informed operating decisions.", icon:Wallet, accent:"blue", groups:[
    { title:"Financial management", description:"Record and review approved financial activity.", tools:[
      { label:"Financial records", href:"/admin/finance", description:"Manage income, expenses, accounts, transfers and transaction approvals.", icon:Wallet, roles:["owner","finance_officer","analyst"] },
    ]},
    { title:"Business performance & reporting", description:"Review sales performance and historical business figures.", tools:[
      { label:"Business analytics", href:"/admin/analytics", description:"Explore sales, operational and business performance reports.", icon:BarChart3, roles:["owner","store_manager","finance_officer","analyst"] },
      { label:"Historical sales counter", href:"/admin/sales-counter", description:"Maintain and review the historical sales baseline.", icon:TrendingUp, roles:["owner"] },
    ]},
    { title:"Data management", description:"Export business records and data extracts.", tools:[
      { label:"Data exports & backup", href:"/admin/exports", description:"Download supported business records and data exports.", icon:Database, roles:["owner"] },
    ]},
  ]},
  { slug:"people-system", href:"/admin/sections/people-system", label:"People & System", shortDescription:"Team access, activities and business tools", description:"Manage authorised access to the admin workspace, review staff activity and use internal tools that support business operations.", icon:ShieldCheck, accent:"slate", groups:[
    { title:"People & access", description:"Review work activity and manage team permissions.", tools:[
      { label:"Staff activities & tasks", href:"/admin/activities", description:"Review assigned activities, operational tasks and completion records.", icon:CalendarDays, roles:allStaffRoles },
      { label:"Team & permissions", href:"/admin/team", description:"Manage admin team members, roles and access permissions.", icon:ShieldCheck, roles:["owner"] },
    ]},
    { title:"Business tools", description:"Access the internal assistant and its reference materials.", tools:[
      { label:"AI assistant", href:"/admin/assistant", description:"Use the internal assistant for supported business tasks.", icon:Bot, roles:["owner","store_manager","order_officer"] },
      { label:"AI knowledge library", href:"/admin/assistant/knowledge", description:"Manage reference information available to the internal assistant.", icon:BookOpen, roles:["owner","store_manager"] },
    ]},
  ]},
];

export function getVisibleAdminSections(role: string): AdminSection[] {
  if (!role) return [];
  return adminSections.filter(section => section.groups.some(group => group.tools.some(tool => tool.roles.includes(role))));
}

export function getVisibleAdminTools(section: AdminSection, role: string): AdminToolGroup[] {
  return section.groups.map(group => ({ ...group, tools: group.tools.filter(tool => tool.roles.includes(role)) }))
    .filter(group => group.tools.length > 0);
}

export function getRoleLabel(role: string): string {
  const labels: Record<string,string> = { owner:"Founder", store_manager:"Store manager", finance_officer:"Finance officer", marketing_manager:"Marketing manager", order_officer:"Order officer", analyst:"Business analyst", affiliate_manager:"Affiliate manager" };
  return labels[role] || role.replaceAll("_"," ");
}
