import { Search } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/utils';
import Img from '@/components/common/Img';

const stats = [
	{ label: 'Keys traded on-chain' },
	{ label: 'Bonding curve pricing' },
	{ label: 'Soroban smart contracts' },
	{ label: 'Open source' },
	{ label: 'Built on Stellar' },
	{ label: 'No middleman' },
	{ label: 'Settles in seconds' },
	{ label: 'Creator-owned markets' },
	{ label: 'Early holders win' },
	{ label: 'Gated content access' },
];

export default function Hero() {
	const [query, setQuery] = useState('');
	const reducedMotion = useReducedMotion();
	const navigate = useNavigate();

	function handleSearch(e: React.FormEvent) {
		e.preventDefault();
		const trimmed = query.trim();
		if (!trimmed) return;
		void navigate(`/search?q=${encodeURIComponent(trimmed)}`);
	}

	return (
		<section className="relative h-[95vh] w-full overflow-hidden">
			{/* Background image */}
			<Img width={1920} height={1080} priority
				src="/images/hero-bg.avif"
				alt=""
				className="hero-bg-animate absolute inset-0 h-full w-full object-cover"
			/>

			{/* Very light tint */}
			<div className="absolute inset-0 bg-[#04090f]/28" />

			{/* Noise texture */}
			<div
				className="pointer-events-none absolute inset-0 opacity-[0.18]"
				style={{ backgroundImage: 'url(/images/noise.png)', backgroundRepeat: 'repeat' }}
			/>

			{/* Bottom-to-top fade */}
			<div
				className="absolute inset-x-0 bottom-0 h-[45%] backdrop-blur-[150px]"
				style={{
					maskImage: 'linear-gradient(to top, black 0%, black 20%, transparent 100%)',
					WebkitMaskImage: 'linear-gradient(to top, black 0%, black 20%, transparent 100%)',
				}}
			/>
			<div className="absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-[#04090f]/30 via-[#04090f]/5 to-transparent" />

			{/* Main content */}
			<div className="relative bottom-12 z-10 flex h-full flex-col items-center justify-center px-6 text-center md:bottom-0">

				{/* Eyebrow */}
				<div
					className="hero-animate flex items-center gap-3"
					style={{ animationDelay: '0ms' }}
				>
					<span className="h-px w-8 bg-white/25" />
					<Img width={10} height={10} priority src="/icons/key.svg" alt="" className="size-2.5 opacity-35" />
					<span className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/45">
						Marketplace built on Stellar
					</span>
					<span className="h-px w-8 bg-white/25" />
				</div>

				{/* Headline */}
				<h1
					className="hero-animate mt-6 font-pt-serif text-[clamp(1.95rem,5.5vw,3.5rem)] font-normal leading-[1.1] text-white"
					style={{ animationDelay: '120ms' }}
				>
					<span>
						Own a piece{' '}
						<Img width={12} height={12}
							src="/icons/key.svg"
							alt=""
							className="hidden size-[0.75em] -translate-y-[0.1em] align-middle opacity-50 sm:inline"
						/>{' '}
						of every
					</span>
					<br />
					<span className="italic text-white/75">creator you believe in.</span>
				</h1>

				{/* Sub */}
				<p
					className="hero-animate mt-5 max-w-md font-jakarta text-sm leading-relaxed text-white/50"
					style={{ animationDelay: '220ms' }}
				>
					Buy and sell creator keys on Stellar. Hold keys to unlock exclusive
					content. The earlier you believe, the more you gain.
				</p>

				{/* Search */}
				<form
					onSubmit={handleSearch}
					className="hero-animate mt-10 w-full max-w-md"
					style={{ animationDelay: '340ms' }}
				>
					<div
						className="flex items-center rounded-full border border-white/10 bg-[#04090f]/65 backdrop-blur-md"
						style={{
							boxShadow: `
								0 1px 2px rgba(0,0,0,0.20),
								0 4px 8px rgba(0,0,0,0.18),
								0 12px 24px rgba(0,0,0,0.14),
								0 24px 48px rgba(0,0,0,0.10),
								inset 0 1px 0 rgba(255,255,255,0.06)
							`,
						}}
					>
						<input
							type="text"
							value={query}
							onChange={e => setQuery(e.target.value)}
							placeholder="Creator ID or wallet address…"
							className="min-w-0 flex-1 bg-transparent px-5 py-3.5 font-jakarta text-sm text-white placeholder-white/30 outline-none"
						/>
						<button
							type="submit"
							aria-label="Search"
							className="flex items-center justify-center border-l border-white/10 px-4 py-3.5 text-white/40 transition-colors hover:text-white"
						>
							<Search className="size-4" />
						</button>
					</div>
				</form>
			</div>

			{/* Infinite scrolling stats strip. With reduced motion the marquee is
			    replaced by a manually scrollable strip. */}
			<div
				className={cn(
					'absolute inset-x-0 bottom-15 z-10',
					reducedMotion ? 'overflow-x-auto' : 'overflow-hidden'
				)}
			>
				<div
					className={cn(
						'flex w-max items-center gap-0',
						!reducedMotion && 'animate-marquee'
					)}
				>
					{[...stats, ...stats].map((item, i) => (
						<div key={i} className="flex items-center gap-6 px-6">
							<span className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.15em] text-white/35">
								{item.label}
							</span>
							<span className="size-1 rounded-full bg-white/20" />
						</div>
					))}
				</div>
			</div>
		</section>
	);
}
