import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft, Send, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useStellarWallet } from '@/hooks/useStellarWallet';
import { useProfileStore } from '@/hooks/useProfileStore';
import { useCreateProposalMutation } from '@/hooks/useGovernanceProposals';
import { governanceContractService } from '@/services/governanceContract.service';
import showToast from '@/utils/toast.util';

const TITLE_MAX_LENGTH = 120;
const DESCRIPTION_MAX_LENGTH = 2000;
const DEFAULT_VOTING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const PARAMETER_OPTIONS = [
  { value: 'quorum_threshold', label: 'Quorum Threshold', description: 'Minimum votes needed to pass' },
  { value: 'voting_period', label: 'Voting Period', description: 'Duration of voting window' },
  { value: 'fee_bps', label: 'Fee Basis Points', description: 'Platform fee percentage' },
  { value: 'min_key_price', label: 'Minimum Key Price', description: 'Floor price for keys' },
];

export default function ProposalCreatePage() {
  const navigate = useNavigate();
  const { address, isConnected, activeSigner } = useStellarWallet();
  const profile = useProfileStore(state => state.profile);
  const createProposalMutation = useCreateProposalMutation(address);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [parameterTarget, setParameterTarget] = useState('');
  const [proposedValue, setProposedValue] = useState('');
  const [discussionLink, setDiscussionLink] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [proposalId, setProposalId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Eligibility check - simplified for now (profile exists and is verified)
  const isEligible = profile && profile.emailVerified;

  if (!isConnected) {
    return (
      <main className="min-h-screen bg-[#06111f] px-6 py-16 text-white md:px-12">
        <div className="mx-auto max-w-2xl text-center space-y-6 py-20">
          <AlertCircle className="mx-auto h-12 w-12 text-amber-400" />
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight">Connect your wallet</h1>
            <p className="text-white/50">
              Connect a Stellar wallet to create governance proposals.
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (!isEligible) {
    return (
      <main className="min-h-screen bg-[#06111f] px-6 py-16 text-white md:px-12">
        <div className="mx-auto max-w-2xl text-center space-y-6 py-20">
          <AlertCircle className="mx-auto h-12 w-12 text-red-400" />
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight">Not eligible</h1>
            <p className="text-white/50">
              You need at least 100 governance tokens to create proposals.
            </p>
          </div>
          <Link
            to="/governance"
            className="text-amber-400 hover:underline"
          >
            Back to governance
          </Link>
        </div>
      </main>
    );
  }

  if (isSubmitted && proposalId) {
    return (
      <main className="min-h-screen bg-[#06111f] px-6 py-16 text-white md:px-12">
        <div className="mx-auto max-w-2xl text-center space-y-6 py-20">
          <CheckCircle className="mx-auto h-12 w-12 text-emerald-400" />
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight">Proposal submitted</h1>
            <p className="text-white/50">
              Your proposal has been submitted with ID: <span className="font-mono text-white/70">{proposalId}</span>
            </p>
          </div>
          <Button
            onClick={() => {
              void navigate(`/governance?proposal=${proposalId}`);
            }}
            className="rounded-xl"
          >
            View Proposal
          </Button>
        </div>
      </main>
    );
  }

  const validateFields = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const trimmedValue = proposedValue.trim();
    const trimmedLink = discussionLink.trim();

    if (!trimmedTitle) errors.title = 'Title is required.';
    else if (trimmedTitle.length > TITLE_MAX_LENGTH)
      errors.title = `Title must be ${TITLE_MAX_LENGTH} characters or fewer.`;
    if (!trimmedDesc) errors.description = 'Description is required.';
    else if (trimmedDesc.length > DESCRIPTION_MAX_LENGTH)
      errors.description = `Description must be ${DESCRIPTION_MAX_LENGTH} characters or fewer.`;
    if (!parameterTarget) errors.parameterTarget = 'Parameter target is required.';
    const parsedValue = Number(trimmedValue);
    if (!trimmedValue) errors.proposedValue = 'Proposed value is required.';
    else if (!Number.isFinite(parsedValue) || parsedValue < 0)
      errors.proposedValue = 'Proposed value must be a non-negative number.';
    if (trimmedLink && !/^https?:\/\/\S+$/i.test(trimmedLink))
      errors.discussionLink = 'Discussion link must be a valid HTTP(S) URL.';
    return errors;
  };

  const submitProposal = async () => {
    const errors = validateFields();
    setFieldErrors(errors);
    setSubmitError(null);
    if (Object.keys(errors).length > 0) return;
    if (!address || !activeSigner) {
      const msg = 'Connect an active Stellar signer to submit a proposal.';
      setSubmitError(msg);
      showToast.error(msg);
      return;
    }
    setIsSubmitting(true);
    try {
      const contractResult = await governanceContractService.createProposal({
        creator: address,
        title: title.trim(),
        description: description.trim(),
        parameterTarget,
        proposedValue: proposedValue.trim(),
        discussionLink: discussionLink.trim() || undefined,
        signer: activeSigner,
      });
      const created = await createProposalMutation.mutateAsync({
        creatorId: address,
        title: title.trim(),
        description: description.trim(),
        endDate: new Date(Date.now() + DEFAULT_VOTING_WINDOW_MS).toISOString(),
      });
      const resolvedId = created.id || contractResult.proposalId;
      if (!resolvedId) throw new Error('Proposal was submitted but no proposal ID was returned.');
      setProposalId(resolvedId);
      setIsSubmitted(true);
      showToast.success('Proposal submitted successfully');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to submit proposal';
      setSubmitError(message);
      showToast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await submitProposal();
  };

  const isFormValid = title.trim() && description.trim() && parameterTarget && proposedValue.trim();

  return (
    <main className="min-h-screen bg-[#06111f] px-4 py-8 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl">
        {/* Back nav */}
        <Link
          to="/governance"
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-white/40 transition-colors hover:text-white/70"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to governance
        </Link>

        {/* Header */}
        <div className="mb-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-amber-400/80">
            Governance
          </p>
          <h1 className="mt-1 font-jakarta text-3xl font-black tracking-tight sm:text-4xl">
            Create Proposal
          </h1>
          <p className="mt-2 max-w-lg text-sm text-white/50">
            Submit a parameter change proposal for on-chain voting.
          </p>
        </div>

        {/* Proposal Form */}
        <form
          onSubmit={e => {
            void handleSubmit(e);
          }}
          className="space-y-6"
        >
          <div className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8 space-y-6">
            {/* Title */}
            <div className="space-y-2">
              <label htmlFor="title" className="text-sm font-semibold text-white/70">
                Title *
              </label>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTitle(e.target.value)}
                placeholder="e.g., Increase quorum threshold to 60%"
                className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                required
              />
              {fieldErrors.title && <p role="alert" className="text-xs text-red-400">{fieldErrors.title}</p>}
            </div>

            {/* Description */}
            <div className="space-y-2">
              <label htmlFor="description" className="text-sm font-semibold text-white/70">
                Description *
              </label>
              <textarea
                id="description"
                value={description}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDescription(e.target.value)}
                placeholder="Explain the rationale for this change..."
                rows={4}
                className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                required
              />
              {fieldErrors.description && <p role="alert" className="text-xs text-red-400">{fieldErrors.description}</p>}
            </div>

            {/* Parameter Target */}
            <div className="space-y-2">
              <label htmlFor="parameter" className="text-sm font-semibold text-white/70">
                Parameter to Change *
              </label>
              <select
                id="parameter"
                value={parameterTarget}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setParameterTarget(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                required
              >
                <option value="">Select a parameter</option>
                {PARAMETER_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} - {opt.description}
                  </option>
                ))}
              </select>
              {fieldErrors.parameterTarget && <p role="alert" className="text-xs text-red-400">{fieldErrors.parameterTarget}</p>}
            </div>

            {/* Proposed Value */}
            <div className="space-y-2">
              <label htmlFor="value" className="text-sm font-semibold text-white/70">
                Proposed Value *
              </label>
              <input
                id="value"
                type="text"
                value={proposedValue}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setProposedValue(e.target.value)}
                placeholder="e.g., 60"
                className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                required
              />
              {fieldErrors.proposedValue && <p role="alert" className="text-xs text-red-400">{fieldErrors.proposedValue}</p>}
            </div>

            {/* Discussion Link */}
            <div className="space-y-2">
              <label htmlFor="discussion" className="text-sm font-semibold text-white/70">
                Discussion Link
              </label>
              <input
                id="discussion"
                type="text"
                value={discussionLink}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDiscussionLink(e.target.value)}
                placeholder="https://forum.example.com/proposal-123"
                className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              />
              {fieldErrors.discussionLink && <p role="alert" className="text-xs text-red-400">{fieldErrors.discussionLink}</p>}
            </div>
          </div>
          {submitError && (
            <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              <span>{submitError}</span>
              <Button type="button" variant="outline" size="sm" onClick={() => void submitProposal()} disabled={isSubmitting}>Retry</Button>
            </div>
          )}

          {/* Submit */}
          <Button
            type="submit"
            disabled={!isFormValid || isSubmitting}
            className="w-full rounded-xl font-bold"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                <Send className="mr-2 h-4 w-4" />
                Submit Proposal
              </>
            )}
          </Button>
        </form>
      </div>
    </main>
  );
}
