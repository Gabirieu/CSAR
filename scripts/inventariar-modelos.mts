// Inspeciona GLBs locais, mede geometria e texturas e preserva a proveniência.
// Desenvolvido pela FGDeveloper's.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

type Accessor = { count: number; max?: number[] };
type BufferView = { buffer: number; byteOffset?: number; byteLength: number };
type Primitive = { attributes: { POSITION?: number }; indices?: number; mode?: number };
type Gltf = {
  asset: {
    version: string;
    generator?: string;
    extras?: { author?: string; license?: string; source?: string; title?: string };
  };
  accessors?: Accessor[];
  animations?: {
    name?: string;
    channels: unknown[];
    samplers: { input: number }[];
  }[];
  bufferViews?: BufferView[];
  extensionsRequired?: string[];
  images?: { bufferView?: number; mimeType?: string; uri?: string }[];
  meshes?: { primitives: Primitive[] }[];
  skins?: { joints: number[] }[];
};

function sha256(bytes: Buffer) {
  return createHash('sha256').update(bytes).digest('hex');
}

function listModels(path: string): string[] {
  if (!statSync(path).isDirectory()) return path.toLowerCase().endsWith('.glb') ? [path] : [];
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
    const file = join(path, entry.name);
    if (entry.isDirectory()) return listModels(file);
    return entry.isFile() && entry.name.toLowerCase().endsWith('.glb') ? [file] : [];
  });
}

function inspect(file: string) {
  const source = readFileSync(file);
  const hasGlbHeader = source.length >= 20 && source.toString('ascii', 0, 4) === 'glTF'
    && source.readUInt32LE(4) === 2 && source.readUInt32LE(8) === source.length;
  if (!hasGlbHeader) throw new Error(`Cabeçalho GLB inválido em ${file}`);

  const jsonEnd = 20 + source.readUInt32LE(12);
  if (source.readUInt32LE(16) !== 0x4e4f534a || jsonEnd > source.length) {
    throw new Error(`Bloco JSON GLB inválido em ${file}`);
  }
  const gltf = JSON.parse(source.toString('utf8', 20, jsonEnd)) as Gltf;
  if (gltf.asset?.version !== '2.0') throw new Error(`Versão glTF inválida em ${file}`);

  const primitives = gltf.meshes?.flatMap((mesh) => mesh.primitives) ?? [];
  let triangles = 0;
  for (const primitive of primitives) {
    const accessorIndex = primitive.indices ?? primitive.attributes.POSITION;
    const count = accessorIndex === undefined ? 0 : gltf.accessors?.[accessorIndex]?.count ?? 0;
    const mode = primitive.mode ?? 4;
    if (mode === 4) triangles += Math.floor(count / 3);
    else if (mode === 5 || mode === 6) triangles += Math.max(0, count - 2);
  }

  const textures = (gltf.images ?? []).map((image) => {
    const view = image.bufferView === undefined ? undefined : gltf.bufferViews?.[image.bufferView];
    if (view?.buffer !== 0) return { mime: image.mimeType, uri: image.uri };
    const start = jsonEnd + 8 + (view.byteOffset ?? 0);
    const end = start + view.byteLength;
    if (end > source.length) throw new Error(`Textura fora do bloco GLB em ${file}`);
    return { mime: image.mimeType, bytes: view.byteLength, sha256: sha256(source.subarray(start, end)) };
  });

  return {
    file,
    bytes: source.length,
    sha256: sha256(source),
    generator: gltf.asset.generator,
    attribution: gltf.asset.extras ?? {},
    triangles,
    primitives: primitives.length,
    joints: gltf.skins?.map((skin) => skin.joints.length) ?? [],
    requiredExtensions: gltf.extensionsRequired ?? [],
    textures,
    animations: (gltf.animations ?? []).map((animation) => ({
      name: animation.name,
      channels: animation.channels.length,
      durationSeconds: Math.max(0, ...animation.samplers.map(({ input }) =>
        gltf.accessors?.[input]?.max?.[0] ?? 0)),
    })),
  };
}

const paths = process.argv.slice(2);
const files = paths.flatMap(listModels).sort((a, b) => a.localeCompare(b));
if (files.length === 0) throw new Error('Informe o caminho de pelo menos um arquivo ou diretório com GLBs.');
console.log(JSON.stringify(files.map(inspect), null, 2));
