import * as THREE from 'three';
import { TerrainGenerator, CHUNK_SIZE, WATER_LEVEL } from './terrain';
import { BiomeType } from '../types';

export interface ObstacleCollider {
  x: number;
  z: number;
  radius: number;
  type: string;
}

export class VegetationManager {
  private terrain: TerrainGenerator;
  private densityMultiplier: number;

  // Geometry Cache
  private geometries: Map<string, THREE.BufferGeometry> = new Map();
  private materials: Map<string, THREE.Material> = new Map();

  // Spatial Obstacle Colliders
  private chunkColliders: Map<string, ObstacleCollider[]> = new Map();

  // 2D Grass Shader Uniforms & Material
  public grassUniforms = {
    uTime: { value: 0 },
    uPlayerPos: { value: new THREE.Vector3(0, 0, 0) },
  };
  private grassMaterial!: THREE.MeshLambertMaterial;

  constructor(terrain: TerrainGenerator, densityMultiplier = 1.0) {
    this.terrain = terrain;
    this.densityMultiplier = densityMultiplier;
    this.initGeometriesAndMaterials();
  }

  public setDensityMultiplier(multiplier: number) {
    this.densityMultiplier = Math.max(0.1, Math.min(1.0, multiplier));
  }

  public update(delta: number, playerPos: THREE.Vector3) {
    this.grassUniforms.uTime.value += delta;
    this.grassUniforms.uPlayerPos.value.copy(playerPos);
  }

