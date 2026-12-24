import {
  Activity, ArrowRight, ArrowUpRight, Award, BookOpen, Braces, CalendarDays,
  ChartNoAxesColumn, ChevronDown, ChevronRight, CircleCheck, ClipboardList, CodeXml,
  Copy, FileChartColumn, FileText, GraduationCap, Hash, LayoutDashboard, ListChecks,
  LogOut, Moon, Plus, RefreshCw, Settings2, Sun, Trophy, Users, Target, X, Zap,
} from 'lucide-react';

const icons = {
  overview: LayoutDashboard, 'open-exams': ClipboardList, 'exam-sessions': ClipboardList,
  'exam-overview': ChartNoAxesColumn, 'exam-analysis': Trophy, 'exam-reports': FileChartColumn,
  'marks-report': FileText, performance: Activity, logout: LogOut, theme: Moon, light: Sun,
  refresh: RefreshCw, settings: Settings2, calendar: CalendarDays, create: Plus, join: Hash,
  code: CodeXml, arrow: ArrowRight, open: ArrowUpRight, close: X, expand: ChevronDown,
  next: ChevronRight, copy: Copy, practice: Braces, trophy: Trophy, tasks: ListChecks,
  review: BookOpen, solved: CircleCheck, score: Target, exams: GraduationCap, students: Users,
  rank: Award, live: Zap,
};

export default function StudioIcon({ name, size = 19, ...props }) {
  const Symbol = icons[name] || LayoutDashboard;
  return <Symbol aria-hidden="true" size={size} strokeWidth={1.85} {...props} />;
}
