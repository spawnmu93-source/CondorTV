import { AVATAR_PRESETS, type AvatarKey } from '@condortv/shared';
import { Lock } from 'lucide-react';

interface ProfileAvatarProps {
  avatarKey: AvatarKey | string;
  size?: 'sm' | 'md' | 'lg';
  hasPin?: boolean;
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-8 h-8 text-base rounded-lg',
  md: 'w-14 h-14 text-2xl rounded-xl',
  lg: 'w-24 h-24 sm:w-28 sm:h-28 text-4xl sm:text-5xl rounded-2xl',
};

export function ProfileAvatar({
  avatarKey,
  size = 'md',
  hasPin = false,
  className = '',
}: ProfileAvatarProps) {
  const preset = AVATAR_PRESETS.find((p) => p.key === avatarKey) ?? AVATAR_PRESETS[0];

  return (
    <div
      className={`relative flex items-center justify-center select-none border transition-all ${SIZE_CLASSES[size]} ${className}`}
      style={{
        backgroundColor: preset.bg,
        borderColor: `${preset.accent}66`,
        boxShadow: `0 8px 24px -8px ${preset.accent}40`,
      }}
    >
      <span role="img" aria-label={preset.label}>
        {preset.glyph}
      </span>
      {hasPin && size !== 'sm' && (
        <span
          title="Protegido con PIN"
          className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-brand-negro border border-brand-arena/60 flex items-center justify-center text-brand-arena shadow-md"
        >
          <Lock className="w-3 h-3" />
        </span>
      )}
    </div>
  );
}
