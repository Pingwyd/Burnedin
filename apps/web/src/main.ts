import "./style.css";
import { startFrameLoop } from "./engine/frameLoop";
import { minFrameMs } from "./config/frameRate";
import { Game } from "./game";

/** A frame longer than this (s) is a stall (tab switch); it is shortened so nothing lurches. */
const MAX_FRAME_SECONDS = 0.1;

const game = new Game(document.getElementById("game")!, document.getElementById("ui")!);
startFrameLoop(
  (dt) => game.frame(Math.min(dt, MAX_FRAME_SECONDS)),
  () => minFrameMs(game.settings.frameRate),
);

if (import.meta.env.DEV) {
  // Dev hook: a hidden browser pane throttles requestAnimationFrame, so tests step frames by hand.
  (window as unknown as { burnedin: unknown }).burnedin = { game };
}
