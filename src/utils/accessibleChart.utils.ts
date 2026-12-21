export interface TimeSeriesPoint {
	timestamp: string;
	[key: string]: string | number;
}

/**
 * Generates an accessible summary string describing trends and extrema in a time series.
 */
export function generateTimeSeriesSummary(
	data: TimeSeriesPoint[],
	valueKey: string,
	valueLabel = 'value'
): string {
	if (data.length === 0) return 'No data available.';

	const values = data
		.map(d => Number(d[valueKey]))
		.filter(v => Number.isFinite(v));

	if (values.length === 0) return 'No data available.';

	const high = Math.max(...values);
	const low = Math.min(...values);
	const latest = values[values.length - 1];
	const first = values[0];
	const trend =
		latest > first ? 'trending up' : latest < first ? 'trending down' : 'flat';

	return `${valueLabel.charAt(0).toUpperCase() + valueLabel.slice(1)} data for ${data.length} points. High: ${high.toLocaleString()}, low: ${low.toLocaleString()}, latest: ${latest.toLocaleString()}. ${trend.charAt(0).toUpperCase() + trend.slice(1)}.`;
}
