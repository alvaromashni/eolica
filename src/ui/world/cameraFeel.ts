import type { FpCameraPose } from '../../engine/firstPerson';
import { shortestAngleDiff } from '../../engine/townNpcs';
import type { ControlsConfig } from '../../engine/types';
import { prefersReducedMotion } from '../juice';

export interface CameraFeel {
  reset(pose: FpCameraPose): void;
  update(
    targetPose: FpCameraPose,
    velocity: { x: number; z: number },
    dt: number,
  ): FpCameraPose;
}

const DEFAULT_CAMERA_SMOOTHING = 22;
const DEFAULT_HEAD_BOB_AMPLITUDE = 0.032;
const DEFAULT_HEAD_BOB_FREQUENCY = 9.5;
const BOB_BLEND_SPEED = 12;
const LATERAL_BOB_RATIO = 0.45;
const MOVE_SPEED_THRESHOLD = 0.08;

export function createCameraFeel(controls: ControlsConfig): CameraFeel {
  const smoothing = controls.cameraSmoothing ?? DEFAULT_CAMERA_SMOOTHING;
  const bobAmplitude = controls.headBobAmplitude ?? DEFAULT_HEAD_BOB_AMPLITUDE;
  const bobFrequency = controls.headBobFrequency ?? DEFAULT_HEAD_BOB_FREQUENCY;
  const walkSpeed = controls.walkSpeed;
  const maxStepDt = controls.maxStepDt;

  let initialized = false;
  let x = 0;
  let y = 0;
  let z = 0;
  let yaw = 0;
  let pitch = 0;
  let bobPhase = 0;
  let bobBlend = 0;

  function reset(pose: FpCameraPose): void {
    x = pose.position.x;
    y = pose.position.y;
    z = pose.position.z;
    yaw = pose.yaw;
    pitch = pose.pitch;
    bobPhase = 0;
    bobBlend = 0;
    initialized = true;
  }

  function update(
    targetPose: FpCameraPose,
    velocity: { x: number; z: number },
    dt: number,
  ): FpCameraPose {
    if (!initialized || !Number.isFinite(dt) || dt <= 0) {
      reset(targetPose);
      return {
        position: { x, y, z },
        yaw,
        pitch,
      };
    }

    const safeDt = Math.min(dt, maxStepDt);
    const alpha = 1 - Math.exp(-smoothing * safeDt);
    x += (targetPose.position.x - x) * alpha;
    y += (targetPose.position.y - y) * alpha;
    z += (targetPose.position.z - z) * alpha;
    yaw += shortestAngleDiff(yaw, targetPose.yaw) * alpha;
    pitch += (targetPose.pitch - pitch) * alpha;

    const reduced = prefersReducedMotion();
    if (reduced || bobAmplitude <= 0) {
      bobBlend = 0;
      return {
        position: { x, y, z },
        yaw,
        pitch,
      };
    }

    const horizSpeed = Math.hypot(velocity.x, velocity.z);
    const speedRatio = walkSpeed > 0 ? Math.min(1.5, horizSpeed / walkSpeed) : 0;
    const targetBlend = horizSpeed > MOVE_SPEED_THRESHOLD ? Math.min(1, speedRatio) : 0;
    bobBlend += (targetBlend - bobBlend) * (1 - Math.exp(-BOB_BLEND_SPEED * safeDt));

    if (bobBlend <= 1e-4) {
      bobBlend = 0;
      return {
        position: { x, y, z },
        yaw,
        pitch,
      };
    }

    bobPhase += safeDt * bobFrequency * Math.max(0.75, speedRatio);
    const bobY = Math.sin(bobPhase) * bobAmplitude * bobBlend;
    const bobLat = Math.cos(bobPhase * 0.5) * bobAmplitude * LATERAL_BOB_RATIO * bobBlend;
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    return {
      position: {
        x: x + rightX * bobLat,
        y: y + bobY,
        z: z + rightZ * bobLat,
      },
      yaw,
      pitch,
    };
  }

  return { reset, update };
}
