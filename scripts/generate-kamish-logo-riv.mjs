import fs from "node:fs";
import path from "node:path";
import { RiveFile, hex, rgba, PropertyKey } from "@stevysmith/rive-generator";
import {
  RIVE_FINGERPRINT,
  MAJOR_VERSION,
  MINOR_VERSION,
  FieldType,
  PropertyFieldType,
  ObjectType,
} from "../node_modules/@stevysmith/rive-generator/dist/core-types.js";
import { BinaryWriter } from "../node_modules/@stevysmith/rive-generator/dist/binary-writer.js";

/**
 * Exports a RiveFile with exact artboard-relative `parentId` and `objectId`
 * indices so `@rive-app/canvas` / WASM loads multi-shape artboards cleanly.
 */
function exportArtboardRelativeRiv(riv) {
  const writer = new BinaryWriter();
  for (const char of RIVE_FINGERPRINT) {
    writer.writeByte(char.charCodeAt(0));
  }
  writer.writeVarUint(MAJOR_VERSION);
  writer.writeVarUint(MINOR_VERSION);
  writer.writeVarUint(0); // fileId
  writer.writeVarUint(160);
  writer.writeVarUint(0);
  writer.writeUint32(0);

  let artboardIdx = -1;
  for (let i = 0; i < riv.objects.length; i++) {
    const o = riv.objects[i];
    if (o.type === ObjectType.Artboard) {
      artboardIdx = i;
    }
    writer.writeVarUint(o.type);
    const nameP = o.properties.find((p) => p.key === PropertyKey.name);
    if (nameP) {
      // AnimationBase::name uses property key 55; ComponentBase::name uses key 4.
      writer.writeVarUint(o.type === ObjectType.LinearAnimation ? 55 : PropertyKey.name);
      writer.writeString(String(nameP.value));
    }
    if (o.absoluteParentId !== undefined) {
      writer.writeVarUint(PropertyKey.parentId);
      writer.writeVarUint(o.absoluteParentId - artboardIdx);
    }
    for (const p of o.properties) {
      if (p.key === PropertyKey.name) continue;
      let val = p.value;
      if (p.key === PropertyKey.objectId) {
        val = Number(p.value) - artboardIdx;
      }
      writer.writeVarUint(p.key);
      const ft = PropertyFieldType[p.key] ?? FieldType.Float;
      if (ft === FieldType.VarUint) {
        writer.writeVarUint(typeof val === "boolean" ? (val ? 1 : 0) : Number(val));
      } else if (ft === FieldType.String) {
        writer.writeString(String(val));
      } else if (ft === FieldType.Float) {
        writer.writeFloat(Number(val));
      } else if (ft === FieldType.Color) {
        writer.writeColor(Number(val));
      }
    }
    writer.writeVarUint(0);
  }
  return writer.toUint8Array();
}

const outDir = path.resolve(process.cwd(), "public/rive");
fs.mkdirSync(outDir, { recursive: true });

const riv = new RiveFile();
const artboard = riv.addArtboard({
  name: "KamishLogo",
  width: 128,
  height: 128,
});

// 1. Base claymorphic rounded badge
const baseShape = riv.addShape(artboard, { name: "BaseTile", x: 64, y: 64 });
riv.addRectangle(baseShape, { width: 114, height: 114, cornerRadius: 30 });
const baseFill = riv.addFill(baseShape);
const grad = riv.addLinearGradient(baseFill, {
  startX: -52,
  startY: -52,
  endX: 52,
  endY: 52,
});
riv.addGradientStop(grad, { position: 0, color: hex("#6366f1") });
riv.addGradientStop(grad, { position: 1, color: hex("#312e81") });

const rimStroke = riv.addStroke(baseShape, { thickness: 3, cap: 1, join: 1 });
riv.addSolidColor(rimStroke, rgba(255, 255, 255, 78));

// 2. Breathing soft core ring
const haloShape = riv.addShape(artboard, { name: "PulseRing", x: 64, y: 64 });
riv.addEllipse(haloShape, { width: 78, height: 78 });
const haloStroke = riv.addStroke(haloShape, { thickness: 2.5, cap: 1, join: 1 });
riv.addSolidColor(haloStroke, rgba(163, 230, 53, 145));

// 3. Orbiting precision spark dot
const orbitNode = riv.addNode(artboard, { name: "OrbitPivot", x: 64, y: 64 });
const sparkShape = riv.addShape(orbitNode, { name: "SparkBeacon", x: 39, y: 0 });
riv.addEllipse(sparkShape, { width: 10, height: 10 });
const sparkFill = riv.addFill(sparkShape);
riv.addSolidColor(sparkFill, hex("#a3e635"));

// 4. Geometric "K" emblem (vertical stem + crisp angled chevron)
const kStem = riv.addShape(artboard, { name: "KStem", x: 64, y: 64 });
riv.addRectangle(kStem, { x: -17, y: 0, width: 11, height: 60, cornerRadius: 5 });
const kStemFill = riv.addFill(kStem);
riv.addSolidColor(kStemFill, hex("#ffffff"));

const kChevron = riv.addShape(artboard, { name: "KChevron", x: 64, y: 64 });
const chevronPath = riv.addPointsPath(kChevron, { isClosed: true });
riv.addVertex(chevronPath, { x: -4, y: 0 });
riv.addVertex(chevronPath, { x: 16, y: -28 });
riv.addVertex(chevronPath, { x: 27, y: -28 });
riv.addVertex(chevronPath, { x: 8, y: 0 });
riv.addVertex(chevronPath, { x: 28, y: 28 });
riv.addVertex(chevronPath, { x: 16, y: 28 });
const chevronFill = riv.addFill(kChevron);
riv.addSolidColor(chevronFill, hex("#e0e7ff"));

// 5. Looping 60fps animation: gentle orbital sweep + subtle halo breath
const idleAnim = riv.addLinearAnimation(artboard, {
  name: "idle",
  fps: 60,
  duration: 180,
  loop: "loop",
});

const orbitKey = riv.addKeyedObject(idleAnim, orbitNode);
const rotProp = riv.addKeyedProperty(orbitKey, PropertyKey.rotation);
riv.addKeyFrameDouble(rotProp, { frame: 0, value: 0, interpolation: "linear" });
riv.addKeyFrameDouble(rotProp, { frame: 180, value: Math.PI * 2, interpolation: "linear" });

const haloKey = riv.addKeyedObject(idleAnim, haloShape);
for (const propKey of [PropertyKey.scaleX, PropertyKey.scaleY]) {
  const prop = riv.addKeyedProperty(haloKey, propKey);
  riv.addKeyFrameDouble(prop, { frame: 0, value: 0.94, interpolation: "linear" });
  riv.addKeyFrameDouble(prop, { frame: 90, value: 1.07, interpolation: "linear" });
  riv.addKeyFrameDouble(prop, { frame: 180, value: 0.94, interpolation: "linear" });
}

const kChevKey = riv.addKeyedObject(idleAnim, kChevron);
const kChevX = riv.addKeyedProperty(kChevKey, PropertyKey.x);
riv.addKeyFrameDouble(kChevX, { frame: 0, value: 64, interpolation: "linear" });
riv.addKeyFrameDouble(kChevX, { frame: 90, value: 66.5, interpolation: "linear" });
riv.addKeyFrameDouble(kChevX, { frame: 180, value: 64, interpolation: "linear" });

const bytes = exportArtboardRelativeRiv(riv);
fs.writeFileSync(path.join(outDir, "kamish-logo.riv"), bytes);
console.log("Generated public/rive/kamish-logo.riv:", bytes.byteLength, "bytes");
