import * as THREE from 'three';

export interface DayNightColors {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  sunColor: THREE.Color;
  ambientColor: THREE.Color;
  fogColor: THREE.Color;
  sunIntensity: number;
  moonIntensity: number;
}

interface DayNightKeyframe {
  time: number; // 0 to 24
  skyTop: number; // Hex color
  skyHorizon: number; // Hex color
  sunColor: number; // Hex color
  ambientColor: number; // Hex color
  fogColor: number; // Hex color
  sunIntensity: number;
  moonIntensity: number;
}

const DAY_NIGHT_KEYFRAMES: DayNightKeyframe[] = [
  {
    time: 0, // Midnight
    skyTop: 0x050711,
    skyHorizon: 0x0a0f24,
    sunColor: 0x223355,
    ambientColor: 0x111628,
    fogColor: 0x0a0f24,
    sunIntensity: 0.0,
    moonIntensity: 0.45,
  },
  {
    time: 5.0, // Pre-dawn
    skyTop: 0x0f1228,
    skyHorizon: 0x2d1a38,
    sunColor: 0x663344,
    ambientColor: 0x1c1a30,
    fogColor: 0x2d1a38,
    sunIntensity: 0.05,
    moonIntensity: 0.3,
  },
  {
    time: 6.5, // Golden Dawn
    skyTop: 0x2c3e6b,
    skyHorizon: 0xe67e22,
    sunColor: 0xf39c12,
    ambientColor: 0x5a4d41,
    fogColor: 0xd35400,
    sunIntensity: 0.75,
    moonIntensity: 0.05,
  },
  {
    time: 9.0, // Morning
    skyTop: 0x2980b9,
    skyHorizon: 0x85c1e9,
    sunColor: 0xfff3d1,
    ambientColor: 0x7f8c8d,
    fogColor: 0x85c1e9,
    sunIntensity: 1.1,
    moonIntensity: 0.0,
  },
  {
    time: 12.0, // Noon
    skyTop: 0x1b4f72,
    skyHorizon: 0xa9cce3,
    sunColor: 0xfffde7,
    ambientColor: 0x95a5a6,
    fogColor: 0xa9cce3,
    sunIntensity: 1.3,
    moonIntensity: 0.0,
  },
  {
    time: 16.5, // Late Afternoon
    skyTop: 0x2874a6,
    skyHorizon: 0xf5b041,
    sunColor: 0xfebc58,
    ambientColor: 0x837363,
    fogColor: 0xeb984e,
    sunIntensity: 1.0,
    moonIntensity: 0.0,
  },
  {
    time: 18.5, // Fiery Sunset / Dusk
    skyTop: 0x2c1f47,
    skyHorizon: 0xd35400,
    sunColor: 0xe74c3c,
    ambientColor: 0x4a343d,
    fogColor: 0xa04000,
    sunIntensity: 0.5,
    moonIntensity: 0.1,
  },
  {
    time: 20.5, // Dusk End / Nightfall
    skyTop: 0x0b0d1b,
    skyHorizon: 0x1a1a2e,
    sunColor: 0x332244,
    ambientColor: 0x161b2e,
    fogColor: 0x1a1a2e,
    sunIntensity: 0.0,
    moonIntensity: 0.35,
  },
  {
    time: 24.0, // End of Cycle (Matches 0)
    skyTop: 0x050711,
    skyHorizon: 0x0a0f24,
    sunColor: 0x223355,
    ambientColor: 0x111628,
    fogColor: 0x0a0f24,
    sunIntensity: 0.0,
    moonIntensity: 0.45,
  },
];

export class DayNightSystem {
  private timeOfDay = 12.0; // 12:00 Noon
  private timeSpeed = 24 / 1440; // 24 real minutes = 24 in-game hours
  private isPaused = false;

  private sunLight: THREE.DirectionalLight;
  private moonLight: THREE.DirectionalLight;
  private ambientLight: THREE.AmbientLight;
  private scene: THREE.Scene;
  private starField: THREE.Points | null = null;

