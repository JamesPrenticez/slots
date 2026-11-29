import { ViewStore } from "./ViewStore.js";

/**
 * CharacterAnimation — the framework's semantic animation vocabulary.
 *
 * These are stable, game-facing names that Commands use to drive a character
 * (`spine.play("max-win")`). Each game's ThemeConfig maps them to whatever its
 * own skeleton actually named them, so the same command code works for any
 * skeleton. Kept in the framework core (not a game folder) because every title
 * speaks this vocabulary.
 *
 * Add or rename keys freely — they are constants, not skeleton data.
 *
 * To react to a new game event: add its key here, call `characterEvent("<key>")` where it
 * happens, and map it in the pack's `character.animations` (ThemeConfig). Unmapped events
 * do nothing.
 */
export type CharacterAnimation = "idle" | "spin" | "win" | "big-win" | "max-win" | "lose" | "interact";
/** A semantic key from the theme, or any raw skeleton animation name. */
export type AnimationName = CharacterAnimation | (string & {});

/** Fire a game event on the character, if this title has one. The one call Commands should use. */
export function characterEvent(event: AnimationName): void {
	const views = ViewStore.getInstance();
	if (views.has("GameCharacter")) views.get("GameCharacter").play(event);
}
