// The admin panel's map: used by the sidebar and by the dashboard's "Manage your site" overview.
export type AdminArea = { href: string; label: string; icon: string; about: string };

export const ADMIN_NAV: { group: string; items: AdminArea[] }[] = [
  {
    group: "Events",
    items: [
      { href: "/admin/festivals", label: "Festivals", icon: "🪔", about: "Host a festival: venue, dates, sittings, tickets per menu (veg, non-veg, upvas), menu, terms, guest instructions, photos and the kitchen prep sheet." },
      { href: "/admin/bookings", label: "Bookings", icon: "🎟️", about: "Search bookings, check guests in at the door, cancel unpaid holds, refund, and download CSV." },
      { href: "/admin/waitlist", label: "Waitlist", icon: "⏳", about: "Guests waiting for a full sitting or a sold-out menu, and how many are waiting for each." },
    ],
  },
  {
    group: "Sales",
    items: [
      { href: "/admin/offers", label: "Offers", icon: "🏷️", about: "Discounts: percent, fixed or per seat, automatic or by code, with dates, limits and rules." },
      { href: "/admin/loyalty", label: "Loyalty", icon: "⭐", about: "The points scheme: earning, redeeming, expiry, tiers, and manual point adjustments." },
      { href: "/admin/payments", label: "Payments", icon: "💳", about: "Stripe keys (test or live), booking fee, VAT details and how long seats are held at checkout." },
    ],
  },
  {
    group: "Kitchen",
    items: [
      { href: "/admin/menu", label: "Menu items", icon: "🍛", about: "Master dishes: Marathi names, diet, spice, recipes with costs and allergens, and dish photos and videos." },
      { href: "/admin/ingredients", label: "Ingredients", icon: "🧂", about: "Ingredient prices, suppliers, pack sizes, reorder levels and the 14 UK allergens." },
      { href: "/admin/stock", label: "Stock", icon: "📦", about: "Raw materials in store: levels, low-stock warnings, goods received, used and wasted, stock-takes and full history." },
      { href: "/admin/purchasing", label: "Purchasing", icon: "🛒", about: "What to buy for one or more festivals, from bookings and recipes minus stock, by supplier, with CSV export." },
      { href: "/admin/venues", label: "Venues", icon: "🏛️", about: "Halls with capacity, kitchen type, parking and whether meat is allowed." },
    ],
  },
  {
    group: "Website",
    items: [
      { href: "/admin/slides", label: "Home slides", icon: "🎞️", about: "The home page slider: headline, key points, menu badge, background and the dishes on each slide." },
      { href: "/admin/content", label: "Site content", icon: "✍️", about: "Site name, announcement bar, home page sections and FAQ, slider timing, the Our cook page, footer, and terms and privacy pages." },
      { href: "/admin/site-photos", label: "Site photos", icon: "📷", about: "Photos for the hero, Nauvari, Paithani and Pheta, kitchen moments, the cook’s portfolio and the brand logo." },
    ],
  },
  {
    group: "Settings",
    items: [
      { href: "/admin/emails", label: "Emails", icon: "✉️", about: "Every email sent to guests (confirmations, refunds, reminders, waitlist alerts): check what went out, see failures and send again." },
      { href: "/admin/users", label: "Admin users", icon: "👥", about: "Grant or remove admin access. You can’t remove yourself or the last admin." },
      { href: "/admin/audit", label: "Audit log", icon: "📜", about: "A record of every change made in this panel: who, what and when." },
    ],
  },
];
