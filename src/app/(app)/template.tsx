/** Re-mounts on every navigation inside the app, giving each page a soft cinematic entrance. */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