  // 3D Celestial Meshes
  private sunGroup: THREE.Group;
  private moonGroup: THREE.Group;
  private sunMesh: THREE.Mesh;
  private sunGlowMesh: THREE.Mesh;
  private sunOuterGlowMesh: THREE.Mesh;
  private sunFlareMesh: THREE.Mesh;
  private moonMesh: THREE.Mesh;
  private moonGlowMesh: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // Lights
    this.sunLight = new THREE.DirectionalLight(0xffffff, 1.2);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 0.5;
    this.sunLight.shadow.camera.far = 300;
    this.sunLight.shadow.camera.left = -60;
    this.sunLight.shadow.camera.right = 60;
    this.sunLight.shadow.camera.top = 60;
    this.sunLight.shadow.camera.bottom = -60;

    this.moonLight = new THREE.DirectionalLight(0x7396db, 0.2);
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.4);

    scene.add(this.sunLight);
    scene.add(this.moonLight);
    scene.add(this.ambientLight);

    // --- Build 3D Sun with Multi-Layer Bloom & Lens Flare ---
    this.sunGroup = new THREE.Group();
    
    // Core Sun Sphere
    const sunGeo = new THREE.SphereGeometry(16, 32, 32);
    const sunMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
    });
    this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
    this.sunGroup.add(this.sunMesh);

    // Inner Radiant Glow Sphere
    const sunGlowGeo = new THREE.SphereGeometry(26, 32, 32);
    const sunGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffaa00,
      transparent: true,
      blending: THREE.AdditiveBlending,
      opacity: 0.65,
    });
    this.sunGlowMesh = new THREE.Mesh(sunGlowGeo, sunGlowMat);
    this.sunGroup.add(this.sunGlowMesh);

    // Outer Atmosphere Corona Glow Sphere
    const sunOuterGlowGeo = new THREE.SphereGeometry(48, 32, 32);
    const sunOuterGlowMat = new THREE.MeshBasicMaterial({
      color: 0xff7700,
      transparent: true,
      blending: THREE.AdditiveBlending,
      opacity: 0.35,
    });
    this.sunOuterGlowMesh = new THREE.Mesh(sunOuterGlowGeo, sunOuterGlowMat);
    this.sunGroup.add(this.sunOuterGlowMesh);

    // Radial Sunburst Bloom Flare Billboard
    const flareTexture = this.createSunBloomTexture();
    const flareMat = new THREE.MeshBasicMaterial({
      map: flareTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const flareGeo = new THREE.PlaneGeometry(180, 180);
    this.sunFlareMesh = new THREE.Mesh(flareGeo, flareMat);
    this.sunGroup.add(this.sunFlareMesh);

    scene.add(this.sunGroup);

    // --- Build 3D Moon ---
    this.moonGroup = new THREE.Group();
    const moonGeo = new THREE.SphereGeometry(14, 32, 32);
    const moonTexture = this.createMoonTexture();
    const moonMat = new THREE.MeshBasicMaterial({
      map: moonTexture,
      color: 0xdde7f5,
    });
    this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    this.moonGroup.add(this.moonMesh);

    const moonGlowGeo = new THREE.SphereGeometry(22, 32, 32);
    const moonGlowMat = new THREE.MeshBasicMaterial({
      color: 0x6699ff,
      transparent: true,
      opacity: 0.35,
    });
    this.moonGlowMesh = new THREE.Mesh(moonGlowGeo, moonGlowMat);
    this.moonGroup.add(this.moonGlowMesh);

    scene.add(this.moonGroup);

    this.createStarField();
  }

  private createSunBloomTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Soft multi-stage radial gradient
    const grad = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.08, 'rgba(255, 245, 210, 0.95)');
    grad.addColorStop(0.2, 'rgba(255, 190, 80, 0.7)');
    grad.addColorStop(0.4, 'rgba(255, 130, 30, 0.35)');
    grad.addColorStop(0.65, 'rgba(255, 70, 10, 0.12)');
    grad.addColorStop(1, 'rgba(255, 0, 0, 0.0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Starburst flare rays
    ctx.save();
    ctx.translate(256, 256);
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.18)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      ctx.rotate(Math.PI / 8);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(240, 0);
      ctx.stroke();
    }
    ctx.restore();

    return new THREE.CanvasTexture(canvas);
  }

  private createMoonTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Base silver surface
    ctx.fillStyle = '#c5d0e0';
    ctx.fillRect(0, 0, 512, 256);

    // Dark lunar maria
    ctx.fillStyle = '#7a8798';
    const maria = [
      { x: 180, y: 100, r: 65 },
      { x: 260, y: 120, r: 48 },
      { x: 130, y: 140, r: 42 },
      { x: 330, y: 90, r: 52 },
      { x: 220, y: 160, r: 38 },
      { x: 400, y: 130, r: 45 },
    ];
    for (const m of maria) {
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Craters with bright rims
    for (let i = 0; i < 50; i++) {
      const cx = Math.random() * 512;
      const cy = Math.random() * 256;
      const cr = 3 + Math.random() * 12;

      ctx.fillStyle = '#5c6775';
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#f0f5fc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.stroke();
    }

    return new THREE.CanvasTexture(canvas);
  }

  public getTime(): number {
    return this.timeOfDay;
  }

  public setTime(time: number) {
    this.timeOfDay = ((time % 24) + 24) % 24;
  }

  public setSpeed(speed: number) {
    this.timeSpeed = speed;
  }

  public setPaused(paused: boolean) {
    this.isPaused = paused;
  }

  public setShadowQuality(quality: 'off' | 'low' | 'medium' | 'high') {
    if (quality === 'off') {
      this.sunLight.castShadow = false;
    } else {
      this.sunLight.castShadow = true;
      const size = quality === 'low' ? 512 : quality === 'medium' ? 1024 : 2048;
      this.sunLight.shadow.mapSize.width = size;
      this.sunLight.shadow.mapSize.height = size;
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
  }

  private createStarField() {
    const starCount = 1400;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount; i++) {
      const radius = 400;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = Math.abs(radius * Math.cos(phi));
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.5,
      transparent: true,
      opacity: 0,
    });

    this.starField = new THREE.Points(geometry, material);
    this.scene.add(this.starField);
  }

  public setTimeSpeedMultiplier(multiplier: number) {
    this.timeSpeed = 0.05 * Math.max(0.0, multiplier);
  }

  public update(delta: number, playerPos: THREE.Vector3): DayNightColors {
    if (!this.isPaused) {
      this.timeOfDay = (this.timeOfDay + delta * this.timeSpeed) % 24;
    }

    // Solar Angle (0h = midnight bottom, 6h = sunrise east, 12h = noon zenith, 18h = sunset west)
    const angle = ((this.timeOfDay - 6) / 24) * Math.PI * 2;
    const sunDistance = 450; // Far in celestial dome

    const sunX = playerPos.x + Math.cos(angle) * sunDistance;
    const sunY = playerPos.y + Math.sin(angle) * sunDistance;
    const sunZ = playerPos.z + Math.sin(angle * 0.3) * 120;

    this.sunLight.position.set(sunX, sunY, sunZ);
    this.sunLight.target.position.copy(playerPos);
    this.sunLight.target.updateMatrixWorld();

    if (this.sunGroup) {
      this.sunGroup.position.set(sunX, sunY, sunZ);
      this.sunGroup.visible = sunY > playerPos.y - 50;
      this.sunGroup.lookAt(playerPos);

      // Pulse flare subtly
      const pulse = 1.0 + Math.sin(this.timeOfDay * 12.0) * 0.04;
      if (this.sunFlareMesh) {
        this.sunFlareMesh.scale.set(pulse, pulse, 1);
      }
    }

    // Moon opposite to Sun
    const moonX = playerPos.x - Math.cos(angle) * sunDistance;
    const moonY = playerPos.y - Math.sin(angle) * sunDistance;
    const moonZ = playerPos.z - Math.sin(angle * 0.3) * 120;

    this.moonLight.position.set(moonX, moonY, moonZ);
    this.moonLight.target.position.copy(playerPos);
    this.moonLight.target.updateMatrixWorld();

    if (this.moonGroup) {
      this.moonGroup.position.set(moonX, moonY, moonZ);
      this.moonGroup.visible = moonY > playerPos.y - 50;
      this.moonGroup.lookAt(playerPos);
    }

    if (this.starField) {
      this.starField.position.copy(playerPos);
    }

    // Smoothly interpolated colors
    const colors = this.calculateColors(this.timeOfDay);

    this.sunLight.color.copy(colors.sunColor);
    this.sunLight.intensity = colors.sunIntensity;

    if (this.sunGlowMesh) {
      (this.sunGlowMesh.material as THREE.MeshBasicMaterial).color.copy(colors.sunColor);
    }
    if (this.sunOuterGlowMesh) {
      (this.sunOuterGlowMesh.material as THREE.MeshBasicMaterial).color.copy(colors.sunColor);
    }
    if (this.sunFlareMesh) {
      const flareMat = this.sunFlareMesh.material as THREE.MeshBasicMaterial;
      flareMat.color.copy(colors.sunColor);
      flareMat.opacity = Math.min(1.0, colors.sunIntensity * 0.85);
    }

    this.moonLight.intensity = colors.moonIntensity;
    this.ambientLight.color.copy(colors.ambientColor);

    // Fade stars in at night smoothly
    if (this.starField) {
      const starMat = this.starField.material as THREE.PointsMaterial;
      const isNight = this.timeOfDay < 5 || this.timeOfDay > 19.5;
      starMat.opacity = THREE.MathUtils.lerp(starMat.opacity, isNight ? 0.85 : 0, delta * 2);
    }

    return colors;
  }

  private calculateColors(time: number): DayNightColors {
    // Find keyframe interval
    let k1 = DAY_NIGHT_KEYFRAMES[0];
    let k2 = DAY_NIGHT_KEYFRAMES[1];

    for (let i = 0; i < DAY_NIGHT_KEYFRAMES.length - 1; i++) {
      if (time >= DAY_NIGHT_KEYFRAMES[i].time && time <= DAY_NIGHT_KEYFRAMES[i + 1].time) {
        k1 = DAY_NIGHT_KEYFRAMES[i];
        k2 = DAY_NIGHT_KEYFRAMES[i + 1];
        break;
      }
    }

    const tRange = k2.time - k1.time;
    const alpha = tRange > 0 ? (time - k1.time) / tRange : 0;
    // Smoothstep for silky transitions
    const smoothAlpha = alpha * alpha * (3 - 2 * alpha);

    const c1SkyTop = new THREE.Color(k1.skyTop);
    const c2SkyTop = new THREE.Color(k2.skyTop);
    const skyTop = c1SkyTop.lerp(c2SkyTop, smoothAlpha);

    const c1SkyHor = new THREE.Color(k1.skyHorizon);
    const c2SkyHor = new THREE.Color(k2.skyHorizon);
    const skyHorizon = c1SkyHor.lerp(c2SkyHor, smoothAlpha);

    const c1Sun = new THREE.Color(k1.sunColor);
    const c2Sun = new THREE.Color(k2.sunColor);
    const sunColor = c1Sun.lerp(c2Sun, smoothAlpha);

    const c1Amb = new THREE.Color(k1.ambientColor);
    const c2Amb = new THREE.Color(k2.ambientColor);
    const ambientColor = c1Amb.lerp(c2Amb, smoothAlpha);

    const c1Fog = new THREE.Color(k1.fogColor);
    const c2Fog = new THREE.Color(k2.fogColor);
    const fogColor = c1Fog.lerp(c2Fog, smoothAlpha);

    const sunIntensity = THREE.MathUtils.lerp(k1.sunIntensity, k2.sunIntensity, smoothAlpha);
    const moonIntensity = THREE.MathUtils.lerp(k1.moonIntensity, k2.moonIntensity, smoothAlpha);

    return {
      skyTop,
      skyHorizon,
      sunColor,
      ambientColor,
      fogColor,
      sunIntensity,
      moonIntensity,
    };
  }

  public getFormattedTime(): string {
    const hours = Math.floor(this.timeOfDay);
    const mins = Math.floor((this.timeOfDay % 1) * 60);
    const hh = hours.toString().padStart(2, '0');
    const mm = mins.toString().padStart(2, '0');
    return `${hh}:${mm}`;
  }
}
