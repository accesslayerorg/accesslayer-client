import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
	MAX_POLL_OPTIONS,
	MIN_POLL_OPTIONS,
	POLL_DURATION_PRESETS,
	validateCreatePollInput,
	type CreatePollInput,
} from '@/utils/communityPolls.utils';

interface CreatePollModalProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onCreate: (input: CreatePollInput) => void;
}

const DEFAULT_DURATION_HOURS = POLL_DURATION_PRESETS[0].hours;

export default function CreatePollModal({
	open,
	onOpenChange,
	onCreate,
}: CreatePollModalProps) {
	const [question, setQuestion] = useState('');
	const [options, setOptions] = useState<string[]>(['', '']);
	const [durationHours, setDurationHours] = useState<number>(
		DEFAULT_DURATION_HOURS
	);
	const [error, setError] = useState<string | null>(null);

	const resetForm = () => {
		setQuestion('');
		setOptions(['', '']);
		setDurationHours(DEFAULT_DURATION_HOURS);
		setError(null);
	};

	const handleOpenChange = (nextOpen: boolean) => {
		if (!nextOpen) resetForm();
		onOpenChange(nextOpen);
	};

	const handleOptionChange = (index: number, value: string) => {
		setOptions(prev => prev.map((item, i) => (i === index ? value : item)));
		if (error) setError(null);
	};

	const handleAddOption = () => {
		if (options.length >= MAX_POLL_OPTIONS) return;
		setOptions(prev => [...prev, '']);
	};

	const handleRemoveOption = (index: number) => {
		if (options.length <= MIN_POLL_OPTIONS) return;
		setOptions(prev => prev.filter((_, i) => i !== index));
		if (error) setError(null);
	};

	const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const result = validateCreatePollInput({
			question,
			options,
			durationHours,
		});
		if (!result.valid) {
			setError(result.error ?? 'Please check your poll fields.');
			return;
		}
		onCreate({
			question: result.normalizedQuestion,
			options: result.normalizedOptions,
			durationHours,
		});
		resetForm();
		onOpenChange(false);
	};

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent className="border-white/10 bg-[#0b192c] text-white sm:max-w-lg">
				<DialogHeader>
					<DialogTitle className="font-grotesque text-xl font-black tracking-tight text-white">
						Create Community Poll
					</DialogTitle>
					<DialogDescription className="text-sm text-white/60">
						Post a multiple-choice poll visible to all holders. Only wallets
						holding at least 1 unit of your key can vote.
					</DialogDescription>
				</DialogHeader>

				<form onSubmit={handleSubmit} className="space-y-4">
					<div>
						<label
							htmlFor="poll-question-input"
							className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/70"
						>
							Question
						</label>
						<input
							id="poll-question-input"
							type="text"
							value={question}
							onChange={e => {
								setQuestion(e.target.value);
								if (error) setError(null);
							}}
							placeholder="What should we build next?"
							maxLength={200}
							className="w-full rounded-xl border border-white/15 bg-black/25 px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-amber-400/70 focus:outline-none"
						/>
					</div>

					<div className="space-y-2.5">
						<div className="flex items-center justify-between">
							<span className="text-xs font-semibold uppercase tracking-wider text-white/70">
								Options ({options.length}/{MAX_POLL_OPTIONS})
							</span>
							{options.length < MAX_POLL_OPTIONS && (
								<button
									type="button"
									onClick={handleAddOption}
									className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:text-amber-200"
								>
									<Plus className="h-3.5 w-3.5" aria-hidden="true" />
									Add option
								</button>
							)}
						</div>

						{options.map((option, index) => (
							<div key={index} className="flex items-center gap-2">
								<input
									type="text"
									aria-label={`Option ${index + 1}`}
									value={option}
									onChange={e =>
										handleOptionChange(index, e.target.value)
									}
									placeholder={`Option ${index + 1}`}
									maxLength={100}
									className="flex-1 rounded-xl border border-white/15 bg-black/25 px-3.5 py-2 text-sm text-white placeholder:text-white/35 focus:border-amber-400/70 focus:outline-none"
								/>
								{options.length > MIN_POLL_OPTIONS && (
									<button
										type="button"
										onClick={() => handleRemoveOption(index)}
										aria-label={`Remove option ${index + 1}`}
										className="rounded-lg border border-white/10 p-2 text-white/55 hover:border-red-400/40 hover:text-red-300"
									>
										<Trash2 className="h-4 w-4" aria-hidden="true" />
									</button>
								)}
							</div>
						))}
					</div>

					<div>
						<label
							htmlFor="poll-duration-select"
							className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/70"
						>
							Poll Duration
						</label>
						<select
							id="poll-duration-select"
							value={durationHours}
							onChange={e => setDurationHours(Number(e.target.value))}
							className="w-full rounded-xl border border-white/15 bg-[#081322] px-3.5 py-2.5 text-sm text-white focus:border-amber-400/70 focus:outline-none"
						>
							{POLL_DURATION_PRESETS.map(preset => (
								<option key={preset.hours} value={preset.hours}>
									{preset.label}
								</option>
							))}
						</select>
					</div>

					{error && (
						<p
							role="alert"
							className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200"
						>
							{error}
						</p>
					)}

					<DialogFooter className="pt-2">
						<Button
							type="button"
							variant="outline"
							onClick={() => handleOpenChange(false)}
							className="border-white/15 bg-transparent text-white hover:bg-white/10"
						>
							Cancel
						</Button>
						<Button
							type="submit"
							className="bg-amber-400 font-semibold text-slate-950 hover:bg-amber-300"
						>
							Publish Poll
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
