import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useBatchTradeMutation, useWalletHoldings, type BatchTradeOrder } from '@/hooks/useWallet';
import { useConnectedWallet } from '@/hooks/useWatchlist';
import { courseService, type Course } from '@/services/course.service';
import { calculateFeeBreakdown } from '@/utils/pricePreview.utils';
import { formatPriceImpact } from '@/utils/priceImpact.utils';
import { computeBatchPriceImpactSummary } from '@/utils/batchTrade.utils';
import type { BatchTradeItem } from '@/types/batchTrade.types';
import { formatXlm } from '@/hooks/useFormatXlm';
import FiatValue from '@/components/common/FiatValue';
import { STROOPS_PER_XLM } from '@/constants/stellar';
import DemoDataBanner from '@/components/common/DemoDataBanner';
import { getSimulatedActionState } from '@/utils/demoMode.utils';

type DraftOrder = { id: string; creatorId: string; side: 'buy' | 'sell'; quantity: number };

export default function BatchTradePanel({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
	const wallet = useConnectedWallet(state => state.walletKey);
	const holdingsQuery = useWalletHoldings(wallet === 'guest' ? '' : wallet);
	const coursesQuery = useQuery({ queryKey: ['batch-trade-courses'], queryFn: () => courseService.getCourses(), enabled: open });
	const mutation = useBatchTradeMutation(wallet);
	const simulatedBatch = getSimulatedActionState('batch-trading');
	const [orders, setOrders] = useState<DraftOrder[]>([]);
	const [creatorId, setCreatorId] = useState('');
	const [side, setSide] = useState<'buy' | 'sell'>('buy');
	const [quantity, setQuantity] = useState(1);
	const [slippageBps, setSlippageBps] = useState<number | ''>(500);
	const [results, setResults] = useState<Awaited<ReturnType<typeof mutation.mutateAsync>>['results'] | null>(null);
	const courses = useMemo(() => coursesQuery.data ?? [], [coursesQuery.data]);
	const holdings = useMemo(() => holdingsQuery.data ?? [], [holdingsQuery.data]);
	const getCourse = useCallback((id: string) => courses.find(course => course.id === id), [courses]);
	const orderCost = useCallback((order: DraftOrder) => {
		const course = getCourse(order.creatorId);
		const price = Number(course?.priceStroops) || 0;
		return order.side === 'buy' ? calculateFeeBreakdown({ quantity: order.quantity, keyPriceStroops: price, currentSupply: course?.creatorShareSupply ?? 0, protocolFeeBps: course?.protocolFeeBps ?? 500, creatorFeeBps: course?.creatorFeeBps ?? 500 }).totalCostStroops : 0;
	}, [getCourse]);
	const totalBuyCost = useMemo(() => orders.filter(order => order.side === 'buy').reduce((sum, order) => sum + orderCost(order), 0), [orders, orderCost]);
	const orderSellProceeds = useCallback((order: DraftOrder) => {
		const course = getCourse(order.creatorId);
		const gross = (Number(course?.priceStroops) || 0) * order.quantity;
		const feeBps = (course?.protocolFeeBps ?? 500) + (course?.creatorFeeBps ?? 500);
		return Math.max(0, gross - Math.round(gross * feeBps / 10_000));
	}, [getCourse]);
	const totalSellProceeds = useMemo(
		() => orders.filter(order => order.side === 'sell').reduce((sum, order) => sum + orderSellProceeds(order), 0),
		[orders, orderSellProceeds]
	);
	const netEstimatedCost = totalBuyCost - totalSellProceeds;
	const hasUnpricedOrder = orders.some(order => {
		const price = Number(getCourse(order.creatorId)?.priceStroops);
		return !Number.isFinite(price) || price <= 0;
	});

	const weightedSlippage = useMemo(() => {
		const items: BatchTradeItem[] = orders.map(order => {
			const course = getCourse(order.creatorId);
			return {
				keyId: order.creatorId,
				keyName: course?.title ?? order.creatorId,
				priceStroops: Number(course?.priceStroops) || 0,
				amount: order.quantity,
				direction: order.side,
				slippageTolerance: slippageBps === '' ? 1 : slippageBps / 100,
				currentSupply: course?.creatorShareSupply ?? null,
				protocolFeeBps: course?.protocolFeeBps ?? 500,
				creatorFeeBps: course?.creatorFeeBps ?? 500,
			};
		});
		const summary = computeBatchPriceImpactSummary(items);
		return {
			impactPercent: summary?.totalImpactPercent ?? null,
			unestimated: summary?.unestimatedItemCount ?? orders.length,
		};
	}, [orders, getCourse, slippageBps]);
	const totalFees = useMemo(() => orders.reduce((sum, order) => {
		const course = getCourse(order.creatorId);
		const gross = (Number(course?.priceStroops) || 0) * order.quantity;
		const feeBps = (course?.protocolFeeBps ?? 500) + (course?.creatorFeeBps ?? 500);
		return sum + Math.round(gross * feeBps / 10_000);
	}, 0), [orders, getCourse]);
	const sellTotals = orders.filter(order => order.side === 'sell').reduce((totals, order) => {
		totals.set(order.creatorId, (totals.get(order.creatorId) ?? 0) + order.quantity);
		return totals;
	}, new Map<string, number>());
	const sellExceeded = [...sellTotals].some(([id, quantity]) => {
		const holding = holdings.find(item => item.creatorId === id);
		return quantity > (holding?.liquidQuantity ?? holding?.quantity ?? 0);
	});
	const addOrder = () => {
		if (!creatorId || !Number.isInteger(quantity) || quantity < 1 || !Number.isFinite(quantity)) return;
		const selectedPrice = Number(getCourse(creatorId)?.priceStroops);
		if (!Number.isFinite(selectedPrice) || selectedPrice <= 0) return;
		const heldPosition = holdings.find(item => item.creatorId === creatorId);
		const held = heldPosition?.liquidQuantity ?? heldPosition?.quantity ?? 0;
		if (side === 'sell' && quantity > held) return;
		if (orders.length >= 20) return;
		setOrders(current => [...current, { id: crypto.randomUUID(), creatorId, side, quantity }]);
		setResults(null);
	};
	const execute = async () => {
		if (!orders.length || slippageBps === '' || !Number.isInteger(slippageBps) || slippageBps <= 0 || slippageBps > 5000 || sellExceeded || hasUnpricedOrder || mutation.isPending) return;
	const payload: BatchTradeOrder[] = orders.map(order => {
			const course = getCourse(order.creatorId);
			const priceStroops = Number(course?.priceStroops) || 0;
			return { creatorId: order.creatorId, side: order.side, quantity: order.quantity, slippageBps, priceStroops };
		});
		try {
			const response = await mutation.mutateAsync({ orders: payload, max_total_slippage_bps: slippageBps });
			setResults(response.results);
		} catch {
			// React Query exposes submission errors through mutation.error.
		}
	};
	const close = (next: boolean) => { onOpenChange(next); if (!next) { setResults(null); setOrders([]); } };

	return <Dialog open={open} onOpenChange={close}>
		<DialogContent className="max-w-3xl">
			<DialogHeader><DialogTitle>Batch Trade</DialogTitle><DialogDescription>Queue buys and sells across creator keys, then submit them together.</DialogDescription></DialogHeader>
			<DemoDataBanner feature="batch-trading" />
			{results ? <div className="space-y-3" role="status">
				<h3 className="font-semibold">Batch results</h3>
				{results.map((result, index) => <div key={`${result.creatorId}-${index}`} className="rounded-xl border border-white/10 p-3">
					<div className="flex justify-between"><span>{getCourse(result.creatorId)?.title ?? result.creatorId} · {result.side} {result.quantity}</span><span className="text-emerald-400">{result.success ? 'Simulated' : 'Failed'}</span></div>
					<div className="mt-1 break-all font-mono text-xs text-white/50">{result.success ? `Simulation reference: ${result.transactionHash}` : result.error}</div>
					{result.success && <div className="mt-2 text-xs text-white/60">Reference price: {formatXlm(result.estimatedPriceStroops)} XLM/key · Actual execution price is unavailable until the batch API returns confirmed fills.</div>}
				</div>)}
			</div> : <div className="space-y-4">
				<div className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto_auto]">
					<select aria-label="Creator key" value={creatorId} onChange={event => setCreatorId(event.target.value)} className="rounded-xl bg-slate-900 px-3 py-2 text-white">
						<option value="">Choose creator key</option>{courses.map((course: Course) => <option key={course.id} value={course.id}>{course.title}</option>)}
					</select>
					<select aria-label="Trade side" value={side} onChange={event => setSide(event.target.value as 'buy' | 'sell')} className="rounded-xl bg-slate-900 px-3 py-2 text-white"><option value="buy">Buy</option><option value="sell">Sell</option></select>
					<input aria-label="Order amount" type="number" min={1} step={1} value={quantity} onChange={event => setQuantity(Number(event.target.value))} className="w-24 rounded-xl bg-white/[0.04] px-3 py-2 text-white" />
					<label className="flex items-center gap-2 text-xs text-white/60">Max batch slippage (bps)<input aria-label="Maximum total slippage in basis points" type="number" min={1} max={5000} step={1} value={slippageBps} onChange={event => setSlippageBps(event.target.value === "" ? "" : Number(event.target.value))} className="w-24 rounded-xl bg-white/[0.04] px-3 py-2 text-white" /></label>
					<Button onClick={addOrder} disabled={!creatorId || !Number.isInteger(quantity) || quantity < 1 || orders.length >= 20 || !Number.isFinite(Number(getCourse(creatorId)?.priceStroops)) || Number(getCourse(creatorId)?.priceStroops) <= 0}>Add order ({orders.length}/20)</Button>
				</div>
				{coursesQuery.isLoading && <p className="text-sm text-white/50">Loading creator keys…</p>}
				<div className="max-h-64 space-y-2 overflow-y-auto">{orders.map((order, index) => {
					const course = getCourse(order.creatorId);
					return <div key={order.id} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-3 rounded-xl border border-white/10 p-3 text-sm">
						<span className="min-w-0 truncate">{index + 1}. {course?.title ?? order.creatorId} <span className="text-white/50">{order.side} · {order.quantity} keys · {formatXlm(Number(course?.priceStroops) || 0)} XLM/key</span></span>
						<span className="whitespace-nowrap">{order.side === 'buy' ? `${formatXlm(orderCost(order))} XLM total` : `${formatXlm(orderSellProceeds(order))} XLM net proceeds est.`}</span>
						{order.side === 'sell' && <span className="text-xs text-white/50">Available: {holdings.find(item => item.creatorId === order.creatorId)?.liquidQuantity ?? holdings.find(item => item.creatorId === order.creatorId)?.quantity ?? 0}</span>}
						<Button variant="ghost" onClick={() => setOrders(current => current.filter(item => item.id !== order.id))}>Remove</Button>
					</div>;
				})}</div>
				{sellExceeded && <p role="alert" className="text-sm text-red-400">A sell order exceeds the available key balance.</p>}
				{hasUnpricedOrder && <p role="alert" className="text-sm text-red-400">One or more selected keys have no valid price quote. Refresh market data before submitting.</p>}
				<div className="flex justify-between border-t border-white/10 pt-3 text-sm"><span>Weighted estimated price impact</span><span>{weightedSlippage.impactPercent == null ? 'Unavailable' : formatPriceImpact(weightedSlippage.impactPercent)}{weightedSlippage.unestimated > 0 ? ` · ${weightedSlippage.unestimated} unestimated` : ''}</span></div>
				<div className="flex justify-between border-t border-white/10 pt-3 text-sm"><span>Shared max slippage</span><span>{slippageBps === "" ? "Required" : `${slippageBps} bps (${(slippageBps / 100).toFixed(2)}%)`}</span></div>
				<div className="flex justify-between border-t border-white/10 pt-3 text-sm"><span>Estimated total fees</span><span>{formatXlm(totalFees)} XLM</span></div>
				<div className="flex justify-between text-sm"><span>Estimated buy cost</span><span>{formatXlm(totalBuyCost)} XLM</span></div>
				<div className="flex justify-between text-sm"><span>Estimated sell proceeds</span><span>{formatXlm(totalSellProceeds)} XLM</span></div>
				<div className="flex justify-between font-semibold"><span>Estimated net cost</span><span>{formatXlm(netEstimatedCost)} XLM</span></div>
				{orders.length > 0 && <FiatValue xlmAmount={Math.max(0, netEstimatedCost) / STROOPS_PER_XLM} className="block text-right text-amber-300/70" />}
				<p className="text-xs text-white/50">Estimates use current quotes; final execution prices are determined by the network.</p>
			</div>}
			<DialogFooter><div className="flex gap-2"><Button variant="ghost" onClick={() => close(false)}>Close</Button>{results ? <Button onClick={() => setResults(null)}>Edit orders</Button> : <Button onClick={() => void execute()} disabled={!orders.length || slippageBps === '' || !Number.isInteger(slippageBps) || slippageBps <= 0 || slippageBps > 5000 || sellExceeded || hasUnpricedOrder || mutation.isPending || simulatedBatch.isBlocked} title={simulatedBatch.blockedReason ?? undefined}>{mutation.isPending ? 'Executing batch…' : 'Execute batch'}</Button>}</div></DialogFooter>
		</DialogContent>
	</Dialog>;
}
