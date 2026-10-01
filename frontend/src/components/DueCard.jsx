import { Link } from 'react-router-dom';
import { Phone, MessageCircle } from 'lucide-react';
import { formatINR } from '../utils/currency';
import { getMemberStatus } from '@/lib/memberStatus';
import { callLink, whatsappLink, reminderMessage } from '@/lib/contact';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import MemberAvatar from './MemberAvatar';

// One row of "fees due", as built by the backend's accounts view:
//   reason  expired | ending | dues
//   toCollect  what to ask for today (next plan fee + old dues − advance)
const DueCard = ({ member, gymName }) => {
  const duesOnly = member.reason === 'dues';
  const status = getMemberStatus(member, member.membershipEndDate ? { endDate: member.membershipEndDate } : null);
  const amount = member.toCollect ?? member.planAmount;

  const line = duesOnly ? `Owes ${formatINR(member.balance)}` : status.detail;
  const extra =
    !duesOnly && member.balance > 0
      ? `incl. ${formatINR(member.balance)} old dues`
      : !duesOnly && member.balance < 0
        ? `after ${formatINR(-member.balance)} advance`
        : null;

  const tel = callLink(member.phoneNumber);
  const wa = whatsappLink(
    member.phoneNumber,
    reminderMessage({ memberName: member.fullName, gymName, statusDetail: status.detail, amount, duesOnly })
  );

  return (
    <div className="surface p-4">
      <Link to={`/members/${member.id}`} className="flex items-center gap-3">
        <MemberAvatar member={member} />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-[1.05rem] truncate">{member.fullName}</p>
          <p className={cn('text-sm font-medium', duesOnly || status.tone === 'danger' ? 'text-destructive' : 'text-warning')}>{line}</p>
        </div>
        {amount != null && (
          <div className="text-right shrink-0">
            <p className="text-lg font-bold tabular-nums">{formatINR(amount)}</p>
            {extra && <p className="text-xs text-muted-foreground">{extra}</p>}
          </div>
        )}
      </Link>

      <div className="grid grid-cols-3 gap-2 mt-4">
        <ContactButton href={tel} icon={Phone} label="Call" />
        <ContactButton href={wa} icon={MessageCircle} label="Remind" external />
        <Button asChild>
          <Link to={`/members/${member.id}?${duesOnly ? 'collect' : 'renew'}=1`}>{duesOnly ? 'Collect' : 'Renew'}</Link>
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
