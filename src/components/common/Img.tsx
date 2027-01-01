import React from 'react';

type NativeImgProps = Omit<
	React.ImgHTMLAttributes<HTMLImageElement>,
	'width' | 'height' | 'alt' | 'loading' | 'decoding'
>;

export interface ImgProps extends NativeImgProps {
	/** Intrinsic width in CSS px. Required so the browser can reserve space. */
	width: number;
	/** Intrinsic height in CSS px. Required so the browser can reserve space. */
	height: number;
	/** Use alt="" for decorative images. */
	alt: string;
	/** Mark the main above-the-fold image: loads eagerly with high fetch priority. */
	priority?: boolean;
}

/**
 * Shared <img> wrapper: always sets width/height (layout reservation),
 * lazy loading (unless `priority`), and async decoding.
 * Decorative images (alt="") are also hidden from assistive tech.
 */
export const Img: React.FC<ImgProps> = ({
	priority = false,
	alt,
	...rest
}) => (
	<img
		{...rest}
		alt={alt}
		aria-hidden={alt === '' ? true : rest['aria-hidden']}
		loading={priority ? 'eager' : 'lazy'}
		decoding="async"
		fetchPriority={priority ? 'high' : 'auto'}
	/>
);

export default Img;
