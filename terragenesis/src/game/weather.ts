import * as THREE from 'three';
import { WeatherType } from '../types';
import { soundEngine } from './audio';

export class WeatherSystem {
  private currentWeather: WeatherType = 'clear';
  private scene: THREE.Scene;

  // Particle Engine
  private particleSystem: THREE.Points | null = null;
  private particleGeometry: THREE.BufferGeometry | null = null;
  private particleCount = 2000;
  private particleVelocities: Float32Array = new Float32Array(0);

  // Clouds
  private cloudGroup: THREE.Group | null = null;

  // Lightning
  private lightningLight: THREE.PointLight;
  private lightningTimer = 0;

  constructor(scene: THREE.Scene, particleCount = 2000) {
    this.scene = scene;
    this.particleCount = particleCount;

    this.lightningLight = new THREE.PointLight(0xaed6f1, 0, 500);
    this.scene.add(this.lightningLight);

    this.createClouds();
    this.initParticles();
  }

  public setWeather(type: WeatherType) {
    this.currentWeather = type;
    soundEngine.updateWeatherSound(type);

    if (this.cloudGroup) {
      this.cloudGroup.visible = type !== 'clear';
    }
  }

  public getWeather(): WeatherType {
    return this.currentWeather;
  }

  public setParticleCount(count: number) {
    this.particleCount = count;
    this.initParticles();
  }

  private createClouds() {
    this.cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
      flatShading: true,
    });

    const cloudGeo = new THREE.DodecahedronGeometry(12, 1);

    for (let i = 0; i < 20; i++) {
      const cloud = new THREE.Group();
      const puffs = 4 + Math.floor(Math.random() * 5);

      for (let p = 0; p < puffs; p++) {
        const mesh = new THREE.Mesh(cloudGeo, cloudMat);
        mesh.position.set(
          (Math.random() - 0.5) * 20,
          (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 20
        );
        mesh.scale.setScalar(0.8 + Math.random() * 0.8);
        cloud.add(mesh);
      }

      cloud.position.set(
        (Math.random() - 0.5) * 600,
        70 + Math.random() * 20,
        (Math.random() - 0.5) * 600
      );
      this.cloudGroup.add(cloud);
    }

    this.scene.add(this.cloudGroup);
  }

  private initParticles() {
    if (this.particleSystem) {
      this.scene.remove(this.particleSystem);
      this.particleGeometry?.dispose();
    }

    this.particleGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(this.particleCount * 3);
    this.particleVelocities = new Float32Array(this.particleCount * 3);

    for (let i = 0; i < this.particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 120;
      positions[i * 3 + 1] = Math.random() * 60;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 120;

      this.particleVelocities[i * 3] = (Math.random() - 0.5) * 0.2; // wind X
      this.particleVelocities[i * 3 + 1] = -0.8 - Math.random() * 0.8; // fall Y
      this.particleVelocities[i * 3 + 2] = (Math.random() - 0.5) * 0.2; // wind Z
    }

    this.particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: 0xaed6f1,
      size: 0.6,
      transparent: true,
      opacity: 0.7,
    });

    this.particleSystem = new THREE.Points(this.particleGeometry, material);
    this.scene.add(this.particleSystem);
  }

  public update(delta: number, playerPos: THREE.Vector3) {
    if (!this.particleSystem || !this.particleGeometry) return;

    // Move weather particles centered around player
    this.particleSystem.position.copy(playerPos);

    const positions = this.particleGeometry.attributes.position.array as Float32Array;
    const isRain = this.currentWeather === 'rain' || this.currentWeather === 'thunder';
    const isSnow = this.currentWeather === 'snow';
    const isSand = this.currentWeather === 'sandstorm';

    this.particleSystem.visible = isRain || isSnow || isSand;

    const pMat = this.particleSystem.material as THREE.PointsMaterial;

    if (isSnow) {
      pMat.color.setHex(0xffffff);
      pMat.size = 0.8;
      pMat.opacity = 0.85;
    } else if (isSand) {
      pMat.color.setHex(0xe59866);
      pMat.size = 1.2;
      pMat.opacity = 0.6;
    } else {
      pMat.color.setHex(0xaed6f1);
      pMat.size = 0.5;
      pMat.opacity = 0.75;
    }

    for (let i = 0; i < this.particleCount; i++) {
      let vx = this.particleVelocities[i * 3];
      let vy = this.particleVelocities[i * 3 + 1];
      let vz = this.particleVelocities[i * 3 + 2];

      if (isSnow) {
        vy = -0.2 - Math.random() * 0.1;
        vx += Math.sin(Date.now() * 0.002 + i) * 0.01;
      } else if (isSand) {
        vy = (Math.random() - 0.5) * 0.2;
        vx = 1.2 + Math.random() * 0.5; // Strong sideways wind
      } else {
        vy = -1.2 - Math.random() * 0.5; // Fast rain drops
      }

      positions[i * 3] += vx;
      positions[i * 3 + 1] += vy;
      positions[i * 3 + 2] += vz;

      // Wrap around bounding box (60 units around player)
      if (positions[i * 3 + 1] < -5) {
        positions[i * 3 + 1] = 55;
        positions[i * 3] = (Math.random() - 0.5) * 120;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 120;
      }
      if (Math.abs(positions[i * 3]) > 60) {
        positions[i * 3] = -positions[i * 3];
      }
      if (Math.abs(positions[i * 3 + 2]) > 60) {
        positions[i * 3 + 2] = -positions[i * 3 + 2];
      }
    }

    this.particleGeometry.attributes.position.needsUpdate = true;

    // Drifting clouds
    if (this.cloudGroup) {
      this.cloudGroup.position.x += delta * 2;
      if (this.cloudGroup.position.x > 300) this.cloudGroup.position.x = -300;
    }

    // Thunderstorm Lightning Flashes
    if (this.currentWeather === 'thunder') {
      this.lightningTimer -= delta;
      if (this.lightningTimer <= 0) {
        // Flash!
        this.lightningLight.position.set(
          playerPos.x + (Math.random() - 0.5) * 200,
          playerPos.y + 80,
          playerPos.z + (Math.random() - 0.5) * 200
        );
        this.lightningLight.intensity = 8 + Math.random() * 12;
        soundEngine.playThunderSound();
        this.lightningTimer = 5 + Math.random() * 12; // Next strike in 5-17 sec
      } else if (this.lightningLight.intensity > 0) {
        this.lightningLight.intensity = Math.max(0, this.lightningLight.intensity - delta * 30);
      }
    } else {
      this.lightningLight.intensity = 0;
    }
  }
}
