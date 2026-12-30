import * as THREE from 'three';

export interface DayNightSnapshot {
  hourFloat: number; // 0..24
  timeLabel: string; // e.g. "09:30"
  phaseIcon: string; // 🌅 | ☀️ | 🌇 | 🌙
  phaseName: string;
}

interface SkyPalette {
  hour: number;
  zenith: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  starsOpacity: number;
}

const KEYFRAMES: SkyPalette[] = [
  {
    hour: 0,
    zenith: new THREE.Color(0x060b1a),
    horizon: new THREE.Color(0x13203d),
    fog: new THREE.Color(0x111c36),
    sunColor: new THREE.Color(0x9ec5ff),
    sunIntensity: 0.34,
    hemiSky: new THREE.Color(0x3a5285),
    hemiGround: new THREE.Color(0x1b2233),
    hemiIntensity: 0.56,
    starsOpacity: 0.95,
  },
  {
    hour: 5.0,
    zenith: new THREE.Color(0x0d1630),
    horizon: new THREE.Color(0x28365c),
    fog: new THREE.Color(0x253254),
    sunColor: new THREE.Color(0xb8cfff),
    sunIntensity: 0.36,
    hemiSky: new THREE.Color(0x4b6196),
    hemiGround: new THREE.Color(0x242a3b),
    hemiIntensity: 0.58,
    starsOpacity: 0.72,
  },
  {
    hour: 6.5, // Amanhecer (Sunrise)
    zenith: new THREE.Color(0x4a6fa5),
    horizon: new THREE.Color(0xf6a972),
    fog: new THREE.Color(0xe6b58f),
    sunColor: new THREE.Color(0xffb474),
    sunIntensity: 0.72,
    hemiSky: new THREE.Color(0xffd7b0),
    hemiGround: new THREE.Color(0x8e7c6c),
    hemiIntensity: 0.85,
    starsOpacity: 0.08,
  },
  {
    hour: 8.5, // Manhã
    zenith: new THREE.Color(0x4389d6),
    horizon: new THREE.Color(0xcce2f2),
    fog: new THREE.Color(0xcfe0ec),
    sunColor: new THREE.Color(0xfff5e0),
    sunIntensity: 0.84,
    hemiSky: new THREE.Color(0xffffff),
    hemiGround: new THREE.Color(0xc7c2ae),
    hemiIntensity: 1.06,
    starsOpacity: 0,
  },
  {
    hour: 13.0, // Meio-dia
    zenith: new THREE.Color(0x2e7bd1),
    horizon: new THREE.Color(0xc9e3f5),
    fog: new THREE.Color(0xd2e4f0),
    sunColor: new THREE.Color(0xfffaf0),
    sunIntensity: 0.9,
    hemiSky: new THREE.Color(0xffffff),
    hemiGround: new THREE.Color(0xc9c3ae),
    hemiIntensity: 1.12,
    starsOpacity: 0,
  },
  {
    hour: 17.5, // Fim de tarde
    zenith: new THREE.Color(0x4a7cc2),
    horizon: new THREE.Color(0xf2c58a),
    fog: new THREE.Color(0xe5c89e),
    sunColor: new THREE.Color(0xffc985),
    sunIntensity: 0.78,
    hemiSky: new THREE.Color(0xffe6c4),
    hemiGround: new THREE.Color(0xa6947c),
    hemiIntensity: 0.95,
    starsOpacity: 0,
  },
  {
    hour: 19.2, // Pôr do sol (Sunset)
    zenith: new THREE.Color(0x2b3b75),
    horizon: new THREE.Color(0xf27d52),
    fog: new THREE.Color(0xd47d62),
    sunColor: new THREE.Color(0xff8954),
    sunIntensity: 0.62,
    hemiSky: new THREE.Color(0xf5a987),
    hemiGround: new THREE.Color(0x634d4d),
    hemiIntensity: 0.76,
    starsOpacity: 0.25,
  },
  {
    hour: 21.0, // Noite
    zenith: new THREE.Color(0x070d20),
    horizon: new THREE.Color(0x162445),
    fog: new THREE.Color(0x14203b),
    sunColor: new THREE.Color(0x9ec5ff),
    sunIntensity: 0.35,
    hemiSky: new THREE.Color(0x3a5285),
    hemiGround: new THREE.Color(0x1c2336),
    hemiIntensity: 0.56,
    starsOpacity: 0.92,
  },
  {
    hour: 24.0,
    zenith: new THREE.Color(0x060b1a),
    horizon: new THREE.Color(0x13203d),
    fog: new THREE.Color(0x111c36),
    sunColor: new THREE.Color(0x9ec5ff),
    sunIntensity: 0.34,
    hemiSky: new THREE.Color(0x3a5285),
    hemiGround: new THREE.Color(0x1b2233),
    hemiIntensity: 0.56,
    starsOpacity: 0.95,
  },
];

