import { Fragment, type ReactNode } from 'react';
import { Menu } from '@base-ui/react/menu';
import { MoreHorizontal } from 'lucide-react';

// One "More actions" menu for every library item (slides, playlists, media,
// screens). Entries always appear in ITEM_ACTION_ORDER, so the same action
// sits in the same place on every page.
export const ITEM_ACTION_ORDER = [
  'open',
  'preview',
  'duplicate',
  'fork',
  'rename',
  'tags',
  'public',
  'access',
  'transfer',
  'refresh',
  'restart',
  'history',
  'delete',
] as const;
export type ItemActionKey = (typeof ITEM_ACTION_ORDER)[number];
export type ItemAction = {
  key: ItemActionKey;
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  destructive?: boolean;
  // Overrides the accessible name when "Label name" reads badly.
  ariaLabel?: string;
};

// Accessible names keep the wording the old inline buttons used, so
// "Manage access to Lobby" reads the same to a screen reader everywhere.
function accessibleName(action: ItemAction, name: string) {
  if (action.ariaLabel) return action.ariaLabel;
  if (action.key === 'access') return `Manage access to ${name}`;
  if (action.key === 'tags') return `Tags for ${name}`;
  if (action.key === 'history') return `History of ${name}`;
  return `${action.label} ${name}`;
}

export function ItemMenu({
  name,
  actions,
}: {
  name: string;
  actions: (ItemAction | false | null | undefined)[];
}) {
  const visible = actions
    .filter((action): action is ItemAction => !!action)
    .sort(
      (a, b) =>
        ITEM_ACTION_ORDER.indexOf(a.key) - ITEM_ACTION_ORDER.indexOf(b.key),
    );
  if (!visible.length) return null;
  return (
    <Menu.Root>
      <Menu.Trigger
        className="icon-button item-menu-trigger"
        aria-label={`More actions for ${name}`}
        onClick={(event) => event.stopPropagation()}
      >
        <MoreHorizontal size={18} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          className="item-menu-positioner"
          side="bottom"
          align="end"
          sideOffset={4}
        >
          <Menu.Popup className="item-menu" aria-label={`Actions for ${name}`}>
            {visible.map((action, index) => (
              <Fragment key={action.key}>
                {action.destructive && index > 0 && (
                  <Menu.Separator className="item-menu-separator" />
                )}
                <Menu.Item
                  className={`item-menu-item${action.destructive ? ' destructive' : ''}`}
                  disabled={action.disabled}
                  onClick={action.onSelect}
                  aria-label={accessibleName(action, name)}
                >
                  {action.icon}
                  <span>{action.label}</span>
                </Menu.Item>
              </Fragment>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
