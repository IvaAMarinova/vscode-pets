import { PetSize, ColorThemeKind } from '../../common/types';
import { StarEffect } from './stars';

const IMAGE_HEIGHT: Record<string, number> = {
    [PetSize.nano]: 192,
    [PetSize.small]: 256,
    [PetSize.medium]: 384,
    [PetSize.large]: 512,
};

/**
 * Twinkling stars for the Night Sky theme.
 *
 * The regular StarEffect draws on the background canvas, which sits behind the
 * (opaque) night sky image. This variant draws on the foreground canvas instead
 * and keeps the stars in the upper part of the sky so they never cover pets.
 */
export class NightSkyStarEffect extends StarEffect {
    name: string = 'Night sky stars';
    description: string = 'Twinkling stars over the night sky theme';

    init(
        foregroundCanvas: HTMLCanvasElement,
        backgroundCanvas: HTMLCanvasElement,
        scale: PetSize,
        floor: number,
        themeKind: ColorThemeKind,
    ): void {
        super.init(foregroundCanvas, foregroundCanvas, scale, floor, themeKind);
        if (!this.canvas) {
            return;
        }
        // The theme image is anchored to the bottom of the panel at its native
        // height; keep the stars above the mountains (top ~45% of the image).
        const imageHeight = IMAGE_HEIGHT[scale] ?? 192;
        const skyBottom = this.canvas.height - imageHeight * 0.55;
        this.stars = this.stars
            .filter((star) => star.y < skyBottom)
            .map((star) => {
                star.size = Math.max(1, Math.round(star.size));
                return star;
            });
    }
}
