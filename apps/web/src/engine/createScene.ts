import { Color, DirectionalLight, Fog, HemisphereLight, PerspectiveCamera, Scene } from "three";
import { SCENE_CONFIG } from "../config/scene";

/** Scene with sky colour, fog and two lights (no shadow maps). */
export function createScene(): Scene {
  const c = SCENE_CONFIG;
  const scene = new Scene();
  scene.background = new Color(c.skyColor);
  scene.fog = new Fog(c.skyColor, c.fogNear, c.fogFar);
  scene.add(new HemisphereLight(c.hemisphereSkyColor, c.hemisphereGroundColor, c.hemisphereIntensity));
  const sun = new DirectionalLight(c.sunColor, c.sunIntensity);
  sun.position.set(...c.sunDirection);
  scene.add(sun);
  return scene;
}

export function createCamera(fov: number): PerspectiveCamera {
  return new PerspectiveCamera(fov, 1, SCENE_CONFIG.cameraNear, SCENE_CONFIG.cameraFar);
}
