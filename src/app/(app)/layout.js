// Layout for /admin and /dashboard: the same dark container the root layout used to provide.
export default function AppLayout({ children }) {
  return <div className="max-w-6xl mx-auto px-4 md:px-8 py-4 md:py-8">{children}</div>;
}
