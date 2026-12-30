export { ChartCard } from './chart-card';
export { HorizontalBarChart } from './horizontal-bar-chart';
export type { BarDatum } from './horizontal-bar-chart';
export { DonutChart } from './donut-chart';
export type { DonutSegment } from './donut-chart';
export { Sparkline } from './sparkline';
export type { SparklinePoint } from './sparkline';
export { Gauge } from './gauge';
export { RadarChart } from './radar-chart';
export type { RadarAxis } from './radar-chart';
export { StatCard } from './stat-card';
export { StatHelpTooltip } from './stat-help-tooltip';
export type { StatHelpContent } from './stat-help-tooltip';
export { GeoLogo } from './geo-logo';

// ─── Dashboard primitives (Phase A) ───
export { LineChart } from './line-chart';
export type { LineChartProps, LineSeries } from './line-chart';
export { AreaChart } from './area-chart';
export type { AreaChartProps, AreaSeries } from './area-chart';
export { StackedBar } from './stacked-bar';
export type { StackedBarProps, StackedBarSeries } from './stacked-bar';
export { Heatmap } from './heatmap';
export type { HeatmapProps, HeatmapCell } from './heatmap';
export { KpiTile } from './kpi-tile';
export type { KpiTileProps } from './kpi-tile';
export { SectionHeader } from './section-header';
export { Tabs } from './tabs';
export type { TabItem } from './tabs';
export { DataTable } from './data-table';
export type { DataTableColumn } from './data-table';
export { EmptyState } from './empty-state';
export { SidebarNav } from './sidebar-nav';
export type { NavItem } from './sidebar-nav';
export { SidebarFooter } from './sidebar-footer';
export type { SidebarFooterProps } from './sidebar-footer';

// ─── Layout system (Phase 2) ───
export { Panel } from './panel';
export type { PanelProps } from './panel';
export { DashboardGrid, GridCell } from './dashboard-grid';
export type { DashboardGridProps, GridCellProps, GridSpan } from './dashboard-grid';
export { MetricRow } from './metric-row';
export type { MetricRowProps } from './metric-row';

// ─── Analytics charts (Phase 3) ───
export { ScatterPlot } from './scatter-plot';
export type { ScatterPlotProps, ScatterPoint } from './scatter-plot';
export { BulletChart } from './bullet-chart';
export type { BulletChartProps, BulletDatum } from './bullet-chart';
export { Treemap } from './treemap';
export type { TreemapProps, TreemapItem } from './treemap';
export { WaterfallChart } from './waterfall-chart';
export type { WaterfallChartProps, WaterfallStep } from './waterfall-chart';
export { HeatmapCalendar } from './heatmap-calendar';
export type { HeatmapCalendarProps, CalendarDay } from './heatmap-calendar';
export { RadialGauge } from './radial-gauge';
export type { RadialGaugeProps } from './radial-gauge';
export { MultiLineChart } from './multi-line-chart';
export type { MultiLineChartProps, MultiLineSeries } from './multi-line-chart';
