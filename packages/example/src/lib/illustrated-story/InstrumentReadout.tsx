import type {FC} from 'react';

export type InstrumentReadoutProps = {
	label: string;
	status: string;
	level: 'normal' | 'warning' | 'critical';
	value: string;
	numeric: boolean;
	detail: string | null;
	density: 'full' | 'compact';
	footer:
		| {kind: 'action'; text: string}
		| {kind: 'progress'; amount: number}
		| null;
	visibility: number;
};

export const InstrumentReadout: FC<InstrumentReadoutProps> = ({
	label,
	status,
	level,
	value,
	numeric,
	detail,
	density,
	footer,
	visibility,
}) => {
	const compact = density === 'compact';
	const accent =
		level === 'critical'
			? '#ffae8d'
			: level === 'warning'
				? '#ecc184'
				: '#9fd6bd';
	const glass =
		level === 'critical'
			? '#2b1d19f5'
			: level === 'warning'
				? '#2a261def'
				: '#142521ed';
	return (
		<div
			role="group"
			aria-label={label}
			style={{
				position: 'relative',
				display: 'grid',
				gridTemplateRows: compact
					? footer
						? '25px 50px 28px'
						: '25px 61px'
					: '30px 83px 35px',
				padding: compact ? '0 11px 0 13px' : '0 12px 0 15px',
				clipPath:
					'polygon(0 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%)',
				background: `linear-gradient(115deg, ${glass}, #131c1bed)`,
				boxShadow: `inset 2px 0 ${accent}, inset 0 0 0 1px ${accent}55`,
				color: '#f6ebdc',
				fontFamily: 'Bahnschrift, "Trebuchet MS", "Segoe UI", sans-serif',
				opacity: visibility,
				pointerEvents: 'none',
			}}
		>
			<div
				style={{
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'space-between',
					gap: 6,
					borderBottom: `1px solid ${accent}46`,
				}}
			>
				<span
					style={{
						fontSize: compact ? 11 : 12,
						fontWeight: 600,
						letterSpacing: compact ? 0.85 : 1.25,
						textTransform: 'uppercase',
					}}
				>
					{label}
				</span>
				<span
					style={{
						display: 'flex',
						alignItems: 'center',
						gap: 5,
						color: accent,
						fontSize: compact ? 10 : 11,
						fontWeight: 650,
						letterSpacing: 1,
						textTransform: 'uppercase',
						whiteSpace: 'nowrap',
					}}
				>
					<svg
						width={13}
						height={13}
						viewBox="0 0 16 16"
						fill="none"
						stroke="currentColor"
						strokeWidth={1.15}
						aria-hidden="true"
					>
						{level === 'normal' ? (
							<path d="M8 2.2L13.8 8L8 13.8L2.2 8ZM6.1 8h3.8" />
						) : (
							<path d="M8 1.9L14.3 13.4H1.7ZM8 5.7V9.1m0 1.4v.9" />
						)}
					</svg>
					{status}
				</span>
			</div>
			<div
				style={{display: 'grid', alignContent: 'center', gap: compact ? 2 : 5}}
			>
				<div
					style={{
						fontSize: numeric ? (compact ? 30 : 39) : compact ? 22 : 27,
						fontWeight: 650,
						lineHeight: 1.06,
						letterSpacing: numeric ? -0.9 : -0.45,
						fontVariantNumeric: 'tabular-nums',
						color: numeric
							? accent
							: level === 'critical'
								? '#ffe2d1'
								: '#f6ebdc',
					}}
				>
					{value}
				</div>
				{detail === null ? null : (
					<div
						style={{
							fontSize: compact ? 14 : 15.5,
							lineHeight: 1.23,
							color: level === 'normal' ? '#cee0d7' : '#ead2c1',
						}}
					>
						{detail}
					</div>
				)}
			</div>
			{compact && footer === null ? null : (
				<div
					style={{
						display: 'flex',
						alignItems: 'center',
						gap: 8,
						borderTop: `1px solid ${accent}46`,
						color: accent,
					}}
				>
					{footer?.kind === 'action' ? (
						<>
							<svg
								width={11}
								height={12}
								viewBox="0 0 11 12"
								fill="none"
								stroke="currentColor"
								strokeWidth={1.4}
								aria-hidden="true"
							>
								<path d="M2 2l4 4-4 4M6 2l4 4-4 4" />
							</svg>
							<span
								style={{
									fontSize: compact ? 12 : 13.5,
									fontWeight: 700,
									letterSpacing: 1.45,
									textTransform: 'uppercase',
								}}
							>
								{footer.text}
							</span>
						</>
					) : footer?.kind === 'progress' ? (
						<div
							aria-hidden="true"
							style={{width: '100%', height: 5, background: `${accent}25`}}
						>
							<div
								style={{
									width: `${Math.min(1, Math.max(0, footer.amount)) * 100}%`,
									height: 5,
									background: `repeating-linear-gradient(90deg, ${accent} 0 11px, transparent 11px 14px)`,
								}}
							/>
						</div>
					) : null}
					{footer?.kind === 'progress' ? null : (
						<span
							aria-hidden="true"
							style={{
								marginLeft: 'auto',
								width: footer ? 24 : 68,
								height: 6,
								opacity: 0.65,
								background: `repeating-linear-gradient(-55deg, ${accent} 0 1px, transparent 1px 5px)`,
							}}
						/>
					)}
				</div>
			)}
		</div>
	);
};