/**
 * Ultra-lightweight procedural Skybox + Day/Night cycle (1 sky dome + 1 starfield + sun/moon discs).
 * Smoothly transitions Sunrise -> Day -> Sunset -> Starry Night while updating lights and fog.
 */
export class SkyDayNightSystem {
  public readonly group = new THREE.Group();

  private readonly skyUniforms: {
    uZenithColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunGlowColor: { value: THREE.Color };
    uSunGlowStrength: { value: number };
    uTime: { value: number };
    uCloudColor: { value: THREE.Color };
    uCloudOpacity: { value: number };
  };

  private readonly starMat: THREE.PointsMaterial;
  private readonly sunMesh: THREE.Mesh;
  private readonly moonMesh: THREE.Mesh;

  private readonly scene: THREE.Scene;
  private readonly dirLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;

  // Starts at a bright pleasant morning (09:30). 1 full 24h cycle = 8 real minutes at 1x speed.
  private timeHours = 9.5;
  private readonly hoursPerRealSecond = 24 / 480;

  private readonly tmpSunDir = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    dirLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
  ) {
    this.scene = scene;
    this.dirLight = dirLight;
    this.hemiLight = hemiLight;
    this.group.name = 'SkyDayNightSystem';

    // 1. Procedural atmospheric sky dome with drifting daytime clouds (still only 1 draw call!)
    this.skyUniforms = {
      uZenithColor: { value: new THREE.Color(0x3581d6) },
      uHorizonColor: { value: new THREE.Color(0xcce2f2) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
      uSunGlowColor: { value: new THREE.Color(0xffe5b8) },
      uSunGlowStrength: { value: 0.35 },
      uTime: { value: 0 },
      uCloudColor: { value: new THREE.Color(0xffffff) },
      uCloudOpacity: { value: 0.72 },
    };

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunGlowColor;
        uniform float uSunGlowStrength;
        uniform float uTime;
        uniform vec3 uCloudColor;
        uniform float uCloudOpacity;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          for (int i = 0; i < 4; i++) {
            v += amp * noise2(p);
            p = p * 2.04 + vec2(17.3, 9.2);
            amp *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          float grad = pow(h, 0.55);
          vec3 col = mix(uHorizonColor, uZenithColor, grad);

          // Soft solar halo near sun direction
          float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunGlowColor * pow(sunAmt, 12.0) * uSunGlowStrength;
          col += uSunGlowColor * pow(sunAmt, 140.0) * (uSunGlowStrength * 1.4);

          // Fluffy drifting procedural clouds visible mainly during daytime & sunset/sunrise
          if (dir.y > 0.03 && uCloudOpacity > 0.01) {
            vec2 cloudUv = dir.xz / (dir.y + 0.22) * 1.55 + vec2(uTime * 0.014, uTime * 0.006);
            float n = fbm(cloudUv);
            float cloudMask = smoothstep(0.49, 0.75, n);
            float horizonFade = smoothstep(0.03, 0.22, dir.y);
            float alpha = cloudMask * horizonFade * uCloudOpacity;
            vec3 shadedCloud = mix(uCloudColor * 0.86, uCloudColor, smoothstep(0.50, 0.78, n));
            col = mix(col, shadedCloud, alpha);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(9200, 24, 16), skyMat);
    skyDome.frustumCulled = false;
    this.group.add(skyDome);

    // 2. Lightweight starry night sky (1 draw call)
    const starCount = 420;
    const starPositions = new Float32Array(starCount * 3);
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(0.12 + rand() * 0.88); // Upper hemisphere only
      const r = 8600;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeom = new THREE.BufferGeometry();
    starGeom.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xeaf2ff,
      size: 28,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeom, this.starMat);
    stars.frustumCulled = false;
    this.group.add(stars);

    // 3. Sun & Moon discs
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(260, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false }),
    );
    this.sunMesh.frustumCulled = false;
    this.group.add(this.sunMesh);

    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(185, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xdbeafe, fog: false }),
    );
    this.moonMesh.frustumCulled = false;
    this.group.add(this.moonMesh);

    this.applyHour(this.timeHours);
  }

  public setTimeHours(hour: number): void {
    this.timeHours = ((hour % 24) + 24) % 24;
    this.applyHour(this.timeHours);
  }

  /**
   * Cycles quickly between Amanhecer (06:30), Dia (12:00), Entardecer (19:00), and Noite (23:00).
   */
  public cyclePresetPhase(): void {
    const h = this.timeHours;
    if (h >= 5.5 && h < 10.0) this.setTimeHours(12.5);
    else if (h >= 10.0 && h < 17.5) this.setTimeHours(19.0);
    else if (h >= 17.5 && h < 21.0) this.setTimeHours(23.0);
    else this.setTimeHours(6.5);
  }

  public update(simDt: number, cameraPos: THREE.Vector3): void {
    // Keep sky dome centered on camera so horizon never clips
    this.group.position.set(cameraPos.x, 0, cameraPos.z);

    // Advance time smoothly (capped gently so 50x DEV speed doesn't strobe the sky uncomfortably)
    const skyDt = Math.min(simDt, 0.45);
    this.skyUniforms.uTime.value += Math.min(simDt, 0.12);
    this.timeHours = (this.timeHours + skyDt * this.hoursPerRealSecond) % 24;
    this.applyHour(this.timeHours);
  }

  public getNightFactor(): number {
    // 0 during bright day, smoothly ramps to 1 during dusk/night (18:00..06:30)
    const h = this.timeHours;
    if (h >= 7.5 && h <= 17.8) return 0;
    if (h >= 20.0 || h <= 5.5) return 1;
    if (h > 17.8 && h < 20.0) return THREE.MathUtils.smoothstep((h - 17.8) / 2.2, 0, 1);
    return 1 - THREE.MathUtils.smoothstep((h - 5.5) / 2.0, 0, 1);
  }

  public getSnapshot(): DayNightSnapshot {
    const h = Math.floor(this.timeHours) % 24;
    const m = Math.floor((this.timeHours - Math.floor(this.timeHours)) * 60);
    const timeLabel = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

    if (this.timeHours >= 5.5 && this.timeHours < 8.0) {
      return { hourFloat: this.timeHours, timeLabel, phaseIcon: '🌅', phaseName: 'Amanhecer' };
    }
    if (this.timeHours >= 8.0 && this.timeHours < 17.5) {
      return { hourFloat: this.timeHours, timeLabel, phaseIcon: '☀️', phaseName: 'Dia' };
    }
    if (this.timeHours >= 17.5 && this.timeHours < 20.2) {
      return { hourFloat: this.timeHours, timeLabel, phaseIcon: '🌇', phaseName: 'Entardecer' };
    }
    return { hourFloat: this.timeHours, timeLabel, phaseIcon: '🌙', phaseName: 'Noite' };
  }

  private applyHour(hour: number): void {
    // Find surrounding palette keyframes
    let prev = KEYFRAMES[0];
    let next = KEYFRAMES[KEYFRAMES.length - 1];
    for (let i = 0; i < KEYFRAMES.length - 1; i++) {
      if (hour >= KEYFRAMES[i].hour && hour <= KEYFRAMES[i + 1].hour) {
        prev = KEYFRAMES[i];
        next = KEYFRAMES[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, next.hour - prev.hour);
    const t = THREE.MathUtils.smoothstep((hour - prev.hour) / span, 0, 1);

    this.skyUniforms.uZenithColor.value.lerpColors(prev.zenith, next.zenith, t);
    this.skyUniforms.uHorizonColor.value.lerpColors(prev.horizon, next.horizon, t);
    this.skyUniforms.uSunGlowColor.value.lerpColors(prev.sunColor, next.sunColor, t);

    // Sun angle: rises at 06:00 (0 rad), peaks at 12:00 (PI/2), sets at 18:00 (PI)
    const sunAngle = ((hour - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle) * 0.88;
    const sunZ = 0.42;

    this.tmpSunDir.set(sunX, sunY, sunZ).normalize();
    this.skyUniforms.uSunDir.value.copy(this.tmpSunDir);

    // Position sun & opposite moon on sky dome
    const orbitR = 7800;
    this.sunMesh.position.set(this.tmpSunDir.x * orbitR, this.tmpSunDir.y * orbitR, this.tmpSunDir.z * orbitR);
    this.sunMesh.visible = sunY > -0.1;

    this.moonMesh.position.set(
      -this.tmpSunDir.x * orbitR,
      -this.tmpSunDir.y * orbitR,
      -this.tmpSunDir.z * orbitR,
    );
    this.moonMesh.visible = sunY < 0.05;

    // Glow is strongest during sunrise & sunset, mild during day, subtle at night
    const isDay = sunY > 0;
    const horizonProximity = 1 - Math.min(1, Math.abs(sunY) * 2.5);
    this.skyUniforms.uSunGlowStrength.value = isDay
      ? 0.28 + horizonProximity * 0.55
      : 0.05;

    // Update stars opacity & daytime cloud visibility/tint
    this.starMat.opacity = THREE.MathUtils.lerp(prev.starsOpacity, next.starsOpacity, t);
    const dayFactor = 1 - this.getNightFactor();
    this.skyUniforms.uCloudOpacity.value = 0.05 + dayFactor * 0.68;
    this.skyUniforms.uCloudColor.value
      .setHex(0xffffff)
      .lerp(this.skyUniforms.uSunGlowColor.value, horizonProximity * 0.55);

    // Update directional light (tracks sun by day, moon by night)
    if (sunY >= -0.05) {
      this.dirLight.position.set(
        this.tmpSunDir.x * 1200,
        Math.max(180, this.tmpSunDir.y * 1200),
        this.tmpSunDir.z * 1200,
      );
    } else {
      this.dirLight.position.set(
        -this.tmpSunDir.x * 1000,
        Math.max(260, -this.tmpSunDir.y * 1000),
        -this.tmpSunDir.z * 1000,
      );
    }
    this.dirLight.color.lerpColors(prev.sunColor, next.sunColor, t);
    this.dirLight.intensity = THREE.MathUtils.lerp(prev.sunIntensity, next.sunIntensity, t);

    // Update hemisphere light & atmospheric fog
    this.hemiLight.color.lerpColors(prev.hemiSky, next.hemiSky, t);
    this.hemiLight.groundColor.lerpColors(prev.hemiGround, next.hemiGround, t);
    this.hemiLight.intensity = THREE.MathUtils.lerp(prev.hemiIntensity, next.hemiIntensity, t);

    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.lerpColors(prev.fog, next.fog, t);
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerpColors(prev.fog, next.fog, t);
    }
  }
}
