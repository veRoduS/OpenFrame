import type { ReactNode } from 'react';
import { SidebarMenuButton, useSidebar } from './components/ui/sidebar';

export const workspaceRoutes = {
  home: '/dashboard/home',
  slides: '/dashboard',
  playlists: '/dashboard/playlists',
  devices: '/dashboard/screens',
  media: '/dashboard/media',
  stale: '/dashboard/stale',
  accounts: '/dashboard/users',
  password: '/dashboard/password',
  settings: '/dashboard/settings',
};
export type WorkspaceView = keyof typeof workspaceRoutes;
export function workspaceView() {
  return (
    (Object.keys(workspaceRoutes) as WorkspaceView[]).find(
      (key) => workspaceRoutes[key] === location.pathname,
    ) || 'slides'
  );
}

export function WorkspaceNavigationButton({
  active,
  onNavigate,
  children,
}: {
  active: boolean;
  onNavigate: () => void;
  children: ReactNode;
}) {
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarMenuButton
      isActive={active}
      aria-current={active ? 'page' : undefined}
      onClick={() => {
        setOpenMobile(false);
        onNavigate();
      }}
    >
      {children}
    </SidebarMenuButton>
  );
}
