import { cn } from '@/lib/utils';

const MemberAvatar = ({ member, className }) => {
  const initials = (member?.fullName || '?')
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  if (member?.photoUrl) {
    return (
      <img
        src={member.photoUrl}
        alt=""
        loading="lazy"
        className={cn('w-12 h-12 rounded-full object-cover shrink-0 bg-muted', className)}
      />
    );
  }

  return (
    <div
      className={cn(
        'w-12 h-12 rounded-full shrink-0 flex items-center justify-center bg-primary/10 text-primary font-bold',
        className
      )}
    >
      {initials}
    </div>
  );
};

export default MemberAvatar;
