import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlarmClock,
  Award,
  Backpack,
  Binary,
  BookOpen,
  Brain,
  Briefcase,
  Calculator,
  CalendarDays,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Code2,
  Coffee,
  Compass,
  Cpu,
  Database,
  Droplets,
  Dumbbell,
  FileText,
  Flame,
  FlaskConical,
  FolderKanban,
  Globe,
  GraduationCap,
  Heart,
  Home,
  Laptop,
  Layers,
  Lightbulb,
  ListTodo,
  Microscope,
  Moon,
  Music,
  NotebookPen,
  Palette,
  PenTool,
  PiggyBank,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  Target,
  Terminal,
  Timer,
  Trophy,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';

// Map of verified Lucide icon names supported in IconPicker & Dynamic rendering
export const ICON_REGISTRY: Record<
  string,
  { component: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; category: string }
> = {
  BookOpen: { component: BookOpen, category: 'Study' },
  GraduationCap: { component: GraduationCap, category: 'Study' },
  NotebookPen: { component: NotebookPen, category: 'Study' },
  Calculator: { component: Calculator, category: 'Study' },
  FlaskConical: { component: FlaskConical, category: 'Study' },
  Microscope: { component: Microscope, category: 'Study' },
  Brain: { component: Brain, category: 'Study' },
  FileText: { component: FileText, category: 'Study' },
  Code2: { component: Code2, category: 'Tech & Work' },
  Terminal: { component: Terminal, category: 'Tech & Work' },
  Cpu: { component: Cpu, category: 'Tech & Work' },
  Database: { component: Database, category: 'Tech & Work' },
  Binary: { component: Binary, category: 'Tech & Work' },
  Laptop: { component: Laptop, category: 'Tech & Work' },
  Layers: { component: Layers, category: 'Tech & Work' },
  Briefcase: { component: Briefcase, category: 'Tech & Work' },
  FolderKanban: { component: FolderKanban, category: 'Tech & Work' },
  Globe: { component: Globe, category: 'Tech & Work' },
  ListTodo: { component: ListTodo, category: 'Productivity' },
  ClipboardList: { component: ClipboardList, category: 'Productivity' },
  CheckCircle2: { component: CheckCircle2, category: 'Productivity' },
  Target: { component: Target, category: 'Productivity' },
  Timer: { component: Timer, category: 'Productivity' },
  Clock: { component: Clock, category: 'Productivity' },
  AlarmClock: { component: AlarmClock, category: 'Productivity' },
  CalendarDays: { component: CalendarDays, category: 'Productivity' },
  Rocket: { component: Rocket, category: 'Productivity' },
  Lightbulb: { component: Lightbulb, category: 'Productivity' },
  Flame: { component: Flame, category: 'Habits & Health' },
  Zap: { component: Zap, category: 'Habits & Health' },
  Dumbbell: { component: Dumbbell, category: 'Habits & Health' },
  Activity: { component: Activity, category: 'Habits & Health' },
  Heart: { component: Heart, category: 'Habits & Health' },
  Droplets: { component: Droplets, category: 'Habits & Health' },
  Sunrise: { component: Sunrise, category: 'Habits & Health' },
  Sun: { component: Sun, category: 'Habits & Health' },
  Moon: { component: Moon, category: 'Habits & Health' },
  ShieldCheck: { component: ShieldCheck, category: 'Habits & Health' },
  Wallet: { component: Wallet, category: 'Life & Finance' },
  PiggyBank: { component: PiggyBank, category: 'Life & Finance' },
  Home: { component: Home, category: 'Life & Finance' },
  Utensils: { component: Utensils, category: 'Life & Finance' },
  Coffee: { component: Coffee, category: 'Life & Finance' },
  Backpack: { component: Backpack, category: 'Life & Finance' },
  Palette: { component: Palette, category: 'Creative' },
  PenTool: { component: PenTool, category: 'Creative' },
  Camera: { component: Camera, category: 'Creative' },
  Music: { component: Music, category: 'Creative' },
  Sparkles: { component: Sparkles, category: 'Creative' },
  Compass: { component: Compass, category: 'Creative' },
  Award: { component: Award, category: 'Creative' },
  Trophy: { component: Trophy, category: 'Creative' },
};

export const COLOR_PALETTE = [
  '#36D6C4',
  '#75A7FF',
  '#9B7BFF',
  '#34D399',
  '#FBBF24',
  '#F87171',
  '#FB7185',
  '#38BDF8',
];

export const LucideDynamicIcon: React.FC<{
  name?: string;
  className?: string;
  style?: React.CSSProperties;
  fallback?: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}> = ({ name, className = 'w-4 h-4', style, fallback }) => {
  const entry = name ? ICON_REGISTRY[name] : undefined;
  const IconComp = entry?.component ?? fallback ?? BookOpen;
  return <IconComp className={className} style={style} />;
};

interface IconPickerProps {
  selectedIcon: string;
  onSelectIcon: (iconName: string) => void;
  selectedColor?: string;
  onSelectColor?: (color: string) => void;
}

const CATEGORIES = ['All', 'Study', 'Tech & Work', 'Productivity', 'Habits & Health', 'Life & Finance', 'Creative'];

export const IconPicker: React.FC<IconPickerProps> = ({
  selectedIcon,
  onSelectIcon,
  selectedColor,
  onSelectColor,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.entries(ICON_REGISTRY).filter(([name, meta]) => {
      if (category !== 'All' && meta.category !== category) return false;
      if (q && !name.toLowerCase().includes(q) && !meta.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [query, category]);

  return (
    <div className="space-y-3 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/50 dark:bg-white/4 p-3">
      {selectedColor !== undefined && onSelectColor && (
        <div>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Accent Color
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {COLOR_PALETTE.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => onSelectColor(hex)}
                aria-label={`Select color ${hex}`}
                className={`w-6 h-6 rounded-full transition-transform ${
                  selectedColor === hex
                    ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-[#101827] scale-110'
                    : 'hover:scale-105'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search icons..."
            className="w-full h-8 pl-8 pr-3 text-xs rounded-lg bg-white/80 dark:bg-white/6 border border-slate-200 dark:border-white/12 text-slate-900 dark:text-white focus:outline-none"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter icon category"
          className="h-8 px-2.5 text-xs rounded-lg bg-white/80 dark:bg-white/6 border border-slate-200 dark:border-white/12 text-slate-800 dark:text-slate-100"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-7 sm:grid-cols-9 gap-1.5 max-h-36 overflow-y-auto pr-1">
        {items.map(([name, meta]) => {
          const IconComp = meta.component;
          const active = selectedIcon === name;
          return (
            <button
              key={name}
              type="button"
              onClick={() => onSelectIcon(name)}
              title={name}
              aria-label={`Choose ${name} icon`}
              className={`h-9 rounded-lg flex items-center justify-center transition-colors border ${
                active
                  ? 'border-[#159D91] dark:border-[#36D6C4] bg-[#159D91]/15 dark:bg-[#36D6C4]/18 text-[#159D91] dark:text-[#36D6C4]'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10'
              }`}
            >
              <IconComp
                className="w-4 h-4"
                style={active && selectedColor ? { color: selectedColor } : undefined}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};
