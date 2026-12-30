import { Globe, Users } from 'lucide-react';
import type { AccessTag } from './types';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from './components/ui/tooltip';

// "In 2 playlists · on 3 screens"; empty when the item isn't used anywhere.
export function usageLabel(playlists: number, screens: number) {
  const parts = [];
  if (playlists)
    parts.push(`In ${playlists} playlist${playlists === 1 ? '' : 's'}`);
  if (screens) parts.push(`on ${screens} screen${screens === 1 ? '' : 's'}`);
  return parts.join(' · ');
}

// The quiet line under every library card: where it's used, public state,
// tags and who it's shared with. Actions live in the item's menu.
export function ItemMeta({
  isPublic,
  tags = [],
  access = [],
  usage,
  name,
  onAccess,
}: {
  isPublic?: boolean;
  tags?: string[];
  access?: AccessTag[];
  usage?: string;
  name: string;
  onAccess?: () => void;
}) {
  if (!isPublic && !tags.length && !access.length && !usage) return null;
  // Mix groups and users in the preview so both kinds are visible.
  const groups = access.filter((tag) => tag.type === 'group');
  const users = access.filter((tag) => tag.type === 'user');
  const preview =
    groups.length && users.length
      ? [groups[0], users[0], ...groups.slice(1), ...users.slice(1)].slice(0, 5)
      : access.slice(0, 5);
  return (
    <div className="item-meta">
      {usage && <span className="item-usage">{usage}</span>}
      <div className="item-chips">
        {isPublic && (
          <span className="item-chip public">
            <Globe size={13} /> Public
          </span>
        )}
        {tags.slice(0, 3).map((tag) => (
          <span className="item-chip" key={tag}>
            {tag}
          </span>
        ))}
        {tags.length > 3 && (
          <span className="item-chip">+{tags.length - 3}</span>
        )}
        {!!access.length && (
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  className="item-chip shared"
                  aria-label={`Access for ${name}: shared with ${access.length}`}
                  onClick={onAccess}
                  disabled={!onAccess}
                />
              }
            >
              <Users size={13} /> {access.length}
            </TooltipTrigger>
            <TooltipContent className="metadata-tooltip">
              <strong>Shared with</strong>
              {preview.map((tag) => (
                <span key={`${tag.type}:${tag.id}`}>
                  {tag.type === 'user' ? 'User: ' : 'Group: '}
                  {tag.name}
                </span>
              ))}
              {access.length > 5 && (
                <span>+{access.length - 5} more access grants</span>
              )}
              {onAccess && <small>Click to manage access</small>}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
}
