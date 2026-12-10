import Phaser from "phaser";
import "./style.css";
import { Game } from "./game";

const uiRoot = document.getElementById("ui")!;
const game = new Game(uiRoot);

class GreyboxScene extends Phaser.Scene {
  private g!: Phaser.GameObjects.Graphics;

  constructor() {
    super("greybox");
  }

  create(): void {
    this.g = this.add.graphics();
    game.resize(this.scale.width, this.scale.height);
    this.scale.on("resize", (size: Phaser.Structs.Size) => game.resize(size.width, size.height));
  }

  override update(_time: number, delta: number): void {
    game.frame(delta / 1000, this.g);
  }
}

const phaser = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: "#2b5a35",
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  // All input is DOM-based (keyboard + touch pad), so Phaser's own input plugins stay off.
  input: { keyboard: false, mouse: false, touch: false, gamepad: false },
  disableContextMenu: true,
  banner: false,
  fps: { target: 60 },
  render: { antialias: true, powerPreference: "high-performance" },
  scene: GreyboxScene,
});

if (import.meta.env.DEV) {
  (window as unknown as { burnedin: unknown }).burnedin = { game, phaser };
}
