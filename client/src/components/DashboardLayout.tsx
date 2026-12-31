import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Menu,
  X,
  BookOpen,
  Users,
  Trophy,
  History,
  Type,
  Home,
  LogOut,
  Sparkles,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export type DashboardTab =
  | "questions"
  | "teams"
  | "leaderboard"
  | "history"
  | "timing"
  | "branding";

interface DashboardLayoutProps {
  username: string;
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
  onBackHome: () => void;
  onLogout: () => void;
  headerActions?: ReactNode;
  children: ReactNode;
}

const navItems: {
  id: DashboardTab;
  label: string;
  description: string;
  icon: typeof BookOpen;
}[] = [
  {
    id: "questions",
    label: "إدارة الأسئلة",
    description: "تعديل، استيراد Excel، وإعادة ضبط الحلقات",
    icon: BookOpen,
  },
  {
    id: "teams",
    label: "إدارة الفرق",
    description: "تخصيص أسماء الفريقين لحسابك",
    icon: Users,
  },
  {
    id: "timing",
    label: "إدارة الوقت",
    description: "تحديد مدة الإجابة للأسئلة وتفعيل المؤقت",
    icon: Clock,
  },
  {
    id: "history",
    label: "الصدارة والسجل",
    description: "إدارة نتائج المباريات وترتيب الفرق",
    icon: Trophy,
  },
  {
    id: "branding",
    label: "عنوان الرئيسية",
    description: "تعديل عنوان الديوان في الصفحة الرئيسية",
    icon: Type,
  },
];

export function DashboardLayout({
  username,
  activeTab,
  onTabChange,
  onBackHome,
  onLogout,
  headerActions,
  children,
}: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const renderNavContent = (closeAfterSelect = false) => (
    <div className="flex flex-col h-full min-h-0" dir="rtl">
      <div className="p-5 pb-4 border-b border-primary/15 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-black text-white" style={{ fontFamily: "Cairo" }}>
                ديوان رمضان
              </p>
              <p className="text-[11px] text-foreground/65">لوحة التحكم</p>
            </div>
          </div>
          {closeAfterSelect && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(false)}
              className="text-foreground/75 hover:text-white lg:hidden"
              aria-label="إغلاق القائمة"
            >
              <X className="w-5 h-5" />
            </Button>
          )}
        </div>
      </div>

      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-4 space-y-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onTabChange(item.id);
                if (closeAfterSelect) setSidebarOpen(false);
              }}
              className={`w-full text-right p-3.5 rounded-2xl border transition-all flex items-start gap-3 ${
                isActive
                  ? "bg-primary/15 border-primary/50 text-white shadow-lg shadow-primary/10"
                  : "bg-[#0f3d32]/40 border-primary/10 text-foreground/80 hover:bg-[#0f3d32]/75 hover:text-white"
              }`}
            >
              <Icon
                className={`w-5 h-5 mt-0.5 shrink-0 ${
                  isActive ? "text-primary" : "text-foreground/60"
                }`}
              />
              <div className="min-w-0">
                <div className="text-sm font-bold" style={{ fontFamily: "Cairo" }}>
                  {item.label}
                </div>
                <div className="text-[11px] text-foreground/60 leading-snug mt-0.5">
                  {item.description}
                </div>
              </div>
            </button>
          );
        })}
      </nav>

      <div className="p-4 pt-3 border-t border-primary/15 space-y-2 shrink-0">
        <Button
          type="button"
          variant="ghost"
          onClick={onBackHome}
          className="w-full justify-start gap-2.5 text-foreground/85 hover:text-primary hover:bg-primary/10 rounded-xl"
        >
          <Home className="w-4 h-4" /> العودة للرئيسية
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={onLogout}
          className="w-full justify-start gap-2.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-xl"
        >
          <LogOut className="w-4 h-4" /> تسجيل الخروج
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen text-foreground flex" dir="rtl">
      {/* القائمة الجانبية الثابتة في الشاشات الكبيرة */}
      <aside className="hidden lg:block w-72 shrink-0 bg-[#06201a]/90 border-l border-primary/20 sticky top-0 h-screen overflow-hidden">
        {renderNavContent(false)}
      </aside>

      {/* درج القائمة الجانبية في الشاشات الصغيرة */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[350] lg:hidden flex"
          >
            <div
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.aside
              initial={{ x: 300 }}
              animate={{ x: 0 }}
              exit={{ x: 300 }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="relative z-10 w-72 max-w-[82vw] bg-[#06201a] border-l border-primary/25 h-full shadow-2xl overflow-hidden"
            >
              {renderNavContent(true)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* عمود المحتوى الرئيسي */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#06201a]/85 backdrop-blur-xl border-b border-primary/15 px-4 md:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden border-primary/25 bg-[#0f3d32]/60 text-white hover:bg-[#0f3d32] shrink-0"
              aria-label="فتح القائمة الجانبية"
            >
              <Menu className="w-5 h-5" />
            </Button>
            <div className="min-w-0">
              <h1
                className="text-base md:text-xl font-black text-white truncate"
                style={{ fontFamily: "Cairo" }}
              >
                مرحباً، {username}
              </h1>
              <p className="text-[11px] text-foreground/65 hidden sm:block">
                بياناتك وتعديلاتك معزولة بالكامل في حسابك
              </p>
            </div>
          </div>

          {headerActions && (
            <div className="flex items-center gap-2 shrink-0">{headerActions}</div>
          )}
        </header>

        <main className="flex-1 p-4 md:p-6 pb-20">
          <div className="max-w-5xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}