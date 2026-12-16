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

// Draw foreground elements first? Wait: test KChevron closed + foreground ordering vs background transparency
// Test putting KStem / KChevron / Orbit / Pulse BEFORE BaseTile (Rive renders top/later hierarchy depending on stack)
// Wait: let's render BaseTile first with 0.55 alpha to verify draw order, OR swap order!
// Actually if BaseTile is at 0.35 alpha right now we verify instantaneously which shapes paint.
// Let's reorder: BaseTile FIRST vs LAST — wait, in Rive runtime, artboard drawables are pushed onto m_Drawables in component load order and drawn in reverse (last child = back, OR first child = front)!
// Wait: let's check by putting BaseTile LAST (after KStem, KChevron, OrbitPivot, PulseRing)!

// 1. Sculpted high-contrast "K" mark (crisp white stem + lime-to-cyan gradient chevron)
const kStem = riv.addShape(artboard, { name: "KStem", x: 64, y: 64 });
riv.addRectangle(kStem, { x: -17, y: 0, width: 13, height: 64, cornerRadius: 6 });
const kStemFill = riv.addFill(kStem);
riv.addSolidColor(kStemFill, hex("#ffffff"));

const kChevron = riv.addShape(artboard, { name: "KChevron", x: 64, y: 64 });
const chevronPath = riv.addPointsPath(kChevron, { closed: true });
riv.addVertex(chevronPath, { x: -4, y: 0 });
riv.addVertex(chevronPath, { x: 18, y: -32 });
riv.addVertex(chevronPath, { x: 31, y: -32 });
riv.addVertex(chevronPath, { x: 10, y: 0 });
riv.addVertex(chevronPath, { x: 32, y: 32 });
riv.addVertex(chevronPath, { x: 18, y: 32 });
const chevronFill = riv.addFill(kChevron);
const chevronGrad = riv.addLinearGradient(chevronFill, {
  startX: 0,
  startY: -32,
  endX: 30,
  endY: 32,
});
riv.addGradientStop(chevronGrad, { position: 0, color: hex("#a3e635") });
riv.addGradientStop(chevronGrad, { position: 1, color: hex("#22d3ee") });

// 2. Dual orbital precision beacons (lime + cyan)
const orbitNode = riv.addNode(artboard, { name: "OrbitPivot", x: 64, y: 64 });
const sparkPrimary = riv.addShape(orbitNode, { name: "SparkPrimary", x: 44, y: 0 });
riv.addEllipse(sparkPrimary, { width: 11, height: 11 });
const sparkPrimaryFill = riv.addFill(sparkPrimary);
riv.addSolidColor(sparkPrimaryFill, hex("#a3e635"));

const sparkSecondary = riv.addShape(orbitNode, { name: "SparkSecondary", x: -44, y: 0 });
riv.addEllipse(sparkSecondary, { width: 8, height: 8 });
const sparkSecondaryFill = riv.addFill(sparkSecondary);
riv.addSolidColor(sparkSecondaryFill, hex("#22d3ee"));

// 3. Subtle inner ring that pulses gently
const haloShape = riv.addShape(artboard, { name: "PulseRing", x: 64, y: 64 });
riv.addEllipse(haloShape, { width: 88, height: 88 });
const haloStroke = riv.addStroke(haloShape, { thickness: 2.5, cap: 1, join: 1 });
riv.addSolidColor(haloStroke, rgba(56, 189, 248, 120));

// 4. Deep obsidian/indigo squircle crest (last child = background layer in Rive draw stack)
const baseShape = riv.addShape(artboard, { name: "BaseTile", x: 64, y: 64 });
riv.addRectangle(baseShape, { width: 118, height: 118, cornerRadius: 34 });
const baseFill = riv.addFill(baseShape);
const baseGrad = riv.addLinearGradient(baseFill, {
  startX: -54,
  startY: -54,
  endX: 54,
  endY: 54,
});
riv.addGradientStop(baseGrad, { position: 0, color: hex("#1e1b4b") });
riv.addGradientStop(baseGrad, { position: 0.55, color: hex("#0f172a") });
riv.addGradientStop(baseGrad, { position: 1, color: hex("#090d16") });

const rimStroke = riv.addStroke(baseShape, { thickness: 3, cap: 1, join: 1 });
riv.addSolidColor(rimStroke, rgba(163, 230, 53, 145));

// 5. Looping 60fps animation: smooth orbital sweep + ring breath + dynamic chevron nudge
const idleAnim = riv.addLinearAnimation(artboard, {
  name: "idle",
  fps: 60,
  duration: 210,
  loop: "loop",
});

const orbitKey = riv.addKeyedObject(idleAnim, orbitNode);
const rotProp = riv.addKeyedProperty(orbitKey, PropertyKey.rotation);
riv.addKeyFrameDouble(rotProp, { frame: 0, value: 0, interpolation: "linear" });
riv.addKeyFrameDouble(rotProp, { frame: 210, value: Math.PI * 2, interpolation: "linear" });

const haloKey = riv.addKeyedObject(idleAnim, haloShape);
for (const propKey of [PropertyKey.scaleX, PropertyKey.scaleY]) {
  const prop = riv.addKeyedProperty(haloKey, propKey);
  riv.addKeyFrameDouble(prop, { frame: 0, value: 0.94, interpolation: "linear" });
  riv.addKeyFrameDouble(prop, { frame: 105, value: 1.07, interpolation: "linear" });
  riv.addKeyFrameDouble(prop, { frame: 210, value: 0.94, interpolation: "linear" });
}

const kChevKey = riv.addKeyedObject(idleAnim, kChevron);
const kChevX = riv.addKeyedProperty(kChevKey, PropertyKey.x);
riv.addKeyFrameDouble(kChevX, { frame: 0, value: 64, interpolation: "linear" });
riv.addKeyFrameDouble(kChevX, { frame: 105, value: 67, interpolation: "linear" });
riv.addKeyFrameDouble(kChevX, { frame: 210, value: 64, interpolation: "linear" });

const bytes = exportArtboardRelativeRiv(riv);
fs.writeFileSync(path.join(outDir, "kamish-logo.riv"), bytes);
console.log("Generated public/rive/kamish-logo.riv:", bytes.byteLength, "bytes");
