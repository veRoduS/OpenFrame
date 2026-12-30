import { Fragment, type ReactNode } from 'react';
import { Menu } from '@base-ui/react/menu';
import { ChevronDown } from 'lucide-react';

type InsertItem = {
  label: string;
  // Accessible name, e.g. "Add rectangle".
  name: string;
  icon: ReactNode;
  onSelect: () => void;
  group?: string;
};

// A button that opens a short list of choices: things to insert in the
// slide editor ribbon, or which version to preview in the playlist editor.
export function InsertMenu({
  label,
  icon,
  items,
  disabled,
  className,
}: {
  className?: string;
  label: string;
  icon: ReactNode;
  items: InsertItem[];
  disabled?: boolean;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger
        className={`insert-menu-trigger${className ? ` ${className}` : ''}`}
        disabled={disabled || !items.length}
      >
        {icon}
        {label}
        <ChevronDown size={14} aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          className="item-menu-positioner"
          side="bottom"
          align="start"
          sideOffset={4}
        >
          <Menu.Popup className="item-menu insert-menu" aria-label={label}>
            {items.map((item, index) => (
              <Fragment key={item.name}>
                {item.group && item.group !== items[index - 1]?.group && (
                  <>
                    <Menu.Separator className="item-menu-separator" />
                    <div className="insert-menu-group" aria-hidden="true">
                      {item.group}
                    </div>
                  </>
                )}
                <Menu.Item
                  className="item-menu-item"
                  aria-label={item.name}
                  onClick={item.onSelect}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Menu.Item>
              </Fragment>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
