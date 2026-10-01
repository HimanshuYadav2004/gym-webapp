import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Phone, Mail, MapPin, Calendar, ShieldCheck, ShieldOff, ShieldPlus, Users, Receipt, Check, X, ChevronRight, Pencil, Plus
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { formatINR } from '../../utils/currency';
import { digitsOnly, toStoredPhone } from '../../utils/phone';

const AdminGymDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [gym, setGym] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);

  const fetchGym = () => {
    axios
      .get(`/api/super-admin/gyms/${id}`)
      .then((res) => setGym(res.data.gym))
      .catch(() => {
        toast.error('Failed to load gym');
        navigate('/admin/gyms');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchGym();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleAction = async (action, days) => {
    setActionLoading(true);
    try {
      await axios.patch(`/api/super-admin/gyms/${id}/license`, { action, days });
      toast.success('License updated');
      fetchGym();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update license');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center items-center h-64">
      <div className="spinner w-12 h-12" />
    </div>;
  }

  const isExpired = gym.licenseExpiresAt && new Date(gym.licenseExpiresAt) < new Date();
  const isSuspended = gym.licenseStatus === 'suspended';
  const isPending = gym.licenseStatus === 'pending';
  const isRejected = gym.licenseStatus === 'rejected';

  return (
    <div className="space-y-6">
      <button onClick={() => navigate('/admin/gyms')} className="btn-ghost -ml-3">
        <ArrowLeft size={17} />
        Back to All Gyms
      </button>

      {/* Gym Header */}
      <div className="card">
        <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-foreground tracking-tight">{gym.gymName}</h1>
              <span className={
                isPending ? 'badge-warning'
                : (isRejected || isSuspended || isExpired) ? 'badge-danger'
                : gym.licenseStatus === 'trial' ? 'badge-info'
                : 'badge-success'
              }>
                {isPending ? 'Pending' : isRejected ? 'Rejected' : isSuspended ? 'Suspended' : isExpired ? 'Expired' : gym.licenseStatus === 'trial' ? 'Trial' : 'Active'}
              </span>
            </div>
            <p className="text-muted-foreground mt-1">Owned by {gym.fullName}</p>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="flex items-center text-sm text-foreground/80">
                <Mail size={16} className="mr-2.5 text-muted-foreground" />
                {gym.email}
              </div>
              <div className="flex items-center text-sm text-foreground/80">
                <Phone size={16} className="mr-2.5 text-muted-foreground" />
                {gym.phoneNumber}
              </div>
              {gym.gymAddress && (
                <div className="flex items-center text-sm text-foreground/80">
                  <MapPin size={16} className="mr-2.5 text-muted-foreground" />
                  {gym.gymAddress}
                </div>
              )}
              <div className="flex items-center text-sm text-foreground/80">
                <Calendar size={16} className="mr-2.5 text-muted-foreground" />
                Joined {format(new Date(gym.createdAt), 'MMM dd, yyyy')}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* License Management */}
      <div className="card">
        <h2 className="text-lg font-bold text-foreground mb-5">License</h2>
        <div className="p-5 bg-muted/50 border border-border rounded-2xl mb-5">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-5">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Plan</p>
                <button
                  onClick={() => setShowPricingModal(true)}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  title="Edit pricing"
                >
                  <Pencil size={12} />
                </button>
              </div>
              <p className="font-bold text-foreground mt-1.5">{gym.licensePlan} — {formatINR(gym.licenseAmount)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Expires</p>
              <p className="font-bold text-foreground mt-1.5">
                {gym.licenseExpiresAt ? format(new Date(gym.licenseExpiresAt), 'MMM dd, yyyy') : 'Not set'}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Lifetime Paid</p>
              <p className="font-bold text-primary mt-1.5">
                {formatINR(gym.licensePayments.reduce((s, p) => s + parseFloat(p.amount), 0))}
              </p>
            </div>
          </div>
        </div>

        {isPending ? (
          <div className="flex flex-wrap gap-2">
            <button onClick={() => handleAction('approve')} disabled={actionLoading} className="btn-primary text-sm">
              <Check size={16} />
              Approve Gym
            </button>
            <button onClick={() => handleAction('reject')} disabled={actionLoading} className="btn-danger text-sm">
              <X size={16} />
              Reject
            </button>
          </div>
        ) : isRejected ? (
          <div className="flex flex-wrap gap-2">
            <button onClick={() => handleAction('approve')} disabled={actionLoading} className="btn-primary text-sm">
              <Check size={16} />
              Approve Anyway
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button onClick={() => handleAction('extend', 30)} disabled={actionLoading} className="btn-primary text-sm">
              <ShieldPlus size={16} />
              Extend 30 Days
            </button>
            {!isSuspended ? (
              <button onClick={() => handleAction('suspend')} disabled={actionLoading} className="btn-danger text-sm">
                <ShieldOff size={16} />
                Suspend Access
              </button>
            ) : (
              <button onClick={() => handleAction('activate')} disabled={actionLoading} className="btn-secondary text-sm">
                <ShieldCheck size={16} />
                Reactivate
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Members */}
        <div className="card">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-foreground">Members</h2>
            <div className="flex items-center gap-2">
              <span className="badge-neutral">{gym.members.length}</span>
              <button
                onClick={() => setShowAddMemberModal(true)}
                className="btn-secondary text-sm !py-1.5"
              >
                <Plus size={14} />
                <span>Add Member</span>
              </button>
            </div>
          </div>
          <div className="space-y-1 max-h-96 overflow-y-auto">
            {gym.members.length > 0 ? (
              gym.members.map((m) => (
                <Link
                  key={m.id}
                  to={`/admin/members/${m.id}`}
                  className="flex items-center gap-3 p-3 -mx-3 rounded-xl hover:bg-accent transition-colors"
                >
                  {m.photoUrl ? (
                    <img src={m.photoUrl} alt={m.fullName} className="w-9 h-9 rounded-full object-cover shrink-0" />
                  ) : (
                    <div className="avatar-fallback w-9 h-9 text-xs">{m.fullName.charAt(0)}</div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground text-sm truncate">{m.fullName}</p>
                    <p className="text-xs text-muted-foreground">{m.membershipId}</p>
                  </div>
                  <span className={m.isActive ? 'badge-success' : 'badge-neutral'}>
                    {m.isActive ? 'Active' : 'Inactive'}
                  </span>
                  <ChevronRight size={15} className="text-muted-foreground/70 shrink-0" />
                </Link>
              ))
            ) : (
              <div className="text-center py-10">
                <Users className="mx-auto text-muted-foreground/70 mb-2" size={24} />
                <p className="text-muted-foreground text-sm">No members yet</p>
              </div>
            )}
          </div>
        </div>

        {/* Payment History */}
        <div className="card">
          <h2 className="text-lg font-bold text-foreground mb-5">License Payment History</h2>
          <div className="space-y-1">
            {gym.licensePayments.length > 0 ? (
              gym.licensePayments.map((p) => (
                <div key={p.id} className="flex items-center justify-between p-3 -mx-3 rounded-xl hover:bg-accent transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-9 h-9 rounded-full bg-success/10 text-success shrink-0">
                      <Receipt size={15} />
                    </div>
                    <div>
                      <p className="font-medium text-foreground text-sm">{formatINR(p.amount)}</p>
                      <p className="text-xs text-muted-foreground">{format(new Date(p.paidAt), 'MMM dd, yyyy hh:mm a')}</p>
                    </div>
                  </div>
                  <span className="text-xs text-muted-foreground">{p.periodDays} days</span>
                </div>
              ))
            ) : (
              <div className="text-center py-10">
                <Receipt className="mx-auto text-muted-foreground/70 mb-2" size={24} />
                <p className="text-muted-foreground text-sm">No payments recorded yet</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {showPricingModal && (
        <PricingModal
          gym={gym}
          onClose={() => setShowPricingModal(false)}
          onSuccess={fetchGym}
        />
      )}

      {showAddMemberModal && (
        <AddMemberModal
          gymOwnerId={gym.id}
          onClose={() => setShowAddMemberModal(false)}
          onSuccess={fetchGym}
        />
      )}
    </div>
  );
};

// Pricing Modal — lets a super admin set a custom monthly licence price
// per gym (e.g. a premium/negotiated rate) instead of the platform default.
const PricingModal = ({ gym, onClose, onSuccess }) => {
  const [licensePlan, setLicensePlan] = useState(gym.licensePlan);
  const [licenseAmount, setLicenseAmount] = useState(String(gym.licenseAmount));
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.patch(`/api/super-admin/gyms/${gym.id}/pricing`, { licensePlan, licenseAmount });
      toast.success('Pricing updated');
      onSuccess();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update pricing');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-foreground">Edit Pricing</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Plan Name</label>
            <input
              type="text"
              className="input"
              value={licensePlan}
              onChange={(e) => setLicensePlan(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">Amount (₹ / period)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              className="input"
              value={licenseAmount}
              onChange={(e) => setLicenseAmount(e.target.value)}
              required
            />
            <p className="text-xs text-muted-foreground mt-1.5">
              Applies from this gym's next renewal — it does not change their current expiry date.
            </p>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" disabled={loading} className="flex-1 btn-primary">
              {loading ? 'Saving...' : 'Save Pricing'}
            </button>
            <button type="button" onClick={onClose} className="btn-secondary px-4">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Add Member Modal — creates a member directly under a specific gym, the
// same fields a gym owner fills in on their own Add Member page, targeted
// via an explicit gymOwnerId that only a super admin is allowed to send.
const AddMemberModal = ({ gymOwnerId, onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    fullName: '',
    phoneNumber: '',
    email: '',
    address: ''
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (formData.phoneNumber.length !== 10) {
      toast.error('Enter a valid 10-digit phone number');
      return;
    }

    setLoading(true);
    try {
      await axios.post('/api/members', {
        ...formData,
        phoneNumber: toStoredPhone(formData.phoneNumber),
        gymOwnerId
      });
      toast.success('Member added successfully!');
      onSuccess();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to add member');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-foreground">Add Member</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Full Name *</label>
            <input
              type="text"
              className="input"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label">Phone Number *</label>
            <div className="flex">
              <span className="input rounded-r-none border-r-0 !w-16 shrink-0 flex items-center justify-center text-muted-foreground">
                +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                className="input rounded-l-none"
                placeholder="9876543210"
                maxLength={10}
                value={formData.phoneNumber}
                onChange={(e) => setFormData({ ...formData, phoneNumber: digitsOnly(e.target.value).slice(0, 10) })}
                required
              />
            </div>
          </div>
          <div>
            <label className="label">Email</label>
            <input
              type="email"
              className="input"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Address</label>
            <textarea
              className="input"
              rows="2"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            />
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" disabled={loading} className="flex-1 btn-primary">
              {loading ? 'Adding...' : 'Add Member'}
            </button>
            <button type="button" onClick={onClose} className="btn-secondary px-4">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AdminGymDetail;
