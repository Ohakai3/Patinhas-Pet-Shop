import { Link, useLocation } from "wouter";
import { PawIcon } from "@/components/PawIcon";
import { 
  LayoutDashboard, 
  Scissors, 
  CalendarDays, 
  BarChart3, 
  Settings, 
  ExternalLink,
  Menu
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ReactNode } from "react";

const navigation = [
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { name: "Serviços", href: "/admin/services", icon: Scissors },
  { name: "Agendamentos", href: "/admin/bookings", icon: CalendarDays },
  { name: "Relatórios", href: "/admin/relatorios", icon: BarChart3 },
  { name: "Configurações", href: "/admin/configuracoes", icon: Settings },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();

  const NavLinks = () => (
    <div className="space-y-1">
      {navigation.map((item) => {
        const isActive = location === item.href;
        const Icon = item.icon;
        return (
          <Link key={item.name} href={item.href}>
            <div
              className={`flex items-center px-3 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-foreground hover:bg-muted"
              }`}
            >
              <Icon className={`mr-3 h-5 w-5 ${isActive ? "text-primary-foreground" : "text-muted-foreground"}`} />
              {item.name}
            </div>
          </Link>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop Sidebar */}
      <div className="hidden md:flex w-64 flex-col fixed inset-y-0 border-r border-border bg-card">
        <div className="p-6 flex items-center gap-3">
          <PawIcon className="w-8 h-8 text-primary" />
          <span className="text-xl font-bold tracking-tight text-foreground">Patinhas</span>
        </div>
        <nav className="flex-1 px-4 space-y-8">
          <NavLinks />
        </nav>
        <div className="p-4 border-t border-border">
          <Link href="/">
            <div className="flex items-center px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted rounded-md transition-colors cursor-pointer">
              <ExternalLink className="mr-3 h-5 w-5" />
              Ver site
            </div>
          </Link>
        </div>
      </div>

      {/* Mobile Header & Content */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-screen">
        <header className="h-16 border-b border-border bg-card flex items-center justify-between px-4 md:hidden sticky top-0 z-30">
          <div className="flex items-center gap-2">
            <PawIcon className="w-6 h-6 text-primary" />
            <span className="text-lg font-bold">Patinhas Admin</span>
          </div>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-6 w-6" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0">
              <div className="p-6 flex items-center gap-3">
                <PawIcon className="w-8 h-8 text-primary" />
                <span className="text-xl font-bold tracking-tight">Patinhas</span>
              </div>
              <nav className="px-4 space-y-1 flex-1">
                <NavLinks />
              </nav>
              <div className="p-4 border-t absolute bottom-0 w-full">
                <Link href="/">
                  <div className="flex items-center px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted rounded-md transition-colors cursor-pointer">
                    <ExternalLink className="mr-3 h-5 w-5" />
                    Ver site
                  </div>
                </Link>
              </div>
            </SheetContent>
          </Sheet>
        </header>

        <main className="flex-1 p-6 lg:p-8">
          <div className="max-w-6xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
