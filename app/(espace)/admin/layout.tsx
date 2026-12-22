import { NavigationAdmin } from "./navigation-admin";

export default function LayoutAdmin({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <NavigationAdmin />
      {children}
    </div>
  );
}