  // Get near colliders for player physical collision
  public getCollidersNear(playerX: number, playerZ: number, radius = 10): ObstacleCollider[] {
    const nearby: ObstacleCollider[] = [];
    this.chunkColliders.forEach((cols) => {
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        const dx = c.x - playerX;
        const dz = c.z - playerZ;
        if (dx * dx + dz * dz <= radius * radius) {
          nearby.push(c);
        }
      }
    });
    return nearby;
  }

  // Biome-specific grass tint calculator
  public getGrassColorForBiome(biome: string, wy: number, rand: number): THREE.Color {
    const color = new THREE.Color();
    if (biome === 'snow' || biome === 'alpine') {
      // Kalte Biome: Dunkelgrün ("mehr Chlorophyll"), z.B. tiefes Tannengrün / Smaragd
      const hue = 0.38 + rand * 0.04;
      const sat = 0.70 + rand * 0.20;
      const lightness = 0.16 + rand * 0.12;
      color.setHSL(hue, sat, lightness);
    } else if (biome === 'desert' || biome === 'beach' || wy < WATER_LEVEL + 1.2) {
      // Trockene Biome: Trockenes Strohgelb / Braun
      const hue = 0.08 + rand * 0.06;
      const sat = 0.50 + rand * 0.25;
      const lightness = 0.36 + rand * 0.16;
      color.setHSL(hue, sat, lightness);
    } else if (biome === 'forest') {
      // Mischwald: Sattes, leicht dunkleres Waldgrün
      const hue = 0.33 + rand * 0.05;
      const sat = 0.65 + rand * 0.20;
      const lightness = 0.26 + rand * 0.12;
      color.setHSL(hue, sat, lightness);
    } else {
      // Plains / Wiese: Frisches, leuchtendes Wiesengrün
      const hue = 0.31 + rand * 0.08;
      const sat = 0.75 + rand * 0.20;
      const lightness = 0.36 + rand * 0.14;
      color.setHSL(hue, sat, lightness);
    }
    return color;
  }

  // Helper to build organic multi-petal flowers with stem and leafy base (no lollipops!)
  private createOrganicFlowerGeometry(
    petalColor: THREE.Color,
    centerColor: THREE.Color,
    petalCount: number = 5,
    petalSize: number = 0.22
  ): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];

    // Green Stem
    const stem = new THREE.CylinderGeometry(0.025, 0.035, 0.6, 5);
    stem.translate(0, 0.3, 0);
    parts.push(this.preparePart(stem, new THREE.Color(0x27ae60)));

    // Base Leaves
    const leaf1 = new THREE.ConeGeometry(0.08, 0.24, 4);
    leaf1.rotateZ(Math.PI / 3);
    leaf1.translate(0.08, 0.18, 0);
    parts.push(this.preparePart(leaf1, new THREE.Color(0x1e8449)));

    const leaf2 = new THREE.ConeGeometry(0.07, 0.20, 4);
    leaf2.rotateZ(-Math.PI / 3);
    leaf2.translate(-0.08, 0.14, 0.04);
    parts.push(this.preparePart(leaf2, new THREE.Color(0x1e8449)));

    // Center disk / stamens
    const center = new THREE.CylinderGeometry(0.07, 0.07, 0.05, 6);
    center.translate(0, 0.6, 0);
    parts.push(this.preparePart(center, centerColor));

    // Radiating distinct angled petals
    for (let i = 0; i < petalCount; i++) {
      const angle = (i / petalCount) * Math.PI * 2;
      const petal = new THREE.ConeGeometry(petalSize * 0.45, petalSize, 4);
      petal.scale(1.2, 0.25, 0.8);
      petal.rotateX(Math.PI / 2.3); // Angle outward horizontally
      petal.rotateY(angle);
      petal.translate(Math.sin(angle) * 0.11, 0.61, Math.cos(angle) * 0.11);
      parts.push(this.preparePart(petal, petalColor));
    }

    return this.mergeGeometries(parts);
  }

  // Helper to build a grass tuft made of distinct tapered grass blades
  private createGrassBladeTuft(
    bladeCount: number,
    baseHeight: number,
    baseWidth: number,
    curveAmount: number
  ): THREE.BufferGeometry {
    const geometries: THREE.BufferGeometry[] = [];

    for (let i = 0; i < bladeCount; i++) {
      const angle = (i / bladeCount) * Math.PI * 2 + (i % 2) * 0.2;
      const h = baseHeight * (0.8 + (i % 3) * 0.15);
      const w = baseWidth * (0.85 + (i % 2) * 0.3);
      const curve = curveAmount * (0.8 + (i % 2) * 0.4);

      const positions = new Float32Array([
        -w / 2, 0, 0,
        w / 2, 0, 0,
        -w * 0.35, h * 0.5, curve * 0.5,
        w * 0.35, h * 0.5, curve * 0.5,
        0, h, curve,
      ]);

      const indices = new Uint16Array([
        0, 1, 2,
        1, 3, 2,
        2, 3, 4,
        2, 1, 0,
        2, 3, 1,
        4, 3, 2,
      ]);

      const colors = new Float32Array(5 * 3);
      const vertY = [0, 0, h * 0.5, h * 0.5, h];
      for (let j = 0; j < 5; j++) {
        const factor = vertY[j] / h;
        const v = THREE.MathUtils.lerp(0.25, 1.0, factor);
        colors[j * 3] = v;
        colors[j * 3 + 1] = v;
        colors[j * 3 + 2] = v;
      }

      const bladeGeo = new THREE.BufferGeometry();
      bladeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      bladeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      bladeGeo.setIndex(new THREE.BufferAttribute(indices, 1));
      bladeGeo.computeVertexNormals();

      bladeGeo.rotateY(angle);
      geometries.push(bladeGeo);
    }

    return this.mergeGeometries(geometries);
  }

  // Helper to build organic curved tree trunks that bend out from base and curve upward towards light
  private createCurvedTrunkGeometry(
    radiusBottom: number,
    radiusTop: number,
    height: number,
    bendX: number,
    bendZ: number,
    segments: number = 4
  ): { geometry: THREE.BufferGeometry; topPos: THREE.Vector3 } {
    const parts: THREE.BufferGeometry[] = [];
    let topPos = new THREE.Vector3(0, height, 0);

    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;

      const r0 = THREE.MathUtils.lerp(radiusBottom, radiusTop, t0);
      const r1 = THREE.MathUtils.lerp(radiusBottom, radiusTop, t1);

      // Organic curve factor: 0 at base, max curve in lower-middle, returning upwards at top
      const curveFactor0 = Math.sin(t0 * Math.PI * 0.85);
      const curveFactor1 = Math.sin(t1 * Math.PI * 0.85);

      const pos0 = new THREE.Vector3(
        bendX * curveFactor0,
        t0 * height,
        bendZ * curveFactor0
      );
      const pos1 = new THREE.Vector3(
        bendX * curveFactor1,
        t1 * height,
        bendZ * curveFactor1
      );

      const dir = new THREE.Vector3().subVectors(pos1, pos0);
      const len = dir.length();

      const cyl = new THREE.CylinderGeometry(r1, r0, len, 7);
      cyl.translate(0, len / 2, 0);

      const orientation = new THREE.Quaternion();
      if (len > 0.0001) {
        orientation.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      }

      cyl.applyQuaternion(orientation);
      cyl.translate(pos0.x, pos0.y, pos0.z);

      parts.push(cyl);
      if (i === segments - 1) {
        topPos.copy(pos1);
      }
    }

    return {
      geometry: this.mergeGeometries(parts),
      topPos,
    };
  }

  // Helper to build irregular, jagged, non-spherical craggy rocks and boulders
  private createIrregularRockGeometry(
    baseScale: THREE.Vector3,
    jaggedness: number,
    seedVal: number
  ): THREE.BufferGeometry {
    // Unsubdivided faceted 12-sided polyhedron base
    const base = new THREE.DodecahedronGeometry(1.0, 0);
    base.scale(baseScale.x, baseScale.y, baseScale.z);

    const posAttr = base.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);

      // Irregular noise vertex displacement
      const noiseX = Math.sin(vx * 3.7 + vy * 5.1 + seedVal) * jaggedness;
      const noiseY = Math.cos(vy * 4.3 + vz * 2.9 + seedVal * 1.5) * jaggedness;
      const noiseZ = Math.sin(vz * 3.3 + vx * 4.7 + seedVal * 2.1) * jaggedness;

      posAttr.setXYZ(i, vx + noiseX, vy + noiseY, vz + noiseZ);
    }

    // Flatten bottom vertices so rock sits flat on ground
    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      if (y < -0.1) {
        posAttr.setY(i, -0.2 + (y + 0.1) * 0.2);
      }
    }

    base.computeVertexNormals();
    return base;
  }

  private initGeometriesAndMaterials() {
    // 2D Interactive Grass Material
    this.grassMaterial = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      shadowSide: THREE.DoubleSide,
    });

    this.grassMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.grassUniforms.uTime;
      shader.uniforms.uPlayerPos = this.grassUniforms.uPlayerPos;

      shader.vertexShader = `
        uniform float uTime;
        uniform vec3 uPlayerPos;
        ${shader.vertexShader}
      `;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>

        float hFactor = clamp(position.y / 0.4, 0.0, 1.0);

        if (hFactor > 0.05) {
          #ifdef USE_INSTANCING
            vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
            vec3 worldCenter = (modelMatrix * vec4(instPos, 1.0)).xyz;
          #else
            vec3 worldCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          #endif

          float windTime = uTime * 2.8;
          float windX = sin(windTime + worldCenter.x * 0.35 + worldCenter.z * 0.25) * 0.15;
          float windZ = cos(windTime * 0.85 + worldCenter.x * 0.2 + worldCenter.z * 0.4) * 0.15;

          vec2 diff = vec2(worldCenter.x - uPlayerPos.x, worldCenter.z - uPlayerPos.z);
          float dist = length(diff);
          float vertDist = abs(worldCenter.y - uPlayerPos.y);

          vec2 worldPush = vec2(0.0);
          float pushStrength = 0.0;

          if (dist < 3.0 && vertDist < 2.5) {
            pushStrength = (1.0 - dist / 3.0);
            pushStrength = pushStrength * pushStrength * 2.0;
            worldPush = dist > 0.001 ? normalize(diff) * pushStrength : vec2(0.0, pushStrength);
          }

          vec2 totalWorldMove = vec2(windX, windZ) + worldPush;

          #ifdef USE_INSTANCING
            vec3 instX = vec3(instanceMatrix[0][0], instanceMatrix[0][1], instanceMatrix[0][2]);
            vec3 instZ = vec3(instanceMatrix[2][0], instanceMatrix[2][1], instanceMatrix[2][2]);

            float localMoveX = dot(totalWorldMove, vec2(instX.x, instX.z));
            float localMoveZ = dot(totalWorldMove, vec2(instZ.x, instZ.z));

            transformed.x += localMoveX * hFactor;
            transformed.z += localMoveZ * hFactor;
            transformed.y -= pushStrength * 0.3 * hFactor;
          #else
            transformed.x += totalWorldMove.x * hFactor;
            transformed.z += totalWorldMove.y * hFactor;
            transformed.y -= pushStrength * 0.3 * hFactor;
          #endif
        }
        `
      );
    };

    // Standard Trunk Materials
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x5a3d28, flatShading: true });
    const birchWoodMat = new THREE.MeshLambertMaterial({ color: 0xd8d0c5, flatShading: true });
    const palmWoodMat = new THREE.MeshLambertMaterial({ color: 0x8b5a2b, flatShading: true });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x7f8c8d, roughness: 0.8, flatShading: true });
    const cactusMat = new THREE.MeshLambertMaterial({ color: 0x27ae60, flatShading: true });
    const crystalMat = new THREE.MeshStandardMaterial({ color: 0x5dade2, roughness: 0.2, metalness: 0.8, emissive: 0x1b4f72, emissiveIntensity: 0.5 });

    this.materials.set('wood', woodMat);
    this.materials.set('birchWood', birchWoodMat);
    this.materials.set('palmWood', palmWoodMat);
    this.materials.set('rock', rockMat);
    this.materials.set('cactus', cactusMat);
    this.materials.set('crystal', crystalMat);

    // --- OAK TREE VARIATIONS WITH CURVED TRUNKS (Phototropism / Light Bending) ---
    // Oak Variant 1: Gentle Curved Base Oak
    const oakParts1: THREE.BufferGeometry[] = [];
    const trunkData1 = this.createCurvedTrunkGeometry(0.55, 0.35, 3.6, 0.45, 0.25, 4);
    oakParts1.push(this.preparePart(trunkData1.geometry, new THREE.Color(0x523620)));

    const fol1A = new THREE.IcosahedronGeometry(2.1, 1);
    fol1A.translate(trunkData1.topPos.x, trunkData1.topPos.y + 0.8, trunkData1.topPos.z);
    oakParts1.push(this.preparePart(fol1A, new THREE.Color(0x27ae60)));

    const fol1B = new THREE.IcosahedronGeometry(1.5, 1);
    fol1B.translate(trunkData1.topPos.x + 0.9, trunkData1.topPos.y + 1.2, trunkData1.topPos.z + 0.6);
    oakParts1.push(this.preparePart(fol1B, new THREE.Color(0x2ecc71)));

    const fol1C = new THREE.IcosahedronGeometry(1.4, 1);
    fol1C.translate(trunkData1.topPos.x - 0.8, trunkData1.topPos.y + 1.1, trunkData1.topPos.z - 0.6);
    oakParts1.push(this.preparePart(fol1C, new THREE.Color(0x1e8449)));
    this.geometries.set('oak_tree_1', this.mergeGeometries(oakParts1));

    // Oak Variant 2: Forked Curved Oak
    const oakParts2: THREE.BufferGeometry[] = [];
    const trunkData2 = this.createCurvedTrunkGeometry(0.60, 0.40, 2.4, -0.35, 0.30, 3);
    oakParts2.push(this.preparePart(trunkData2.geometry, new THREE.Color(0x4a321a)));

    const branchL = new THREE.CylinderGeometry(0.25, 0.35, 2.2, 6);
    branchL.rotateZ(0.35);
    branchL.translate(trunkData2.topPos.x - 0.5, trunkData2.topPos.y + 0.6, trunkData2.topPos.z);
    oakParts2.push(this.preparePart(branchL, new THREE.Color(0x4a321a)));

    const branchR = new THREE.CylinderGeometry(0.25, 0.35, 2.2, 6);
    branchR.rotateZ(-0.35);
    branchR.translate(trunkData2.topPos.x + 0.5, trunkData2.topPos.y + 0.6, trunkData2.topPos.z);
    oakParts2.push(this.preparePart(branchR, new THREE.Color(0x4a321a)));

    const fol2A = new THREE.IcosahedronGeometry(1.8, 1);
    fol2A.translate(trunkData2.topPos.x - 1.0, trunkData2.topPos.y + 1.8, trunkData2.topPos.z);
    oakParts2.push(this.preparePart(fol2A, new THREE.Color(0x34d399)));

    const fol2B = new THREE.IcosahedronGeometry(1.8, 1);
    fol2B.translate(trunkData2.topPos.x + 1.0, trunkData2.topPos.y + 1.8, trunkData2.topPos.z);
    oakParts2.push(this.preparePart(fol2B, new THREE.Color(0x22c55e)));

    const fol2C = new THREE.IcosahedronGeometry(1.6, 1);
    fol2C.translate(trunkData2.topPos.x, trunkData2.topPos.y + 2.5, trunkData2.topPos.z + 0.4);
    oakParts2.push(this.preparePart(fol2C, new THREE.Color(0x16a34a)));
    this.geometries.set('oak_tree_2', this.mergeGeometries(oakParts2));

    // Oak Variant 3: Strongly Curved Forest Oak
    const oakParts3: THREE.BufferGeometry[] = [];
    const trunkData3 = this.createCurvedTrunkGeometry(0.52, 0.32, 4.0, 0.65, -0.40, 4);
    oakParts3.push(this.preparePart(trunkData3.geometry, new THREE.Color(0x3e2723)));

    const fol3A = new THREE.IcosahedronGeometry(2.3, 1);
    fol3A.translate(trunkData3.topPos.x - 0.3, trunkData3.topPos.y + 0.8, trunkData3.topPos.z);
    oakParts3.push(this.preparePart(fol3A, new THREE.Color(0x84cc16)));

    const fol3B = new THREE.IcosahedronGeometry(1.4, 1);
    fol3B.translate(trunkData3.topPos.x + 1.1, trunkData3.topPos.y + 0.4, trunkData3.topPos.z - 0.4);
    oakParts3.push(this.preparePart(fol3B, new THREE.Color(0xa3e635)));

    const fol3C = new THREE.IcosahedronGeometry(1.2, 1);
    fol3C.translate(trunkData3.topPos.x - 1.1, trunkData3.topPos.y + 0.2, trunkData3.topPos.z + 0.5);
    oakParts3.push(this.preparePart(fol3C, new THREE.Color(0x15803d)));
    this.geometries.set('oak_tree_3', this.mergeGeometries(oakParts3));

    // Legacy Oak Alias
    this.geometries.set('oak_tree', this.geometries.get('oak_tree_1')!);

    // --- PINE TREE VARIATIONS WITH CURVED TRUNKS ---
    // Pine Variant 1: Curved Base Pine
    const pineParts1: THREE.BufferGeometry[] = [];
    const pineTrunk1 = this.createCurvedTrunkGeometry(0.45, 0.25, 4.5, 0.35, -0.20, 4);
    pineParts1.push(this.preparePart(pineTrunk1.geometry, new THREE.Color(0x4a321a)));

    for (let i = 0; i < 4; i++) {
      const cone = new THREE.ConeGeometry(2.4 - i * 0.5, 2.2, 7);
      cone.translate(pineTrunk1.topPos.x, pineTrunk1.topPos.y - 1.2 + i * 1.2, pineTrunk1.topPos.z);
      pineParts1.push(this.preparePart(cone, new THREE.Color(i % 2 === 0 ? 0x1e8449 : 0x145a32)));
    }
    this.geometries.set('pine_tree_1', this.mergeGeometries(pineParts1));

    // Pine Variant 2: Tall Alpine Curved Spruce
    const pineParts2: THREE.BufferGeometry[] = [];
    const pineTrunk2 = this.createCurvedTrunkGeometry(0.40, 0.20, 5.8, -0.40, 0.30, 5);
    pineParts2.push(this.preparePart(pineTrunk2.geometry, new THREE.Color(0x3e2723)));

    for (let i = 0; i < 5; i++) {
      const cone = new THREE.ConeGeometry(1.8 - i * 0.3, 1.8, 6);
      cone.translate(pineTrunk2.topPos.x, pineTrunk2.topPos.y - 2.5 + i * 1.1, pineTrunk2.topPos.z);
      pineParts2.push(this.preparePart(cone, new THREE.Color(0x064e3b)));
    }
    this.geometries.set('pine_tree_2', this.mergeGeometries(pineParts2));

    // Pine Variant 3: Bushy Cedar Spruce with Curved Base
    const pineParts3: THREE.BufferGeometry[] = [];
    const pineTrunk3 = this.createCurvedTrunkGeometry(0.48, 0.28, 3.8, 0.30, 0.30, 3);
    pineParts3.push(this.preparePart(pineTrunk3.geometry, new THREE.Color(0x4a321a)));

    for (let i = 0; i < 3; i++) {
      const cone = new THREE.ConeGeometry(2.8 - i * 0.7, 2.6, 8);
      cone.translate(pineTrunk3.topPos.x, pineTrunk3.topPos.y - 1.0 + i * 1.4, pineTrunk3.topPos.z);
      pineParts3.push(this.preparePart(cone, new THREE.Color(0x047857)));
    }
    this.geometries.set('pine_tree_3', this.mergeGeometries(pineParts3));

    // Legacy Pine Alias
    this.geometries.set('pine_tree', this.geometries.get('pine_tree_1')!);

    // --- PALM TREE VARIATIONS WITH CURVED TRUNKS ---
    // Palm Variant 1: Curved Coast Palm
    const palmParts1: THREE.BufferGeometry[] = [];
    const palmTrunk1 = this.createCurvedTrunkGeometry(0.38, 0.22, 5.2, -0.70, 0.35, 5);
    palmParts1.push(this.preparePart(palmTrunk1.geometry, new THREE.Color(0x8b5a2b)));

    const crown1 = new THREE.ConeGeometry(3.0, 1.3, 7);
    crown1.rotateX(Math.PI);
    crown1.translate(palmTrunk1.topPos.x, palmTrunk1.topPos.y, palmTrunk1.topPos.z);
    palmParts1.push(this.preparePart(crown1, new THREE.Color(0x229954)));
    this.geometries.set('palm_tree_1', this.mergeGeometries(palmParts1));

    // Palm Variant 2: Curved Twin-Crown Palm
    const palmParts2: THREE.BufferGeometry[] = [];
    const palmTrunk2 = this.createCurvedTrunkGeometry(0.40, 0.24, 6.0, 0.60, -0.50, 5);
    palmParts2.push(this.preparePart(palmTrunk2.geometry, new THREE.Color(0x78350f)));

    const crown2A = new THREE.ConeGeometry(2.8, 1.2, 7);
    crown2A.rotateX(Math.PI);
    crown2A.translate(palmTrunk2.topPos.x, palmTrunk2.topPos.y, palmTrunk2.topPos.z);
    palmParts2.push(this.preparePart(crown2A, new THREE.Color(0x15803d)));

    const crown2B = new THREE.ConeGeometry(2.2, 1.0, 7);
    crown2B.rotateX(Math.PI);
    crown2B.translate(palmTrunk2.topPos.x + 0.5, palmTrunk2.topPos.y - 0.3, palmTrunk2.topPos.z + 0.3);
    palmParts2.push(this.preparePart(crown2B, new THREE.Color(0x16a34a)));
    this.geometries.set('palm_tree_2', this.mergeGeometries(palmParts2));

    // Legacy Palm Alias
    this.geometries.set('palm_tree', this.geometries.get('palm_tree_1')!);

    // --- CACTUS VARIATIONS WITH MULTIPLE ARMS, FORKS, AND FLOWERS ---
    // Cactus Variant 1: Classic Saguaro with 2 Offset Curved Arms
    const cParts1: THREE.BufferGeometry[] = [];
    const cStem1 = new THREE.CylinderGeometry(0.32, 0.32, 4.0, 7);
    cStem1.translate(0, 2.0, 0);
    cParts1.push(this.preparePart(cStem1, new THREE.Color(0x27ae60)));

    // Right arm (elbow out, then turns up)
    const armR1_horiz = new THREE.CylinderGeometry(0.22, 0.22, 0.9, 7);
    armR1_horiz.rotateZ(-Math.PI / 2);
    armR1_horiz.translate(0.45, 2.2, 0);
    cParts1.push(this.preparePart(armR1_horiz, new THREE.Color(0x2ecc71)));

    const armR1_vert = new THREE.CylinderGeometry(0.20, 0.20, 1.4, 7);
    armR1_vert.translate(0.9, 2.9, 0);
    cParts1.push(this.preparePart(armR1_vert, new THREE.Color(0x2ecc71)));

    // Left arm (lower height)
    const armL1_horiz = new THREE.CylinderGeometry(0.20, 0.20, 0.8, 7);
    armL1_horiz.rotateZ(Math.PI / 2);
    armL1_horiz.translate(-0.4, 1.6, 0.1);
    cParts1.push(this.preparePart(armL1_horiz, new THREE.Color(0x27ae60)));

    const armL1_vert = new THREE.CylinderGeometry(0.18, 0.18, 1.2, 7);
    armL1_vert.translate(-0.8, 2.2, 0.1);
    cParts1.push(this.preparePart(armL1_vert, new THREE.Color(0x27ae60)));
    this.geometries.set('cactus_1', this.mergeGeometries(cParts1));

    // Cactus Variant 2: Organ Pipe Multi-Stem Fan Cluster
    const cParts2: THREE.BufferGeometry[] = [];
    const angles2 = [0, 1.2, 2.4, 3.8, 5.1];
    const heights2 = [4.2, 3.5, 3.8, 2.8, 3.2];
    for (let i = 0; i < 5; i++) {
      const a = angles2[i];
      const h = heights2[i];
      const r = 0.22 - i * 0.015;
      const stem = new THREE.CylinderGeometry(r, r * 1.1, h, 7);
      stem.rotateZ((i % 2 === 0 ? 0.08 : -0.08));
      stem.rotateY(a);
      const offsetX = Math.sin(a) * 0.35;
      const offsetZ = Math.cos(a) * 0.35;
      stem.translate(offsetX, h / 2, offsetZ);
      cParts2.push(this.preparePart(stem, new THREE.Color(i % 2 === 0 ? 0x229954 : 0x27ae60)));
    }
    this.geometries.set('cactus_2', this.mergeGeometries(cParts2));

    // Cactus Variant 3: Multi-Forked Candelabra Cactus
    const cParts3: THREE.BufferGeometry[] = [];
    const cStem3 = new THREE.CylinderGeometry(0.35, 0.38, 2.0, 7);
    cStem3.translate(0, 1.0, 0);
    cParts3.push(this.preparePart(cStem3, new THREE.Color(0x1e8449)));

    // Primary left fork
    const forkL = new THREE.CylinderGeometry(0.25, 0.28, 1.2, 7);
    forkL.rotateZ(0.45);
    forkL.translate(-0.4, 2.2, 0);
    cParts3.push(this.preparePart(forkL, new THREE.Color(0x27ae60)));

    const subL1 = new THREE.CylinderGeometry(0.18, 0.20, 1.6, 7);
    subL1.translate(-0.8, 3.2, 0.2);
    cParts3.push(this.preparePart(subL1, new THREE.Color(0x2ecc71)));

    const subL2 = new THREE.CylinderGeometry(0.17, 0.19, 1.3, 7);
    subL2.translate(-0.2, 3.0, -0.2);
    cParts3.push(this.preparePart(subL2, new THREE.Color(0x2ecc71)));

    // Primary right fork
    const forkR = new THREE.CylinderGeometry(0.25, 0.28, 1.2, 7);
    forkR.rotateZ(-0.45);
    forkR.translate(0.4, 2.2, 0);
    cParts3.push(this.preparePart(forkR, new THREE.Color(0x27ae60)));

    const subR1 = new THREE.CylinderGeometry(0.18, 0.20, 1.8, 7);
    subR1.translate(0.8, 3.3, 0.1);
    cParts3.push(this.preparePart(subR1, new THREE.Color(0x2ecc71)));
    this.geometries.set('cactus_3', this.mergeGeometries(cParts3));

    // Cactus Variant 4: Flowering Saguaro Cactus
    const cParts4: THREE.BufferGeometry[] = [];
    const cStem4 = new THREE.CylinderGeometry(0.30, 0.32, 4.2, 7);
    cStem4.translate(0, 2.1, 0);
    cParts4.push(this.preparePart(cStem4, new THREE.Color(0x27ae60)));

    // Top Pink Flower on Main Stem
    const flowerCenter = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 6);
    flowerCenter.translate(0, 4.25, 0);
    cParts4.push(this.preparePart(flowerCenter, new THREE.Color(0xf1c40f)));

    for (let f = 0; f < 6; f++) {
      const fa = (f / 6) * Math.PI * 2;
      const petal = new THREE.ConeGeometry(0.08, 0.22, 4);
      petal.rotateX(Math.PI / 2.5);
      petal.rotateY(fa);
      petal.translate(Math.sin(fa) * 0.15, 4.26, Math.cos(fa) * 0.15);
      cParts4.push(this.preparePart(petal, new THREE.Color(0xe91e63)));
    }

    // Right Arm with Flower
    const armR4_horiz = new THREE.CylinderGeometry(0.20, 0.20, 0.8, 7);
    armR4_horiz.rotateZ(-Math.PI / 2);
    armR4_horiz.translate(0.4, 2.4, 0);
    cParts4.push(this.preparePart(armR4_horiz, new THREE.Color(0x2ecc71)));

    const armR4_vert = new THREE.CylinderGeometry(0.18, 0.18, 1.5, 7);
    armR4_vert.translate(0.8, 3.1, 0);
    cParts4.push(this.preparePart(armR4_vert, new THREE.Color(0x2ecc71)));

    const armFlower = new THREE.ConeGeometry(0.14, 0.15, 5);
    armFlower.translate(0.8, 3.9, 0);
    cParts4.push(this.preparePart(armFlower, new THREE.Color(0xf39c12)));

    this.geometries.set('cactus_4', this.mergeGeometries(cParts4));

    // Default Cactus Aliases
    this.geometries.set('cactus', this.geometries.get('cactus_1')!);

    // --- IRREGULAR CRAGGY ROCK GEOMETRIES (No spheres / No balls!) ---
    // Rock 1: Jagged Angular Crag
    const rGeo1 = this.createIrregularRockGeometry(new THREE.Vector3(1.3, 0.95, 1.15), 0.26, 12.3);
    this.geometries.set('rock_1', this.preparePart(rGeo1, new THREE.Color(0x7f8c8d)));

    // Rock 2: Flat Angular Slate Boulder
    const rGeo2 = this.createIrregularRockGeometry(new THREE.Vector3(1.7, 0.55, 1.35), 0.20, 45.1);
    this.geometries.set('rock_2', this.preparePart(rGeo2, new THREE.Color(0x6c7a89)));

    // Rock 3: Multi-Block Angular Boulder Cluster
    const rock3Parts: THREE.BufferGeometry[] = [];
    const rGeo3A = this.createIrregularRockGeometry(new THREE.Vector3(1.1, 0.8, 1.0), 0.22, 88.4);
    rGeo3A.translate(-0.4, 0, 0.2);
    rock3Parts.push(rGeo3A);

    const rGeo3B = this.createIrregularRockGeometry(new THREE.Vector3(0.8, 0.6, 0.7), 0.18, 99.2);
    rGeo3B.translate(0.5, 0, -0.3);
    rock3Parts.push(rGeo3B);
    this.geometries.set('rock_3', this.preparePart(this.mergeGeometries(rock3Parts), new THREE.Color(0x95a5a6)));

    // Rock 4: Tall Sharp Mountain Spire Stone
    const rGeo4 = this.createIrregularRockGeometry(new THREE.Vector3(0.85, 1.6, 0.90), 0.32, 142.7);
    this.geometries.set('rock_4', this.preparePart(rGeo4, new THREE.Color(0x576574)));

    // Default rock alias
    this.geometries.set('rock', this.geometries.get('rock_1')!);

    // --- ORGANIC WILDFLOWERS (Red Poppy, Yellow Daisy, Blue Cornflower) ---
    // 1. Red Wild Poppy / Rose
    const redPoppy = this.createOrganicFlowerGeometry(new THREE.Color(0xef4444), new THREE.Color(0x1f2937), 5, 0.24);
    this.geometries.set('flower', redPoppy);

    // 2. Yellow Daisy / Dandelion
    const yellowDaisy = this.createOrganicFlowerGeometry(new THREE.Color(0xfacc15), new THREE.Color(0xd97706), 6, 0.20);
    this.geometries.set('flower_yellow', yellowDaisy);

    // 3. Blue Cornflower / Lavender
    const blueFlower = this.createOrganicFlowerGeometry(new THREE.Color(0x3b82f6), new THREE.Color(0xfef08a), 5, 0.22);
    this.geometries.set('flower_blue', blueFlower);

    // Build Crystal
    const crystalGeo = new THREE.OctahedronGeometry(1.2, 0);
    this.geometries.set('crystal', this.preparePart(crystalGeo, new THREE.Color(0x5dade2)));

    // Build 2D Short Lawn Grass Geometry
    const shortGrassGeo = this.createGrassBladeTuft(5, 0.38, 0.08, 0.08);
    this.geometries.set('short_grass', shortGrassGeo);

    // Build 2D Tall Wild Grass Geometry
    const tallGrassGeo = this.createGrassBladeTuft(7, 0.72, 0.09, 0.16);
    this.geometries.set('tall_grass', tallGrassGeo);
    this.geometries.set('grass', tallGrassGeo);

    // Build 2D Clover / Flowering Grass Geometry
    const cloverGrassGeo = this.createGrassBladeTuft(6, 0.50, 0.10, 0.12);
    this.geometries.set('clover_grass', cloverGrassGeo);

    // Build Bush
    const bushParts: THREE.BufferGeometry[] = [];
    const bushStem = new THREE.CylinderGeometry(0.1, 0.15, 0.5, 6);
    bushStem.translate(0, 0.25, 0);
    bushParts.push(this.preparePart(bushStem, new THREE.Color(0x5a3d28)));
    const bMain = new THREE.IcosahedronGeometry(0.85, 1);
    bMain.translate(0, 0.95, 0);
    bushParts.push(this.preparePart(bMain, new THREE.Color(0x1e8449)));
    const bSide1 = new THREE.IcosahedronGeometry(0.65, 1);
    bSide1.translate(0.5, 0.85, 0.3);
    bushParts.push(this.preparePart(bSide1, new THREE.Color(0x2ecc71)));
    const bSide2 = new THREE.IcosahedronGeometry(0.6, 1);
    bSide2.translate(-0.45, 0.8, -0.35);
    bushParts.push(this.preparePart(bSide2, new THREE.Color(0x2ecc71)));
    this.geometries.set('bush', this.mergeGeometries(bushParts));

    // Build Fallen Log (Fallen Tree)
    const logParts: THREE.BufferGeometry[] = [];
    const mainLog = new THREE.CylinderGeometry(0.38, 0.42, 3.6, 8);
    mainLog.rotateZ(Math.PI / 2);
    mainLog.translate(0, 0.38, 0);
    logParts.push(this.preparePart(mainLog, new THREE.Color(0x4a321a)));
    const stub1 = new THREE.CylinderGeometry(0.12, 0.16, 0.8, 6);
    stub1.rotateX(Math.PI / 4);
    stub1.translate(-0.8, 0.6, 0.3);
    logParts.push(this.preparePart(stub1, new THREE.Color(0x3e2723)));
    const stub2 = new THREE.CylinderGeometry(0.1, 0.14, 0.7, 6);
    stub2.rotateZ(-Math.PI / 3);
    stub2.translate(0.9, 0.55, -0.2);
    logParts.push(this.preparePart(stub2, new THREE.Color(0x3e2723)));
    this.geometries.set('fallen_log', this.mergeGeometries(logParts));

    // Build Desert Dry Bush / Shrub (Brown Bush)
    const dbParts: THREE.BufferGeometry[] = [];
    const dbColors = [new THREE.Color(0x8d6e63), new THREE.Color(0x9e9e9e), new THREE.Color(0x795548), new THREE.Color(0x6d4c41)];
    for (let i = 0; i < 4; i++) {
      const dSphere = new THREE.DodecahedronGeometry(0.45 + (i % 2) * 0.2, 1);
      dSphere.scale(1.1 - i * 0.08, 0.75 + i * 0.1, 1.1 - i * 0.08);
      const angle = (i * Math.PI) / 2;
      dSphere.translate(Math.sin(angle) * 0.3, 0.45 + i * 0.2, Math.cos(angle) * 0.3);
      dbParts.push(this.preparePart(dSphere, dbColors[i]));
    }
    const dStem = new THREE.CylinderGeometry(0.08, 0.12, 0.6, 5);
    dStem.translate(0, 0.3, 0);
    dbParts.push(this.preparePart(dStem, new THREE.Color(0x4e342e)));
    this.geometries.set('desert_bush', this.mergeGeometries(dbParts));
  }

  private preparePart(geo: THREE.BufferGeometry, color: THREE.Color): THREE.BufferGeometry {
    const nonIndexed = geo.index ? geo.toNonIndexed() : geo.clone();
    nonIndexed.computeVertexNormals();
    this.colorizeGeometry(nonIndexed, color);
    return nonIndexed;
  }

  private colorizeGeometry(geo: THREE.BufferGeometry, color: THREE.Color) {
    const count = geo.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  private mergeGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
    if (geometries.length === 0) return new THREE.BufferGeometry();

    // Ensure all input geometries are unrolled into non-indexed buffer geometries first
    const nonIndexedGeoms = geometries.map((g) => (g.index ? g.toNonIndexed() : g));

    let totalVertices = 0;
    for (const g of nonIndexedGeoms) {
      totalVertices += g.attributes.position.count;
    }

    const positions = new Float32Array(totalVertices * 3);
    const normals = new Float32Array(totalVertices * 3);
    const colors = new Float32Array(totalVertices * 3);

    let offset = 0;
    for (const g of nonIndexedGeoms) {
      const pos = g.attributes.position;
      const norm = g.attributes.normal;
      const col = g.attributes.color;
      const count = pos.count;

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        const o3 = (offset + i) * 3;

        positions[o3] = pos.array[i3];
        positions[o3 + 1] = pos.array[i3 + 1];
        positions[o3 + 2] = pos.array[i3 + 2];

        if (norm) {
          normals[o3] = norm.array[i3];
          normals[o3 + 1] = norm.array[i3 + 1];
          normals[o3 + 2] = norm.array[i3 + 2];
        }

        if (col) {
          colors[o3] = col.array[i3];
          colors[o3 + 1] = col.array[i3 + 1];
          colors[o3 + 2] = col.array[i3 + 2];
        } else {
          colors[o3] = 1.0;
          colors[o3 + 1] = 1.0;
          colors[o3 + 2] = 1.0;
        }
      }
      offset += count;
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    merged.computeVertexNormals();

    return merged;
  }

  // Populate Chunk with vegetation instances
  public populateChunk(chunkX: number, chunkZ: number, group: THREE.Group) {
    const worldX0 = chunkX * CHUNK_SIZE;
    const worldZ0 = chunkZ * CHUNK_SIZE;
    const chunkKey = `${chunkX}_${chunkZ}`;

    // Reset colliders for this chunk
    const colliders: ObstacleCollider[] = [];

    // Track tree positions in this chunk so snow and beach biomes can place a few grass tufts around trees
    const treePositions: { x: number; z: number }[] = [];

    // Pseudo-random placement grid
    const step = 6 / this.densityMultiplier;

    // Instance count buckets
    const instancesByKey: Map<string, THREE.Matrix4[]> = new Map();

    for (let lx = 3; lx < CHUNK_SIZE - 3; lx += step) {
      for (let lz = 3; lz < CHUNK_SIZE - 3; lz += step) {
        // Jitter
        const jx = (Math.sin(worldX0 + lx * 17.1 + lz * 31.7) * 0.5 + 0.5) * (step * 0.8);
        const jz = (Math.cos(worldZ0 + lx * 13.3 + lz * 29.1) * 0.5 + 0.5) * (step * 0.8);

        const wx = worldX0 + lx + jx;
        const wz = worldZ0 + lz + jz;

        const wy = this.terrain.getHeight(wx, wz);
        if (wy < WATER_LEVEL + 0.8) continue; // Skip underwater or tide line

        const biome = this.terrain.getBiome(wx, wz);
        let objectType: string | null = null;
        const rand = Math.abs(Math.sin(wx * 12.9898 + wz * 78.233) * 43758.5453) % 1;

        // Choose vegetation based on biome probabilities & select tree variant
        if (biome === 'forest') {
          if (rand < 0.28) {
            const v = (wx + wz) % 3;
            objectType = v < 1 ? 'oak_tree_1' : v < 2 ? 'oak_tree_2' : 'oak_tree_3';
          } else if (rand < 0.48) {
            const v = (wx + wz) % 3;
            objectType = v < 1 ? 'pine_tree_1' : v < 2 ? 'pine_tree_2' : 'pine_tree_3';
          } else if (rand < 0.65) objectType = 'bush';
          else if (rand < 0.82) objectType = 'grass';
          else if (rand < 0.90) objectType = 'fallen_log';
          else if (rand < 0.96) objectType = 'rock';
          else {
            const fv = (wx + wz) % 3;
            objectType = fv < 1 ? 'flower' : fv < 2 ? 'flower_yellow' : 'flower_blue';
          }
        } else if (biome === 'plains') {
          if (rand < 0.38) objectType = 'grass';
          else if (rand < 0.54) {
            const fv = (wx + wz) % 3;
            objectType = fv < 1 ? 'flower' : fv < 2 ? 'flower_yellow' : 'flower_blue';
          } else if (rand < 0.70) objectType = 'bush';
          else if (rand < 0.82) {
            const v = (wx + wz) % 3;
            objectType = v < 1 ? 'oak_tree_1' : v < 2 ? 'oak_tree_2' : 'oak_tree_3';
          } else if (rand < 0.92) objectType = 'fallen_log';
          else objectType = 'rock';
        } else if (biome === 'desert') {
          if (rand < 0.28) {
            const cv = Math.floor(Math.abs(Math.sin(wx * 4.3 + wz * 9.1)) * 100) % 4;
            objectType = cv === 0 ? 'cactus_1' : cv === 1 ? 'cactus_2' : cv === 2 ? 'cactus_3' : 'cactus_4';
          } else if (rand < 0.58) objectType = 'desert_bush';
          else objectType = 'rock';
        } else if (biome === 'alpine') {
          if (rand < 0.30) {
            const v = (wx + wz) % 3;
            objectType = v < 1 ? 'pine_tree_1' : v < 2 ? 'pine_tree_2' : 'pine_tree_3';
          } else if (rand < 0.50) objectType = 'bush';
          else if (rand < 0.72) objectType = 'grass';
          else objectType = 'rock';
        } else if (biome === 'snow') {
          if (rand < 0.22) {
            const v = (wx + wz) % 3;
            objectType = v < 1 ? 'pine_tree_1' : v < 2 ? 'pine_tree_2' : 'pine_tree_3';
          } else if (rand < 0.38) objectType = 'crystal';
          else if (rand < 0.58) objectType = 'bush';
          else objectType = 'rock';
        } else if (biome === 'beach') {
          if (rand < 0.22) {
            objectType = (wx + wz) % 2 === 0 ? 'palm_tree_1' : 'palm_tree_2';
          } else if (rand < 0.42) objectType = 'rock';
        }

        // Randomize among craggy rock variants
        if (objectType === 'rock') {
          const rv = Math.floor(Math.abs(Math.sin(wx * 3.1 + wz * 7.7)) * 100) % 4;
          objectType = rv === 0 ? 'rock_1' : rv === 1 ? 'rock_2' : rv === 2 ? 'rock_3' : 'rock_4';
        }

        if (objectType && this.geometries.has(objectType)) {
          const isTree = objectType.startsWith('oak_tree') || objectType.startsWith('pine_tree') || objectType.startsWith('palm_tree');
          if (isTree) {
            treePositions.push({ x: wx, z: wz });
          }

          // Compute terrain slope around (wx, wz) to tilt/bend trees on slopes
          const sampleDist = 0.8;
          const hL = this.terrain.getHeight(wx - sampleDist, wz);
          const hR = this.terrain.getHeight(wx + sampleDist, wz);
          const hD = this.terrain.getHeight(wx, wz - sampleDist);
          const hU = this.terrain.getHeight(wx, wz + sampleDist);

          const slopeX = (hL - hR) / (sampleDist * 2);
          const slopeZ = (hD - hU) / (sampleDist * 2);
          const steepness = Math.sqrt(slopeX * slopeX + slopeZ * slopeZ);

          let rotEuler = new THREE.Euler(0, rand * Math.PI * 2, 0);

          // If on a slope, tilt tree trunk outwards from the hill slope!
          if (isTree && steepness > 0.12) {
            const tiltFactor = Math.min(0.52, steepness * 0.40);
            const tiltAngleX = slopeZ * tiltFactor;
            const tiltAngleZ = -slopeX * tiltFactor;
            rotEuler = new THREE.Euler(tiltAngleX, rand * Math.PI * 2, tiltAngleZ, 'YXZ');
          }

          // Random non-uniform scale for height and width variation
          const scaleY = 0.75 + rand * 0.50; // Height variation
          const scaleXZ = 0.80 + ((rand * 17) % 1) * 0.45; // Width variation
          const scl = new THREE.Vector3(scaleXZ, scaleY, scaleXZ);

          const matrix = new THREE.Matrix4();
          const pos = new THREE.Vector3(wx, wy, wz);
          matrix.compose(pos, new THREE.Quaternion().setFromEuler(rotEuler), scl);

          if (!instancesByKey.has(objectType)) {
            instancesByKey.set(objectType, []);
          }
          instancesByKey.get(objectType)!.push(matrix);

          // Register Physical Obstacle Collider for Player Collision
          let colRadius = 0;
          if (isTree) colRadius = 0.65 * scaleXZ;
          else if (objectType.startsWith('rock')) colRadius = 1.0 * scaleXZ;
          else if (objectType === 'cactus') colRadius = 0.5 * scaleXZ;
          else if (objectType === 'crystal') colRadius = 0.7 * scaleXZ;
          else if (objectType === 'fallen_log') colRadius = 1.1 * scaleXZ;
          else if (objectType === 'bush' || objectType === 'desert_bush') colRadius = 0.55 * scaleXZ;

          if (colRadius > 0) {
            colliders.push({ x: wx, z: wz, radius: colRadius, type: objectType });
          }
        }
      }
    }

    // Add User-Placed Objects from Modifications
    const mods = this.terrain.getModifications();
    for (const mod of mods) {
      if (mod.type === 'place_object' && mod.objectType) {
        if (
          mod.x >= worldX0 &&
          mod.x < worldX0 + CHUNK_SIZE &&
          mod.z >= worldZ0 &&
          mod.z < worldZ0 + CHUNK_SIZE
        ) {
          const modType = mod.objectType;
          if (modType === 'oak_tree' || modType === 'pine_tree' || modType === 'palm_tree') {
            treePositions.push({ x: mod.x, z: mod.z });
          }

          const wy = this.terrain.getHeight(mod.x, mod.z);
          const matrix = new THREE.Matrix4();
          const pos = new THREE.Vector3(mod.x, wy, mod.z);
          const rot = new THREE.Euler(0, (mod.timestamp % 360) * (Math.PI / 180), 0);
          const scale = 1.0;
          const scl = new THREE.Vector3(scale, scale, scale);

          matrix.compose(pos, new THREE.Quaternion().setFromEuler(rot), scl);

          if (!instancesByKey.has(modType)) {
            instancesByKey.set(modType, []);
          }
          instancesByKey.get(modType)!.push(matrix);

          colliders.push({ x: mod.x, z: mod.z, radius: 0.7, type: modType });
        }
      }
    }

    // Save Chunk Colliders
    this.chunkColliders.set(chunkKey, colliders);

    // 1. Interactive Grass Data Storage
    const grassDataByKey: Map<string, { matrices: THREE.Matrix4[]; colors: THREE.Color[] }> = new Map([
      ['short_grass', { matrices: [], colors: [] }],
      ['tall_grass', { matrices: [], colors: [] }],
      ['clover_grass', { matrices: [], colors: [] }],
    ]);

    // NATURAL ORGANIC GRASS COVERAGE PASS
    const lawnStep = 0.90 / Math.sqrt(this.densityMultiplier);

    for (let lx = 0.4; lx < CHUNK_SIZE; lx += lawnStep) {
      for (let lz = 0.4; lz < CHUNK_SIZE; lz += lawnStep) {
        const jx = Math.sin(worldX0 * 0.2 + lx * 15.7 + lz * 23.1) * (lawnStep * 0.55);
        const jz = Math.cos(worldZ0 * 0.2 + lx * 27.3 + lz * 13.9) * (lawnStep * 0.55);

        const wx = worldX0 + lx + jx;
        const wz = worldZ0 + lz + jz;

        const wy = this.terrain.getHeight(wx, wz);
        if (wy < WATER_LEVEL + 0.35) continue;

        const biome = this.terrain.getBiome(wx, wz);
        if (biome === 'desert') continue;

        const rand = Math.abs(Math.sin(wx * 17.853 + wz * 41.127) * 12421.123) % 1;

        if (biome === 'snow' || biome === 'beach') {
          let nearTree = false;
          for (let i = 0; i < treePositions.length; i++) {
            const dx = wx - treePositions[i].x;
            const dz = wz - treePositions[i].z;
            if (dx * dx + dz * dz <= 12.2) {
              nearTree = true;
              break;
            }
          }
          if (!nearTree) continue;
          if (rand > 0.35) continue;
        }

        let targetKey = 'short_grass';
        if (rand > 0.82) {
          targetKey = 'tall_grass';
        } else if (rand > 0.72) {
          targetKey = 'clover_grass';
        }

        const matrix = new THREE.Matrix4();
        const pos = new THREE.Vector3(wx, wy, wz);
        const pitch = (rand - 0.5) * 0.16;
        const roll = (Math.sin(wx + wz) - 0.5) * 0.16;
        const rot = new THREE.Euler(pitch, rand * Math.PI * 2, roll);
        const scale = 0.80 + rand * 0.45;
        matrix.compose(pos, new THREE.Quaternion().setFromEuler(rot), new THREE.Vector3(scale, scale, scale));

        grassDataByKey.get(targetKey)!.matrices.push(matrix);
        grassDataByKey.get(targetKey)!.colors.push(this.getGrassColorForBiome(biome, wy, rand));
      }
    }

    // 3. Include user-placed grass modifications
    ['grass', 'short_grass', 'tall_grass', 'clover_grass'].forEach(key => {
      if (instancesByKey.has(key)) {
        const matrices = instancesByKey.get(key)!;
        const targetKey = (key === 'grass' || !grassDataByKey.has(key)) ? 'tall_grass' : key;
        const gData = grassDataByKey.get(targetKey)!;

        for (const mat of matrices) {
          const pos = new THREE.Vector3();
          pos.setFromMatrixPosition(mat);
          const biome = this.terrain.getBiome(pos.x, pos.z);
          const rand = Math.abs(Math.sin(pos.x * 12.3 + pos.z * 45.6) * 1000) % 1;

          gData.matrices.push(mat);
          gData.colors.push(this.getGrassColorForBiome(biome, pos.y, rand));
        }
        instancesByKey.delete(key);
      }
    });

    // 4. Instantiate 2D Interactive Grass Meshes
    const grassGroup = new THREE.Group();
    grassGroup.name = 'grass_group';

    grassDataByKey.forEach((gData, key) => {
      const geo = this.geometries.get(key);
      if (geo && gData.matrices.length > 0) {
        const grassMesh = new THREE.InstancedMesh(geo, this.grassMaterial, gData.matrices.length);
        grassMesh.castShadow = true;
        grassMesh.receiveShadow = true;

        for (let i = 0; i < gData.matrices.length; i++) {
          grassMesh.setMatrixAt(i, gData.matrices[i]);
          grassMesh.setColorAt(i, gData.colors[i]);
        }
        grassMesh.instanceMatrix.needsUpdate = true;
        if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
        grassGroup.add(grassMesh);
      }
    });
    group.add(grassGroup);

    // 5. Create standard InstancedMeshes for trees, rocks, bushes, etc.
    const standardMaterial = new THREE.MeshLambertMaterial({
      vertexColors: true,
      flatShading: true,
      side: THREE.DoubleSide,
      shadowSide: THREE.DoubleSide,
    });
    instancesByKey.forEach((matrices, key) => {
      const geo = this.geometries.get(key);
      if (!geo) return;

      const instMesh = new THREE.InstancedMesh(geo, standardMaterial, matrices.length);
      instMesh.castShadow = true;
      instMesh.receiveShadow = true;

      for (let i = 0; i < matrices.length; i++) {
        instMesh.setMatrixAt(i, matrices[i]);
      }
      instMesh.instanceMatrix.needsUpdate = true;
      group.add(instMesh);
    });
  }
}
