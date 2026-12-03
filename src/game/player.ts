import * as THREE from 'three';
import { TerrainGenerator, WATER_LEVEL } from './terrain';
import { VegetationManager } from './vegetation';
import { PlayerState } from '../types';
import { soundEngine } from './audio';

export class PlayerController {
  private camera: THREE.PerspectiveCamera;
  private terrain: TerrainGenerator;

  public position = new THREE.Vector3(0, 20, 0);
  public velocity = new THREE.Vector3();
  public yaw = 0; // Rotation around Y (radians)
  public pitch = 0; // Rotation around X (radians)

  public isFlying = true;
  public isSprinting = false;
  public isGrounded = false;
  public isSwimming = false;
  public isClimbing = false;
  public cameraMode: 'first_person' | 'third_person' = 'first_person';

  public walkSpeed = 12;
  public sprintSpeed = 24;
  public swimSpeed = 7;
  public swimSprintSpeed = 12;
  public flySpeed = 35;
  private gravity = -28;
  private jumpForce = 11;
  private playerHeight = 1.8;
  private maxStepHeight = 0.85; // Height up to 0.85m: auto step-up without speed loss
  private maxClimbHeight = 4.5;  // Height between 0.85m and 4.5m: wall/mountain/rock climbing

  private stepDistance = 0;
  private horizontalVelocity = new THREE.Vector2(0, 0);
  private flyVerticalVelocity = 0;

  constructor(camera: THREE.PerspectiveCamera, terrain: TerrainGenerator) {
    this.camera = camera;
    this.terrain = terrain;

    // Start player at initial terrain height
    const h = this.terrain.getHeight(0, 0);
    this.position.set(0, Math.max(h + 2, WATER_LEVEL + 5), 0);
  }

  public setFlySpeed(speed: number) {
    this.flySpeed = Math.max(10, Math.min(120, speed));
  }

  public setCameraMode(mode: 'first_person' | 'third_person') {
    this.cameraMode = mode;
  }

  public toggleFlight() {
    this.isFlying = !this.isFlying;
    this.velocity.set(0, 0, 0);
    this.horizontalVelocity.set(0, 0);
    this.flyVerticalVelocity = 0;
  }

  public jump() {
    if (this.isFlying) {
      this.position.y += 3;
    } else if (this.isGrounded) {
      this.velocity.y = this.jumpForce;
      this.isGrounded = false;
    }
  }

