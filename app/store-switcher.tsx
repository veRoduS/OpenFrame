import type { User } from './accounts';

type Store = NonNullable<User['stores']>[number];

// Footer selector for regular users assigned to more than one store.
export function StoreSwitcher({
  stores,
  value,
  onChange,
}: {
  stores: Store[];
  value: string;
  onChange: (siteId: string) => void;
}) {
  if (stores.length < 2) return null;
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
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
