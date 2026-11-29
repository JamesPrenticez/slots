import { describe, expect, it, vi } from "vitest";

vi.mock("pixi.js", () => ({ Assets: {}, Rectangle: class {}, Sprite: class {}, Texture: class {}, Ticker: {} }));

import { cellAt } from "./SpriteSheetPlayer";

describe("cellAt", () => {
	const clip = { cells: [0, 0, 1, 2], fps: 10, loop: false };

	it("steps through the timeline at fps, holding repeated cells", () => {
		expect(cellAt(clip, 0)).toBe(0);
		expect(cellAt(clip, 0.05)).toBe(0);
		expect(cellAt(clip, 0.1)).toBe(0);
		expect(cellAt(clip, 0.2)).toBe(1);
		expect(cellAt(clip, 0.35)).toBe(2);
	});

	it("is undefined once a one-shot has finished", () => {
		expect(cellAt(clip, 0.4)).toBeUndefined();
	});

	it("wraps when looping", () => {
		expect(cellAt({ ...clip, loop: true }, 0.4)).toBe(0);
		expect(cellAt({ ...clip, loop: true }, 0.65)).toBe(1);
	});
});
