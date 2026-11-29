import SiteHeader from "@/components/vault/SiteHeader";
import SiteFooter from "@/components/vault/SiteFooter";
import { getUser } from "@/lib/auth";

// Paper-coloured browser chrome on the public pages; /admin and /dashboard keep the dark
// themeColor from the root layout.
export const viewport = {
  themeColor: "#f4f1ea",
};

export const metadata = {
  title: "Vault",
  description: "A private catalogue of music, film, TV and games",
  // Dark status-bar text on paper when saved to the iOS home screen.
  appleWebApp: { capable: true, statusBarStyle: "default" },
};

// Catalogue pages: full-bleed paper theme with its own container.
// /admin and /dashboard live in the (app) group and keep the dark theme.
export default async function CatalogLayout({ children }) {
  const user = await getUser();
  return (
    <div className="theme-liner text-[15px]">
      <div className="mx-auto max-w-[1200px] px-4 pt-7 pb-18 md:px-8">
        <SiteHeader signedIn={!!user} />
        {children}
        <SiteFooter compact={!user} />
      </div>
    </div>
  );
}
