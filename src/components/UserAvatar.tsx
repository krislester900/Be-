import type { Profile } from '../lib/types';

export type AvatarUser = { name?: string; email?: string; avatar_url?: string } | null;

/**
 * Avatar unique de l'app : photo du profil si elle existe, sinon photo du
 * compte (Google…) si elle existe, sinon initiales sur la couleur choisie.
 */
export default function UserAvatar({
  profile,
  user,
  size = 40,
}: {
  profile?: Profile | null;
  user?: AvatarUser;
  size?: number;
}) {
  const src = profile?.avatarUrl || user?.avatar_url || '';
  const base: React.CSSProperties = {
    width: size, height: size, borderRadius: '50%', border: '2px solid #111',
    flexShrink: 0, objectFit: 'cover', background: '#fff', display: 'block',
  };
  if (src) {
    const ring = profile?.avatarColor ? { boxShadow: `0 0 0 2px #fff, 0 0 0 4px ${profile.avatarColor}` } : {};
    return <img src={src} alt="Photo de profil" style={{ ...base, ...ring }} />;
  }
  const initials = (
    (profile?.firstName?.[0] || user?.name?.[0] || 'C') +
    (profile?.lastName?.[0] || user?.name?.split(' ')?.[1]?.[0] || 'H')
  ).toUpperCase();
  return (
    <span
      aria-hidden="true"
      style={{
        ...base, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: profile?.avatarColor || '#0047FF', color: '#fff',
        fontWeight: 800, fontSize: Math.max(12, Math.round(size * 0.38)),
      }}
    >
      {initials}
    </span>
  );
}
