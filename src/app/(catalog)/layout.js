import SiteHeader from "@/components/vault/SiteHeader";
import SiteFooter from "@/components/vault/SiteFooter";

// Paper-coloured browser chrome on the public pages; /admin and /dashboard keep the dark
// themeColor from the root layout.
export const viewport = {
  themeColor: "#f4f1ea",
};

export const metadata = {
  title: "Vault",
  description: "A personal catalogue of music, film, TV and games",
  // Dark status-bar text on paper when saved to the iOS home screen.
  appleWebApp: { capable: true, statusBarStyle: "default" },
};

// Public catalogue: full-bleed paper theme with its own container.
// /admin and /dashboard live in the (app) group and keep the dark theme.
export default function CatalogLayout({ children }) {
  return (
    <div className="theme-liner text-[15px]">
      <div className="mx-auto max-w-[1200px] px-4 pt-7 pb-18 md:px-8">
        <SiteHeader />
        {children}
        <SiteFooter />
      </div>
    </div>
  );
}
