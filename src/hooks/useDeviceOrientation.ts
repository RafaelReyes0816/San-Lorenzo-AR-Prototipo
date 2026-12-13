import { useCallback, useEffect, useRef, useState } from 'react';

export type DeviceOrientationStatus =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'denied'
  | 'unavailable'
  | 'insecure';

export interface DeviceOrientationDelta {
  /** Signed horizontal look change in degrees (+right, -left). */
  deltaYaw: number;
  /** Signed vertical look change in degrees (+up, -down). */
  deltaPitch: number;
}

interface UseDeviceOrientationOptions {
  onDelta: (delta: DeviceOrientationDelta) => void;
}

interface UseDeviceOrientationResult {
  supported: boolean;
  status: DeviceOrientationStatus;
  enabled: boolean;
  enable: () => Promise<void>;
  disable: () => void;
}

const NO_EVENT_TIMEOUT_MS = 2400;
const DEAD_ZONE_DEG = 0.08;

type DeviceOrientationEventWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<'granted' | 'denied' | 'default'>;
};

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const SQRT1_2 = Math.SQRT1_2;

type Quat = [number, number, number, number]; // [x, y, z, w]

function quatMul(a: Quat, b: Quat): Quat {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}

/** Returns the shortest signed rotation between two angles in degrees. */
function shortestAngleDelta(from: number, to: number): number {
  let delta = to - from;
  while (delta > 180) delta -= 360;
  while (delta < -180) delta += 360;
  return delta;
}

function getScreenOrientationDeg(): number {
  if (typeof window === 'undefined') return 0;
  if (typeof window.screen?.orientation?.angle === 'number') {
    return window.screen.orientation.angle;
  }
  const legacy = (window as unknown as { orientation?: number }).orientation;
  return typeof legacy === 'number' ? legacy : 0;
}

/**
 * Converts W3C DeviceOrientation Euler angles (alpha, beta, gamma) plus screen
 * orientation into gimbal-lock-free world camera yaw & pitch in degrees
 * (pure quaternion math, zero runtime Three.js dependency).
 */
function deviceAnglesToYawPitch(
  alphaDeg: number,
  betaDeg: number,
  gammaDeg: number
): { yaw: number; pitch: number } {
  const x = betaDeg * DEG2RAD;
  const y = alphaDeg * DEG2RAD;
  const z = -gammaDeg * DEG2RAD;
  const orient = getScreenOrientationDeg() * DEG2RAD;

  // Euler YXZ -> Quaternion
  const c1 = Math.cos(x * 0.5);
  const s1 = Math.sin(x * 0.5);
  const c2 = Math.cos(y * 0.5);
  const s2 = Math.sin(y * 0.5);
  const c3 = Math.cos(z * 0.5);
  const s3 = Math.sin(z * 0.5);

  const qEuler: Quat = [
    s1 * c2 * c3 + c1 * s2 * s3,
    c1 * s2 * c3 - s1 * c2 * s3,
    c1 * c2 * s3 - s1 * s2 * c3,
    c1 * c2 * c3 + s1 * s2 * s3,
  ];
  const q1: Quat = [-SQRT1_2, 0, 0, SQRT1_2]; // -PI/2 around X
  const q0: Quat = [0, 0, Math.sin(-orient * 0.5), Math.cos(-orient * 0.5)];
  const [qx, qy, qz, qw] = quatMul(quatMul(qEuler, q1), q0);

  // Rotate rear-camera forward vector (0, 0, -1) by q
  const dirX = -2 * (qx * qz + qw * qy);
  const dirY = -2 * (qy * qz - qw * qx);
  const dirZ = -(1 - 2 * (qx * qx + qy * qy));

  const yaw = Math.atan2(dirX, -dirZ) * RAD2DEG;
  const pitch = Math.asin(Math.max(-0.99, Math.min(0.99, dirY))) * RAD2DEG;
  return { yaw, pitch };
}

function isSecureContext(): boolean {
  if (typeof window === 'undefined') return false;
  return window.isSecureContext !== false;
}

/**
 * Subscribes to device orientation (preferring `deviceorientationabsolute` on
 * Android when available, falling back to `deviceorientation` on iOS/others).
 * Computes quaternion-based yaw/pitch deltas so holding the phone upright or
 * rotating to landscape never suffers from gimbal lock.
 */
