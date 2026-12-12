import "./style.css";
import { installAudio } from "./audio/audioSetup";
import { Game } from "./game";

const game = new Game(document.getElementById("game")!, document.getElementById("ui")!);
const audio = installAudio(game.settings, window, () => game.refreshSettingsScreen());
game.sound = audio.cues;
game.audio = { suspend: () => audio.engine.suspend(), resume: () => audio.engine.resume(), applySettings: audio.applySettings };
game.start();

if (import.meta.env.DEV) {
  // Dev hook: a hidden browser pane throttles requestAnimationFrame, so tests step frames by hand.
  const devContact = {
    /** Fake a bump between Racers `a` and `b` (as the sim would send it to both). */
    bump: (a: number, b: number, impact: number) =>
      game.routeFeedback(
        [
          { type: "racerBump", racer: a, other: b, kind: "rear", impact },
          { type: "racerBump", racer: b, other: a, kind: "rear", impact },
        ],
        2,
      ),
    /** Fake a scrape for Racer `a`. */
    scrape: (a: number) => game.routeFeedback([{ type: "racerScrape", racer: a, other: -1 }], 1),
  };
  (window as unknown as { burnedin: unknown }).burnedin = { game, devContact, audio };
}
