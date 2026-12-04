import { Home } from 'lucide-react';
import type { User } from './accounts';

type Store = NonNullable<User['stores']>[number];

// Footer selector for regular users assigned to more than one store. The
// home store is where they start each time they sign in.
export function StoreSwitcher({
  stores,
  value,
  homeId = '',
  onChange,
  onSetHome,
}: {
  stores: Store[];
  value: string;
  homeId?: string;
  onChange: (siteId: string) => void;
  onSetHome?: (siteId: string) => void;
}) {
  if (stores.length < 2) return null;
  const isHome = value === homeId;
  return (
    <div className="home-focus-controls store-switcher">
      <label>
        <span className="home-focus-label">Store</span>
        <select
          aria-label="Current store"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">All my stores</option>
          {stores.map((store) => (
            <option key={store.siteId} value={store.siteId}>
              {store.label}
              {store.siteId === homeId ? ' (home)' : ''}
            </option>
          ))}
        </select>
      </label>
      {onSetHome &&
        (isHome ? (
          <span className="store-home-note">
            <Home size={13} aria-hidden="true" />
            {homeId ? 'Home store' : 'No home store'}
          </span>
        ) : (
          <button
            type="button"
            className="home-focus-configure"
            onClick={() => onSetHome(value)}
          >
            <Home size={14} aria-hidden="true" />
            {value ? 'Make this my home store' : 'Clear home store'}
          </button>
        ))}
    </div>
  );
}