  public rotate(deltaYaw: number, deltaPitch: number) {
    this.yaw -= deltaYaw;
    this.pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.pitch - deltaPitch));
  }

  public move(forward: number, side: number, up: number, delta: number, vegManager?: VegetationManager) {
    const terrainY = this.terrain.getHeight(this.position.x, this.position.z);
    const groundY = terrainY + this.playerHeight;
    const isSubmergedInWater = !this.isFlying && (this.position.y < WATER_LEVEL + 0.3) && (terrainY < WATER_LEVEL);

    this.isSwimming = isSubmergedInWater;

    const targetSpeed = this.isFlying
      ? (this.isSprinting ? this.flySpeed * 1.8 : this.flySpeed)
      : this.isSwimming
      ? (this.isSprinting ? this.swimSprintSpeed : this.swimSpeed)
      : this.isSprinting
      ? this.sprintSpeed
      : this.walkSpeed;

    // Direction vectors based on yaw
    const forwardVec = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const sideVec = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const moveDir = new THREE.Vector3();
    moveDir.addScaledVector(forwardVec, -forward);
    moveDir.addScaledVector(sideVec, side);

    if (moveDir.lengthSq() > 0) {
      moveDir.normalize();
    }

    // ACCELERATION & INERTIA LOGIC
    const targetVelX = moveDir.x * targetSpeed;
    const targetVelZ = moveDir.z * targetSpeed;

    const hasInput = moveDir.lengthSq() > 0;
    // Acceleration vs Deceleration rates
    const accelRate = hasInput
      ? (this.isFlying ? 35 : this.isGrounded ? 28 : 10)
      : (this.isFlying ? 12 : this.isGrounded ? 22 : 4);

    this.horizontalVelocity.x = THREE.MathUtils.lerp(
      this.horizontalVelocity.x,
      targetVelX,
      Math.min(1.0, accelRate * delta)
    );
    this.horizontalVelocity.y = THREE.MathUtils.lerp(
      this.horizontalVelocity.y,
      targetVelZ,
      Math.min(1.0, accelRate * delta)
    );

    if (this.isFlying) {
      // Smooth vertical acceleration for flight
      const targetUpSpeed = up * targetSpeed;
      const vertAccelRate = up !== 0 ? 30 : 12;
      this.flyVerticalVelocity = THREE.MathUtils.lerp(
        this.flyVerticalVelocity,
        targetUpSpeed,
        Math.min(1.0, vertAccelRate * delta)
      );

      this.position.x += this.horizontalVelocity.x * delta;
      this.position.z += this.horizontalVelocity.y * delta;
      this.position.y += this.flyVerticalVelocity * delta;

      if (this.position.y < groundY) {
        this.position.y = groundY;
        this.flyVerticalVelocity = 0;
      }
    } else if (this.isSwimming) {
      // Swimming Physics (Buoyancy + Water Drag)
      this.position.x += this.horizontalVelocity.x * delta;
      this.position.z += this.horizontalVelocity.y * delta;

      // Upwards buoyancy or user swim up / down
      if (up > 0) {
        this.velocity.y = Math.min(this.velocity.y + 15 * delta, 6);
      } else {
        const surfaceY = WATER_LEVEL + 0.2;
        if (this.position.y < surfaceY) {
          this.velocity.y = Math.min(this.velocity.y + 8 * delta, 2.5);
        } else {
          this.velocity.y = Math.max(this.velocity.y - 12 * delta, -2);
        }
      }

      this.position.y += this.velocity.y * delta;

      if (this.position.y <= groundY) {
        this.position.y = groundY;
        this.velocity.y = 0;
        this.isGrounded = true;
      } else {
        this.isGrounded = false;
      }

      if (moveDir.lengthSq() > 0 || Math.abs(this.velocity.y) > 0.5) {
        this.stepDistance += (this.horizontalVelocity.length() || targetSpeed) * delta;
        if (this.stepDistance > 3.5) {
          soundEngine.playFootstep('sand');
          this.stepDistance = 0;
        }
      }
    } else {
      // Walking physics with step-up & climbing support
      const effectiveGravity = this.gravity * (this.terrain.getConfig().gravityScale || 1.0);
      
      // Compute potential position after horizontal displacement
      const nextX = this.position.x + this.horizontalVelocity.x * delta;
      const nextZ = this.position.z + this.horizontalVelocity.y * delta;
      const nextTerrainY = this.terrain.getHeight(nextX, nextZ);
      const targetGroundY = nextTerrainY + this.playerHeight;

      // Current ground height at existing position
      const currentGroundY = terrainY + this.playerHeight;
      const stepDelta = targetGroundY - currentGroundY;

      // Auto Step-Up (Up to 0.85m height diff): Walk seamlessly over small rocks/slopes without speed loss
      if (stepDelta > 0 && stepDelta <= this.maxStepHeight) {
        this.position.x = nextX;
        this.position.z = nextZ;
        this.position.y = THREE.MathUtils.lerp(this.position.y, targetGroundY, Math.min(1.0, 22 * delta));
        this.velocity.y = 0;
        this.isGrounded = true;
        this.isClimbing = false;
      } else if (stepDelta > this.maxStepHeight && stepDelta <= this.maxClimbHeight && (hasInput || forward > 0)) {
        // Climbing Mode: High rock / wall / steep cliff
        this.isClimbing = true;
        this.isGrounded = false;

        // Move upward along face
        this.velocity.y = 6.5;
        this.position.y += this.velocity.y * delta;
        
        // Slight forward push into wall face
        this.position.x += this.horizontalVelocity.x * delta * 0.4;
        this.position.z += this.horizontalVelocity.y * delta * 0.4;

        if (this.position.y >= targetGroundY) {
          this.position.y = targetGroundY;
          this.isClimbing = false;
          this.isGrounded = true;
        }

        // Climbing footstep sound
        this.stepDistance += 5 * delta;
        if (this.stepDistance > 2.0) {
          soundEngine.playFootstep('rock');
          this.stepDistance = 0;
        }
      } else {
        // Standard Walking / Falling
        this.isClimbing = false;
        this.position.x = nextX;
        this.position.z = nextZ;

        // Jump
        if (up > 0 && this.isGrounded) {
          this.velocity.y = this.jumpForce;
          this.isGrounded = false;
        }

        // Apply Gravity
        this.velocity.y += effectiveGravity * delta;
        this.position.y += this.velocity.y * delta;

        if (this.position.y <= groundY) {
          this.position.y = groundY;
          this.velocity.y = 0;
          this.isGrounded = true;

          // Footstep sounds
          const currentSpeed = this.horizontalVelocity.length();
          if (currentSpeed > 0.5) {
            this.stepDistance += currentSpeed * delta;
            if (this.stepDistance > (this.isSprinting ? 2.2 : 3.0)) {
              const biome = this.terrain.getBiome(this.position.x, this.position.z);
              let surface: 'grass' | 'sand' | 'rock' | 'snow' = 'grass';
              if (biome === 'desert' || biome === 'beach') surface = 'sand';
              else if (biome === 'alpine') surface = 'rock';
              else if (biome === 'snow') surface = 'snow';

              soundEngine.playFootstep(surface);
              this.stepDistance = 0;
            }
          }
        } else {
          this.isGrounded = false;
        }
      }
    }

    // OBSTACLE COLLISION RESOLUTION (Trees, Trunks, Rocks, Cacti)
    if (vegManager) {
      const colliders = vegManager.getCollidersNear(this.position.x, this.position.z, 6);
      const playerRadius = 0.5;

      for (let i = 0; i < colliders.length; i++) {
        const col = colliders[i];
        const dx = this.position.x - col.x;
        const dz = this.position.z - col.z;
        const distSq = dx * dx + dz * dz;
        const minDist = col.radius + playerRadius;

        const colY = this.terrain.getHeight(col.x, col.z);
        
        // If obstacle is a rock, allow stepping onto or climbing over it
        const isRock = col.type.startsWith('rock');
        const rockHeight = isRock ? 1.2 : 5.5;

        if (this.position.y >= colY - 0.5 && this.position.y <= colY + rockHeight) {
          if (distSq > 0.00001 && distSq < minDist * minDist) {
            // Check if player is higher than rock step height
            if (isRock && this.position.y >= colY + 0.6) {
              // Smooth step on top of rock!
              this.position.y = Math.max(this.position.y, colY + 1.2 + this.playerHeight * 0.5);
              this.isGrounded = true;
            } else {
              const dist = Math.sqrt(distSq);
              const overlap = minDist - dist;
              const normX = dx / dist;
              const normZ = dz / dist;

              this.position.x += normX * overlap;
              this.position.z += normZ * overlap;

              const dot = this.horizontalVelocity.x * normX + this.horizontalVelocity.y * normZ;
              if (dot < 0) {
                this.horizontalVelocity.x -= normX * dot;
                this.horizontalVelocity.y -= normZ * dot;
              }

              // Enable climbing up rock face if moving into it
              if (isRock && (hasInput || forward > 0)) {
                this.isClimbing = true;
                this.velocity.y = 5.5;
                this.position.y += this.velocity.y * delta;
              }
            }
          }
        }
      }
    }

    this.updateCamera();
  }

  public updateCamera() {
    if (this.cameraMode === 'first_person') {
      this.camera.position.copy(this.position);
    } else {
      // Third person offset behind player
      const distance = 8;
      const offsetX = Math.sin(this.yaw) * Math.cos(this.pitch) * distance;
      const offsetY = Math.sin(this.pitch) * distance + 2;
      const offsetZ = Math.cos(this.yaw) * Math.cos(this.pitch) * distance;

      this.camera.position.set(
        this.position.x + offsetX,
        this.position.y + offsetY,
        this.position.z + offsetZ
      );
    }

    const lookTarget = new THREE.Vector3(
      this.position.x - Math.sin(this.yaw) * Math.cos(this.pitch),
      this.position.y + Math.sin(this.pitch),
      this.position.z - Math.cos(this.yaw) * Math.cos(this.pitch)
    );

    this.camera.lookAt(this.cameraMode === 'first_person' ? lookTarget : this.position);
  }

  public getState(): PlayerState {
    return {
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
      yaw: this.yaw,
      pitch: this.pitch,
      isFlying: this.isFlying,
      isSprinting: this.isSprinting,
      isGrounded: this.isGrounded,
      isSwimming: this.isSwimming,
    };
  }
}
