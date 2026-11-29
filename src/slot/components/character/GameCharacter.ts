import { Assets, type Bounds, Container, Sprite } from "pixi.js";

import { GameSoundManager } from "@sound-manager";

import type { CharacterPlacement, CharacterTheme } from "../../../demoslot/config/ThemeConfig.js";
import type { AnimationName } from "../../../fanfarebaseslot/CharacterAnimation.js";
import { ViewStore } from "../../../fanfarebaseslot/ViewStore.js";
import { Resizable } from "../../renderer/Resizable.js";
import type { CharacterArea } from "../layout/CharacterArea.js";
import { GameInfoBar } from "../layout/GameInfoBar.js";
import { LogoArea } from "../layout/LogoArea.js";
import { SpineCharacter } from "../spine/SpineCharacter.js";
import { type SpriteClip, SpriteSheetPlayer } from "./SpriteSheetPlayer.js";

/**
 * GameCharacter — the CharacterArea overlay, driven by the theme config.
 *
 * Reads `THEME.character` and builds one of three display objects:
 *   - a still Sprite (kind: "sprite")
 *   - an animated SpineCharacter (kind: "spine")
 *   - a frame-by-frame SpriteSheetPlayer (kind: "spritesheet")
 *
 * Game code drives it through `play(event)` (usually via `characterEvent()`); the theme's
 * `animations` map decides which animation each event plays.
 *
 * By default it is fit into the CharacterArea box and anchored to the box's
 * bottom-right corner. A theme can instead set `placement` to stand the character fully
 * on screen against the left or right edge (see CharacterPlacement). Either way, swapping
 * art in ThemeConfig never touches command code. The character is a pure overlay — it
 * never sizes the reels.
 *
 * Construct AFTER the "default" bundle has loaded (i.e. inside createGameScene),
 * because a Spine skin resolves its textures from already-loaded atlas assets.
 */
export class GameCharacter extends Resizable {
	private readonly display: Container;
	/** The Spine instance when the theme is a spine, otherwise undefined. */
	private readonly spine?: SpineCharacter;
	/** The sprite-sheet player when the theme is a spritesheet, otherwise undefined. */
	private readonly sheet?: SpriteSheetPlayer;
	/** Extra uniform scale from the theme (spine only). */
	private readonly userScale: number;
	/** Theme override for where he stands; undefined = the default CharacterArea dock. */
	private readonly placement: CharacterPlacement | undefined;

	constructor(
		private readonly characterArea: CharacterArea,
		theme: CharacterTheme
	) {
		super();
		ViewStore.getInstance().set("GameCharacter", this);
		this.placement = theme.placement;

		if (theme.kind === "spine") {
			this.spine = SpineCharacter.create({
				skeleton: theme.skeleton,
				atlas: theme.atlas,
				...(theme.idle != null && { idle: theme.idle }),
				...(theme.skin != null && { skin: theme.skin }),
				...(theme.animations != null && { animations: theme.animations })
			});
			this.display = this.spine;
			this.userScale = theme.scale ?? 1;
		} else if (theme.kind === "spritesheet") {
			this.sheet = new SpriteSheetPlayer({
				clips: Assets.get<SpriteClip[]>(theme.clips),
				dir: theme.dir,
				animations: theme.animations
			});
			this.display = this.sheet;
			this.userScale = 1;
		} else {
			this.display = Sprite.from(theme.texture);
			this.userScale = 1;
		}

		this.addChild(this.display);

		// Make the character clickable — works for both the Sprite and the Spine,
		// since both hit-test against their rendered bounds.
		this.display.eventMode = "static";
		this.display.cursor = "pointer";
		this.display.on("pointertap", () => this.onClick());
	}

	/** True when the character is a Spine animation (not a still PNG). */
	public isSpine(): boolean {
		return this.spine !== undefined;
	}

	/**
	 * React to a game event (a CharacterAnimation key). One-shots return to idle on their own.
	 * Does nothing for a still PNG or an event the theme doesn't map.
	 */
	public play(event: AnimationName): void {
		if (this.sheet) {
			this.sheet.play(event);
		} else if (this.spine) {
			this.spine.play(event, false); // one-shot on track 0
			this.spine.queue("idle", true);
		}
	}

	/** Fires on click/tap of the character art. */
	private onClick(): void {
		GameSoundManager.getInstance().cue("characterQuip");
		this.play("interact");
	}

	protected override resizeLandscape(): void {
		this.layout();
	}
	protected override resizePortrait(): void {
		this.layout();
	}
	protected override resizeDesktop(): void {
		this.layout();
	}

	/**
	 * Stand against the chosen side edge, fully on screen. Height is capped between the logo
	 * badge (top-left on desktop/landscape) and `bottom`; width is capped so he stays beside
	 * the reels. Anchors on the frame, so the art's transparent padding is a natural margin.
	 */
	private layoutPlaced(p: CharacterPlacement, bounds: Bounds): void {
		const screen = this.lastScreen;
		const box = p[this.currentLayout];
		const top = this.currentLayout === "portrait" ? 0 : GameInfoBar.HEIGHT + LogoArea.getBadgeTopInset();
		const maxHeight = Math.min(screen.height * box.height, screen.height - top - box.bottom);
		const scale = Math.min(maxHeight / bounds.height, (screen.width * box.width) / bounds.width);
		this.display.scale.set(scale);

		const x = p.side === "left" ? screen.x - bounds.x * scale : screen.right - (bounds.x + bounds.width) * scale;
		this.display.position.set(x, screen.bottom - box.bottom - (bounds.y + bounds.height) * scale);
	}

	/** Fit the display into the CharacterArea box, anchored bottom-right (or `placement`, if the theme has one). */
	private layout(): void {
		const bounds = this.display.getLocalBounds();
		if (bounds.width <= 0 || bounds.height <= 0) return;
		if (this.placement) return this.layoutPlaced(this.placement, bounds);

		const box = this.characterArea.getSafeArea();

		const fit = box.height / bounds.height;
		const scale = fit * this.userScale;
		this.display.scale.set(scale);

		this.display.position.set(
			box.x + box.width - (bounds.x + bounds.width) * scale,
			box.y + box.height - (bounds.y + bounds.height) * scale
		);
	}

	public setGameCharacterVisible(visible: boolean): void {
		this.visible = visible;
	}
}
