import { Assets, type DestroyOptions, Rectangle, Sprite, Texture, Ticker } from "pixi.js";

/**
 * One grid-sheet clip. This is the shape of an entry in the exported clip manifest
 * (e.g. raw-assets/packs/blink/sprites/manifest.json) — extra fields are ignored.
 */
export type SpriteClip = {
	id: string;
	/** Sheet image, relative to the player's `dir`. */
	file: string;
	columns: number;
	frameWidth: number;
	frameHeight: number;
	/** Timeline: the grid cell to show on each tick of `fps`. Repeated cells are holds. */
	cells: number[];
	fps: number;
	loop: boolean;
};

export type SpriteSheetPlayerOptions = {
	clips: SpriteClip[];
	/** Prefix for sheet texture aliases: the sheet is `Assets.get(dir + clip.file)`. */
	dir?: string;
	/**
	 * Name → clip id, or several ids (one picked at random each time). Names not listed are
	 * treated as clip ids. The "idle" name is what plays at start and after every one-shot.
	 */
	animations?: Partial<Record<string, string | string[]>>;
};

/** Grid cell shown `t` seconds into a clip; undefined once a non-looping clip has finished. */
export function cellAt(clip: Pick<SpriteClip, "cells" | "fps" | "loop">, t: number): number | undefined {
	const i = Math.floor(t * clip.fps);
	return clip.cells[clip.loop ? i % clip.cells.length : i];
}

/**
 * SpriteSheetPlayer — plays grid-sheet clips on a single Sprite.
 *
 * Reusable for any character/prop: hand it a clip list + a texture prefix, call `play(name)`.
 * One-shot clips fall back to "idle" when they finish; looping clips run until replaced.
 * Every frame is the same size per clip, so the Sprite's local bounds stay stable for layout.
 *
 * Sheets must already be loaded via Assets (construct after the default bundle loads).
 */
export class SpriteSheetPlayer extends Sprite {
	private readonly clips: Map<string, SpriteClip>;
	/** Per-clip cell textures, sliced from the sheet on first use. */
	private readonly frames = new Map<string, Texture[]>();
	private clip: SpriteClip;
	private t = 0;

	constructor(private readonly opts: SpriteSheetPlayerOptions) {
		super();
		this.clips = new Map(opts.clips.map(c => [c.id, c]));
		const idle = this.pick("idle");
		if (!idle) throw new Error('SpriteSheetPlayer: no "idle" clip');
		this.clip = idle;
		this.show(idle.cells[0]);
		Ticker.shared.add(this.tick, this);
	}

	/** Play a mapped name or a raw clip id. Unknown names are ignored; re-requesting the playing clip is a no-op. */
	public play(name: string): void {
		const clip = this.pick(name);
		if (clip && clip !== this.clip) this.start(clip);
	}

	public override destroy(options?: DestroyOptions): void {
		Ticker.shared.remove(this.tick, this);
		super.destroy(options);
	}

	private pick(name: string): SpriteClip | undefined {
		const m = this.opts.animations?.[name] ?? name;
		return this.clips.get(Array.isArray(m) ? m[Math.floor(Math.random() * m.length)] : m);
	}

	private start(clip: SpriteClip): void {
		this.clip = clip;
		this.t = 0;
		this.show(clip.cells[0]);
	}

	private tick(ticker: Ticker): void {
		this.t += ticker.deltaMS / 1000;
		const cell = cellAt(this.clip, this.t);
		if (cell === undefined) this.start(this.pick("idle") ?? this.clip);
		else this.show(cell);
	}

	private show(cell: number): void {
		let tex = this.frames.get(this.clip.id);
		if (!tex) {
			const c = this.clip;
			const { source } = Assets.get<Texture>((this.opts.dir ?? "") + c.file);
			tex = Array.from(
				{ length: Math.max(...c.cells) + 1 },
				(_, i) =>
					new Texture({
						source,
						frame: new Rectangle(
							(i % c.columns) * c.frameWidth,
							Math.floor(i / c.columns) * c.frameHeight,
							c.frameWidth,
							c.frameHeight
						)
					})
			);
			this.frames.set(c.id, tex);
		}
		this.texture = tex[cell];
	}
}
