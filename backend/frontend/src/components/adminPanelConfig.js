import {
  Bot,
  Briefcase,
  Building2,
  CircleHelp,
  FileText,
  Home,
  Rocket,
  Settings,
  Users,
  WandSparkles
} from 'lucide-react';

export const ADMIN_PANEL_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: Home },
  { to: '/admin/job-openings', label: 'Job Opening Management', icon: Briefcase },
  { to: '/admin/company-careers', label: 'Company Careers Management', icon: Building2 },
  { to: '/admin/freelance-projects', label: 'Freelance Projects Management', icon: Rocket },
  { to: '/admin/applications', label: 'Candidate Applications', icon: FileText },
  { to: '/admin/candidate-profiles', label: 'All Users', icon: Users },
  { to: '/admin/settings', label: 'AI Integration', icon: WandSparkles || Bot },
  { to: '/admin/help-center', label: 'Help Center', icon: CircleHelp },
  { to: '/admin/settings', label: 'Settings', icon: Settings, hidden: true }
];

export function getAdminPanelMeta(pathname = '') {
  return (
    ADMIN_PANEL_ITEMS.find((item) => pathname === item.to || pathname.startsWith(`${item.to}/`)) ||
    ADMIN_PANEL_ITEMS[0]
  );
}
