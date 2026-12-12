import type { RacerSim } from "@burnedin/sim";
import { Group, Vector3 } from "three";
import { SHADOW_LOOK, STICK_LOOK, TYRE_LOOK } from "../config/racer";
import { createBlobShadow, placeBlobShadow } from "./blobShadow";
import type { CharacterSprite, KidAnimation } from "./characterSprite";
import { KidView } from "./kidView";
import type { NameTag } from "./nameTag";
import type { Pose } from "./pose";
import { StickView } from "./stickView";
import { TyreView } from "./tyreView";

/** Below this speed (m/s) the kid is standing, not running. */
const IDLE_SPEED = 0.3;

/** One Racer on screen: kid sprite, Tyre, Stick and blob shadows. Reads the sim state; owns no rules. */
export class RacerView {
  readonly object = new Group();
  private readonly kid: KidView;
  private readonly tyre: TyreView;
  private readonly stick = new StickView();
  private readonly kidShadow = createBlobShadow();
  private readonly tyreShadow = createBlobShadow();
  private readonly hand = new Vector3();
  private readonly grip = new Vector3();

  private readonly tag: NameTag | null;

  /** `tyreColor` and `tag` are for AI Racers; the player has no tag. */
  constructor(sprite: CharacterSprite, tyreColor: number = TYRE_LOOK.color, tag: NameTag | null = null) {
    this.kid = new KidView(sprite);
    this.tyre = new TyreView(tyreColor);
    this.tag = tag;
    if (tag) this.object.add(tag.object);
    this.object.add(this.kid.object, this.tyre.object, this.stick.object, this.kidShadow, this.tyreShadow);
  }

  update(pose: Pose, state: RacerSim, time: number, frameSeconds: number, cameraX: number, cameraZ: number): void {
    const { kid, tyre } = state;
    const animation: KidAnimation = kid.speed > IDLE_SPEED ? "run" : "idle";
    this.kid.update(pose.kidX, pose.kidZ, pose.kidHeading, kid.speed, animation, time, frameSeconds, cameraX, cameraZ);
    this.tyre.update(pose.tyreX, pose.tyreZ, pose.tyreHeading, pose.tilt, tyre, frameSeconds);

    placeBlobShadow(this.kidShadow, pose.kidX, pose.kidZ, SHADOW_LOOK.kidRadius);
    placeBlobShadow(this.tyreShadow, pose.tyreX, pose.tyreZ, SHADOW_LOOK.tyreRadius * (1 + (SHADOW_LOOK.tyreFallGrow - 1) * tyre.fall));

    this.tag?.update(pose.kidX, pose.kidZ, cameraX, cameraZ);

    // The kid holds the Stick except while the Tyre is away or being fetched.
    const holding = state.racer !== "LostTyre" && !(state.racer === "Recovering" && !state.grabbed);
    this.stick.object.visible = holding;
    if (holding) {
      const dx = pose.tyreX - pose.kidX;
      const dz = pose.tyreZ - pose.kidZ;
      const d = Math.hypot(dx, dz) || 1;
      this.hand.set(pose.kidX + (dx / d) * STICK_LOOK.handReach, STICK_LOOK.handHeight, pose.kidZ + (dz / d) * STICK_LOOK.handReach);
      this.stick.setEnds(this.hand, this.tyre.gripPoint(this.grip));
    }
  }
}

