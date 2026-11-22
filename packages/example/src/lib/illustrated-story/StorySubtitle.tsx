import type {FC} from 'react';

export type StorySubtitleProps = {text: string; align: 'center' | null};

export const StorySubtitle: FC<StorySubtitleProps> = ({text, align}) => {
	if (text === '') return null;

	return (
		<div
			style={{
				position: 'absolute',
				bottom: 22,
				left: '50%',
				transform: 'translateX(-50%)',
				width: 'max-content',
				maxWidth: 900,
				font: '600 24px/33px "Segoe UI", Arial, sans-serif',
				color: 'white',
				whiteSpace: 'pre-line',
				textAlign: align ?? undefined,
			}}
		>
			<span
				style={{
					backgroundColor: 'rgba(0, 0, 0, .82)',
					boxDecorationBreak: 'clone',
					WebkitBoxDecorationBreak: 'clone',
					padding: '2px 8px',
				}}
			>
				{text}
			</span>
		</div>
	);
};
