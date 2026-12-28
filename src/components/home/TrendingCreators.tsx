import { ArrowRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import TrendingCreatorCard from './TrendingCreatorCard';
import { useCreatorPrices } from '@/hooks/useCreatorPrices';
import { selectTrendingCreators } from '@/utils/trendingCreators.utils';

export default function TrendingCreators() {
	const headingRef = useRef<HTMLDivElement>(null);
	const gridRef = useRef<HTMLDivElement>(null);
	const { data, isLoading, isError } = useCreatorPrices();
	const creators = selectTrendingCreators(data ?? []);

	useEffect(() => {
		const observer = new IntersectionObserver(
			entries => {
				entries.forEach(entry => {
					if (entry.isIntersecting) {
						entry.target.classList.add('is-visible');
						observer.unobserve(entry.target);
					}
				});
			},
			{ threshold: 0.1 }
		);

		if (headingRef.current) observer.observe(headingRef.current);
		if (gridRef.current) observer.observe(gridRef.current);

		return () => observer.disconnect();
	}, []);

	return (
		<section
			className="bg-white px-6 py-20"
			style={{
				backgroundImage:
					'radial-gradient(circle, #d1d5db 0.75px, transparent 0.75px)',
				backgroundSize: '22px 22px',
			}}
		>
			<div className="mx-auto max-w-5xl">
				{/* Header */}
				<div ref={headingRef} className="scroll-reveal">
					{/* Eyebrow */}
					<div className="flex items-center gap-2">
						<span className="size-1.5 rounded-full bg-gray-300" />
						<span className="font-jakarta text-sm text-gray-400">
							Trending now
						</span>
					</div>

					{/* Heading + View all */}
					<div className="mt-3 flex items-end justify-between gap-6">
						<h2 className="font-pt-serif text-[clamp(1.6rem,3.5vw,2.4rem)] font-normal leading-[1.15]">
							<span className="text-gray-900">
								Creators worth holding,
							</span>
							<br />
							<span className="text-gray-400">
								before the price tells you so.
							</span>
						</h2>
						<Link
							to="/marketplace"
							className="mb-1 md:flex hidden shrink-0 items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-gray-400 transition-colors hover:text-gray-900"
						>
							View all
							<ArrowRight className="size-3.5" />
						</Link>
					</div>
				</div>

				{/* Grid */}
				<div
					ref={gridRef}
					className="scroll-reveal mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
					style={{ animationDelay: '100ms' }}
				>
					{creators.map(creator => (
						<TrendingCreatorCard key={creator.id} creator={creator} />
					))}
				</div>
				{creators.length === 0 && (
					<p
						role="status"
						data-testid="trending-creators-empty"
						className="mt-10 rounded-xl border border-dashed border-gray-300 p-8 text-center font-jakarta text-sm text-gray-500"
					>
						{isLoading
							? 'Loading trending creators…'
							: isError
								? 'Trending creators are unavailable right now. Please try again later.'
								: 'No creator keys are trending yet.'}
					</p>
				)}
			</div>
		</section>
	);
}
