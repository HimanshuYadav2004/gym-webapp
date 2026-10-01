import { Link } from 'react-router-dom';
import { Phone, MessageCircle } from 'lucide-react';
import { formatINR } from '../utils/currency';
import { getMemberStatus } from '@/lib/memberStatus';
import { callLink, whatsappLink, reminderMessage } from '@/lib/contact';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import MemberAvatar from './MemberAvatar';

// A member whose plan has ended or is about to — with one-tap actions.
const DueCard = ({ member, gymName }) => {
  const status = getMemberStatus(member, member.membershipEndDate);
  const tel = callLink(member.phoneNumber);
  const wa = whatsappLink(
    member.phoneNumber,
    reminderMessage({ memberName: member.fullName, gymName, statusDetail: status.detail, amount: member.planAmount })
  );
  const expired = status.tone === 'danger';

  return (
    <div className="surface p-4">
      <Link to={`/members/${member.id}`} className="flex items-center gap-3">
        <MemberAvatar member={member} />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-[1.05rem] truncate">{member.fullName}</p>
          <p className={cn('text-sm font-medium', expired ? 'text-destructive' : 'text-warning')}>{status.detail}</p>
        </div>
        {member.planAmount != null && (
          <p className="text-lg font-bold tabular-nums shrink-0">{formatINR(member.planAmount)}</p>
        )}
      </Link>

      <div className="grid grid-cols-3 gap-2 mt-4">
        <ContactButton href={tel} icon={Phone} label="Call" />
        <ContactButton href={wa} icon={MessageCircle} label="Remind" external />
        <Button asChild>
          <Link to={`/members/${member.id}?renew=1`}>Renew</Link>
        </Button>
      </div>
    </div>
  );
};

const ContactButton = ({ href, icon: Icon, label, external }) =>
  href ? (
    <Button variant="secondary" asChild>
      <a href={href} {...(external && { target: '_blank', rel: 'noreferrer' })}>
        <Icon /> {label}
      </a>
    </Button>
  ) : (
    <Button variant="secondary" disabled>
      <Icon /> {label}
    </Button>
  );

export default DueCard;
