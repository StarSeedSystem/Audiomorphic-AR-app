/**
 * Filtros espaciales de alta precisión para Gyro 3D y Visión 3D (inspirados en ojrgb/appletd):
 * 1. OneEuroFilter calibrado para unidades normalizadas/métricas (sin temblor en reposo y respuesta inmediata en gestos rápidos).
 * 2. SchmittGate (ventana de activación/desactivación con histéresis para evitar parpadeos al parpadear o perder un frame).
 * 3. OrganicSpring (resorte físico masa-amortiguador de 2º orden con sub-pasos estables a 60/120/144 Hz).
 * 4. softLimit (saturación orgánica tanh para movimientos exagerados estilo iOS manteniendo límites coherentes sin cortes bruscos).
 */

export const clamp = (v: number, min: number, max: number): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    return min <= 0 && max >= 0 ? 0 : min;
  }
  return v < min ? min : v > max ? max : v;
};

/**
 * Saturación suave hiperbólica: amplifica con naturalidad cerca del centro y converge
 * asintóticamente a `±limit` sin golpear una pared rígida ni invertir la rotación.
 */
export function softLimit(value: number, limit: number, drive = 1.0): number {
  if (!Number.isFinite(value) || !Number.isFinite(limit) || limit <= 0 || !Number.isFinite(drive)) return 0;
  return limit * Math.tanh((value * drive) / limit);
}

/**
 * Filtro One-Euro (Casiez et al. 2012) escalado para señales normalizadas y angulares,
 * siguiendo la calibración documentada en `ojrgb/appletd` (`docs/internals/filter-rationale.md`).
 */
export class OneEuroFilter {
  private minCutoff: number;
  private beta: number;
  private dCutoff: number;
  private xPrev: number | null = null;
  private dxPrev = 0;
  private tPrev: number | null = null;

  constructor(minCutoff = 1.35, beta = 2.4, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  private alpha(cutoff: number, dt: number): number {
    const tau = 1.0 / (2.0 * Math.PI * Math.max(0.001, cutoff));
    return 1.0 / (1.0 + tau / Math.max(1e-4, dt));
  }

  filter(value: number, timestampSec: number): number {
    if (!Number.isFinite(value)) {
      return this.xPrev ?? 0;
    }
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = value;
      this.dxPrev = 0;
      this.tPrev = timestampSec;
      return value;
    }

    const dt = clamp(timestampSec - this.tPrev, 1 / 240, 0.25);
    this.tPrev = timestampSec;

    const dx = (value - this.xPrev) / dt;
    const aD = this.alpha(this.dCutoff, dt);
    const dxHat = aD * dx + (1 - aD) * this.dxPrev;
    this.dxPrev = dxHat;

    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const aX = this.alpha(cutoff, dt);
    const xHat = aX * value + (1 - aX) * this.xPrev;
    this.xPrev = xHat;
    return xHat;
  }

  reset(initialValue: number | null = null): void {
    this.xPrev = initialValue;
    this.dxPrev = 0;
    this.tPrev = null;
  }
}

/**
 * Compuerta Schmitt de presencia (`ojrgb/appletd/temporal.py`):
 * exige `activateFrames` válidos seguidos para encender y `deactivateFrames` ausentes seguidos para apagar.
 */
export class SchmittGate {
  private activateFrames: number;
  private deactivateFrames: number;
  private history: boolean[] = [];
  private maxLen: number;
  private active = false;

  constructor(activateFrames = 2, deactivateFrames = 8) {
    this.activateFrames = Math.max(1, activateFrames);
    this.deactivateFrames = Math.max(1, deactivateFrames);
    this.maxLen = Math.max(this.activateFrames, this.deactivateFrames);
  }

  update(valid: boolean): boolean {
    this.history.push(valid);
    if (this.history.length > this.maxLen) {
      this.history.shift();
    }

    const recentActivate = this.history.slice(-this.activateFrames);
    const turnOn =
      recentActivate.length >= this.activateFrames && recentActivate.every(Boolean);

    const recentDeactivate = this.history.slice(-this.deactivateFrames);
    const stayOn = recentDeactivate.some(Boolean);

    this.active = turnOn || (this.active && stayOn);
    return this.active;
  }

  isActive(): boolean {
    return this.active;
  }

  reset(): void {
    this.history = [];
    this.active = false;
  }
}

/**
 * Resorte físico orgánico de 2º orden (masa-resorte-amortiguador) con integración semi-implícita
 * sub-muestreada para que la respuesta sea idéntica en pantallas de 60Hz, 90Hz y 120Hz ProMotion.
 */
export class OrganicSpring {
  value: number;
  velocity = 0;
  private stiffness: number;
  private damping: number;

  constructor(initial = 0, stiffness = 145, damping = 18.5) {
    this.value = initial;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  setTuning(stiffness: number, damping: number): void {
    this.stiffness = stiffness;
    this.damping = damping;
  }

  step(target: number, dtSec: number): number {
    if (!Number.isFinite(target)) return this.value;
    const clampedDt = clamp(dtSec, 1 / 240, 0.064);
    // Sub-step para estabilidad incondicional incluso con rigidez alta
    const steps = clampedDt > 0.018 ? 2 : 1;
    const h = clampedDt / steps;

    for (let i = 0; i < steps; i++) {
      const force = (target - this.value) * this.stiffness - this.velocity * this.damping;
      this.velocity += force * h;
      this.value += this.velocity * h;
    }

    if (Math.abs(target - this.value) < 1e-4 && Math.abs(this.velocity) < 1e-4) {
      this.value = target;
      this.velocity = 0;
    }
    return this.value;
  }

  snap(val: number): void {
    this.value = val;
    this.velocity = 0;
  }
}
