// Minimal writer for the Rive runtime binary format (major version 7).
// Format: "RIVE" fingerprint, varuint major/minor/fileId, an (empty) property
// table of contents, then a flat stream of objects. Each object is
// varuint typeKey, then (varuint propertyKey, value)* and a terminating 0.
// Ids (parentId, objectId, stateToId, ...) are indices in stream order.

import { FIELD_TYPES } from "./keys.ts";

export type PropValue = number | string | boolean | Uint8Array;
export interface RiveObject {
  typeKey: number;
  props: Array<[number, PropValue]>;
}

class ByteWriter {
  private bytes: number[] = [];

  varUint(value: number): void {
    let v = value >>> 0;
    do {
      let byte = v & 0x7f;
      v >>>= 7;
      if (v !== 0) byte |= 0x80;
      this.bytes.push(byte);
    } while (v !== 0);
  }

  float32(value: number): void {
    const buf = new DataView(new ArrayBuffer(4));
    buf.setFloat32(0, value, true);
    for (let i = 0; i < 4; i++) this.bytes.push(buf.getUint8(i));
  }

  uint32(value: number): void {
    const buf = new DataView(new ArrayBuffer(4));
    buf.setUint32(0, value >>> 0, true);
    for (let i = 0; i < 4; i++) this.bytes.push(buf.getUint8(i));
  }

  string(value: string | Uint8Array): void {
    const encoded = typeof value === "string" ? new TextEncoder().encode(value) : value;
    this.varUint(encoded.length);
    for (const b of encoded) this.bytes.push(b);
  }

  raw(values: number[]): void {
    this.bytes.push(...values);
  }

  toUint8Array(): Uint8Array {
    return Uint8Array.from(this.bytes);
  }
}

export function writeRiv(objects: RiveObject[]): Uint8Array {
  const w = new ByteWriter();
  w.raw([..."RIVE"].map((c) => c.charCodeAt(0)));
  w.varUint(7); // major
  w.varUint(0); // minor
  w.varUint(0); // file id
  w.varUint(0); // empty ToC: every property used is known to the runtime

  for (const obj of objects) {
    w.varUint(obj.typeKey);
    for (const [key, value] of obj.props) {
      const type = FIELD_TYPES[key];
      if (!type) throw new Error(`Unknown field type for property ${key}`);
      w.varUint(key);
      switch (type) {
        case "uint":
          w.varUint(Number(value));
          break;
        case "double":
          w.float32(Number(value));
          break;
        case "color":
          w.uint32(Number(value));
          break;
        case "bool":
          w.raw([value ? 1 : 0]);
          break;
        case "string":
          w.string(value instanceof Uint8Array ? value : String(value));
          break;
      }
    }
    w.varUint(0);
  }
  return w.toUint8Array();
}