export function useDeviceOrientation({
  onDelta,
}: UseDeviceOrientationOptions): UseDeviceOrientationResult {
  const supported =
    typeof window !== 'undefined' && typeof DeviceOrientationEvent !== 'undefined';

  const [status, setStatus] = useState<DeviceOrientationStatus>(() => {
    if (!supported) return 'unavailable';
    if (!isSecureContext()) return 'insecure';
    return 'idle';
  });
  const [enabled, setEnabled] = useState(false);

  const onDeltaRef = useRef(onDelta);
  useEffect(() => {
    onDeltaRef.current = onDelta;
  }, [onDelta]);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const requestIdRef = useRef(0);
  const listeningRef = useRef(false);
  const usingAbsoluteRef = useRef(false);
  const lastLookRef = useRef<{ yaw: number; pitch: number } | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const clearNoEventTimeout = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const processEvent = useCallback(
    (event: DeviceOrientationEvent, isAbsoluteSource: boolean) => {
      if (event.alpha === null || event.beta === null || event.gamma === null) return;

      // Once absolute compass events arrive on Android, ignore relative duplicates
      if (isAbsoluteSource) {
        usingAbsoluteRef.current = true;
      } else if (usingAbsoluteRef.current) {
        return;
      }

      const current = deviceAnglesToYawPitch(event.alpha, event.beta, event.gamma);

      if (!lastLookRef.current) {
        lastLookRef.current = current;
        clearNoEventTimeout();
        if (mountedRef.current) setStatus('active');
        return;
      }

      const previous = lastLookRef.current;
      const deltaYaw = shortestAngleDelta(previous.yaw, current.yaw);
      const deltaPitch = current.pitch - previous.pitch;
      lastLookRef.current = current;

      // Ignore sudden spikes (e.g. magnetic re-calibration jump > 45 deg in 1 frame)
      if (Math.abs(deltaYaw) > 45 || Math.abs(deltaPitch) > 45) {
        return;
      }

      if (Math.abs(deltaYaw) < DEAD_ZONE_DEG && Math.abs(deltaPitch) < DEAD_ZONE_DEG) {
        return;
      }

      onDeltaRef.current({ deltaYaw, deltaPitch });
    },
    [clearNoEventTimeout]
  );

  const handleRelative = useCallback(
    (e: DeviceOrientationEvent) => processEvent(e, false),
    [processEvent]
  );

  const handleAbsolute = useCallback(
    (e: Event) => processEvent(e as DeviceOrientationEvent, true),
    [processEvent]
  );

  const stopListening = useCallback(() => {
    if (listeningRef.current) {
      window.removeEventListener('deviceorientation', handleRelative);
      window.removeEventListener('deviceorientationabsolute', handleAbsolute);
      listeningRef.current = false;
    }
    usingAbsoluteRef.current = false;
    lastLookRef.current = null;
    clearNoEventTimeout();
  }, [clearNoEventTimeout, handleRelative, handleAbsolute]);

  const disable = useCallback(() => {
    requestIdRef.current += 1;
    stopListening();
    if (mountedRef.current) {
      setEnabled(false);
      if (!supported) setStatus('unavailable');
      else if (!isSecureContext()) setStatus('insecure');
      else setStatus('idle');
    }
  }, [stopListening, supported]);

  const enable = useCallback(async () => {
    if (!supported) {
      setStatus('unavailable');
      return;
    }
    if (!isSecureContext()) {
      setStatus('insecure');
      return;
    }

    const requestId = ++requestIdRef.current;
    stopListening();
    lastLookRef.current = null;
    usingAbsoluteRef.current = false;
    setStatus('requesting');

    window.addEventListener('deviceorientation', handleRelative);
    window.addEventListener('deviceorientationabsolute', handleAbsolute);
    listeningRef.current = true;
    setEnabled(true);

    let permissionDenied = false;
    const orientationEvent = DeviceOrientationEvent as DeviceOrientationEventWithPermission;
    if (typeof orientationEvent.requestPermission === 'function') {
      try {
        const permission = await orientationEvent.requestPermission();
        if (requestId !== requestIdRef.current || !mountedRef.current) return;
        if (permission !== 'granted') permissionDenied = true;
      } catch {
        if (requestId !== requestIdRef.current || !mountedRef.current) return;
        permissionDenied = true;
      }
    }

    if (requestId !== requestIdRef.current || !mountedRef.current) return;

    timeoutRef.current = window.setTimeout(() => {
      timeoutRef.current = null;
      if (requestId !== requestIdRef.current || lastLookRef.current) return;
      stopListening();
      if (!mountedRef.current) return;
      setEnabled(false);
      if (!isSecureContext()) setStatus('insecure');
      else if (permissionDenied) setStatus('denied');
      else setStatus('unavailable');
    }, NO_EVENT_TIMEOUT_MS);
  }, [supported, stopListening, handleRelative, handleAbsolute]);

  useEffect(() => {
    return () => {
      listeningRef.current = false;
      usingAbsoluteRef.current = false;
      lastLookRef.current = null;
      clearNoEventTimeout();
      window.removeEventListener('deviceorientation', handleRelative);
      window.removeEventListener('deviceorientationabsolute', handleAbsolute);
    };
  }, [clearNoEventTimeout, handleRelative, handleAbsolute]);

  return { supported, status, enabled, enable, disable };
}
