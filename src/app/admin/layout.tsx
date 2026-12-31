export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="panel min-h-screen bg-admin-bg text-admin-ink">{children}</div>;
}
