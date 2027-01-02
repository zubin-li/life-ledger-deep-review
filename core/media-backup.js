(function attachMediaBackup(root) {
  "use strict";

  const MAGIC_TEXT = "LIFELEDGERMEDIA1\n";
  const MAGIC = new TextEncoder().encode(MAGIC_TEXT);
  const FORMAT = "life-ledger-media-backup";
  const VERSION = 1;
  const STREAM_CHUNK_BYTES = 64 * 1024;
  const MAX_MANIFEST_BYTES = 10 * 1024 * 1024;
  const MAX_PHOTO_BYTES = 1_200_000;

  function uint32(value) {
    const bytes = new Uint8Array(4);
    new DataView(bytes.buffer).setUint32(0, value, true);
    return bytes;
  }

  async function readExact(source, length) {
    const out = new Uint8Array(length);
    let offset = 0;
    while (offset < length) {
      const part = await source.read(length - offset);
      if (!part || part.byteLength === 0) throw new Error("Unexpected media backup content");
      out.set(part.subarray(0, Math.min(part.byteLength, length - offset)), offset);
      offset += part.byteLength;
      if (offset < length && part.byteLength === 0) throw new Error("Unexpected media backup content");
    }
    return out;
  }

  function validatePhotoMeta(photo, fileSize, offset) {
    const size = Number(photo.size);
    if (!Number.isInteger(size) || size < 1 || size > MAX_PHOTO_BYTES || offset + size > fileSize) {
      throw new Error("Invalid media record");
    }
    return size;
  }

  function validateManifest(manifest) {
    if (manifest?.format !== FORMAT || manifest?.version !== VERSION || !Array.isArray(manifest.photos) || !manifest.backup) {
      throw new Error("Unsupported media backup");
    }
  }

  const isPicture = type => !type || /^(image\/|application\/octet-stream)/i.test(type);

  function photoManifestEntry(photo, size, type) {
    // Nothing the reader would refuse: it would refuse the whole file.
    if (!Number.isInteger(size) || size < 1 || size > MAX_PHOTO_BYTES || !isPicture(photo.contentType)) throw new Error("Invalid media record");
    return {
      id: photo.id,
      backupId: photo.backupId || photo.id,
      date: photo.date,
      contentType: photo.contentType || type || "application/octet-stream",
      size,
      width: photo.width || 0,
      height: photo.height || 0,
      createdAt: photo.createdAt || 0,
    };
  }

  // An expired sign-in answers a photo URL with a login page (200, text/html): that must fail the export, not
  // be packed as a "photo" that never opens again (M2-19).
  async function readPhoto(photo, fetcher) {
    const response = await fetcher(photo.url, { credentials: "same-origin" });
    // The cloud still lists the photo, but its file is gone for good: no content. Nothing else may pass for that.
    if (response.status === 404 && !response.redirected && (await response.json().catch(() => null))?.code === "PHOTO_OBJECT_MISSING") return new Blob();
    if (!response.ok || response.redirected) throw new Error(`Unable to read photo ${photo.id}`);
    const blob = await response.blob();
    if (!isPicture(response.headers?.get?.("content-type") || blob.type)) throw new Error(`Unable to read photo ${photo.id}`);
    return blob;
  }

  // A photo whose url turns out to have no content stays out and is added to `empty`, for the caller to ask about. A
  // caller without `empty` cannot ask (an older page from a cache): it gets an error and no file.
  async function writeBundle(sink, backup, listed, fetcher = fetch, empty) {
    const photoMeta = [], photos = [];
    // An entry brings either `read()` (a Blob) with its `size` known beforehand, or a `url`.
    for (const photo of listed) {
      const { size, type } = photo.read ? photo : await readPhoto(photo, fetcher);
      if (!size && !photo.read && empty) { empty.push(photo); continue; }
      photoMeta.push(photoManifestEntry(photo, size, type));
      photos.push(photo);
    }
    const manifest = {
      format: FORMAT,
      version: VERSION,
      exportedAt: new Date().toISOString(),
      backup,
      photos: photoMeta,
    };
    const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest));
    if (!manifestBytes.length || manifestBytes.length > MAX_MANIFEST_BYTES) throw new Error("Invalid media manifest");
    await sink.write(MAGIC);
    await sink.write(uint32(manifestBytes.length));
    await sink.write(manifestBytes);
    for (let index = 0; index < photos.length; index += 1) {
      const photo = photos[index];
      const blob = photo.read ? await photo.read() : await readPhoto(photo, fetcher);
      try {
        if (blob?.size !== photoMeta[index].size) throw new Error(`Invalid media record for photo ${photo.id}`);
        await copyBlobInChunks(blob, sink);
      } finally {
        // Each photo blob is scoped to one loop iteration so export stays bounded.
      }
    }
  }

  async function copyBlobInChunks(blob, sink) {
    let offset = 0;
    while (offset < blob.size) {
      const slice = blob.slice(offset, offset + STREAM_CHUNK_BYTES);
      const bytes = new Uint8Array(await slice.arrayBuffer());
      await sink.write(bytes);
      offset += bytes.byteLength;
    }
  }

  async function createBundle(backup, photos, fetcher = fetch, empty) {
    const chunks = [];
    await writeBundle({ write: async chunk => chunks.push(chunk) }, backup, photos, fetcher, empty);
    return new Blob(chunks, { type: "application/x-life-ledger-media" });
  }

  async function isBundle(file) {
    if (!(file instanceof Blob) || file.size < MAGIC.length + 4) return false;
    const bytes = new Uint8Array(await file.slice(0, MAGIC.length).arrayBuffer());
    return bytes.every((byte, index) => byte === MAGIC[index]);
  }

  async function parseBundleHeader(source, fileSize) {
    const magic = await readExact(source, MAGIC.length);
    if (!magic.every((byte, index) => byte === MAGIC[index])) throw new Error("Invalid Life Ledger media backup");
    const lengthBytes = await readExact(source, 4);
    const manifestLength = new DataView(lengthBytes.buffer).getUint32(0, true);
    if (!manifestLength || manifestLength > MAX_MANIFEST_BYTES) throw new Error("Invalid media manifest");
    const manifestBytes = await readExact(source, manifestLength);
    const manifest = JSON.parse(new TextDecoder().decode(manifestBytes));
    validateManifest(manifest);
    const headerEnd = MAGIC.length + 4 + manifestLength;
    if (headerEnd > fileSize) throw new Error("Invalid media manifest");
    return { manifest, headerEnd };
  }

  async function parseBundle(file) {
    if (!await isBundle(file)) throw new Error("Invalid Life Ledger media backup");
    const source = {
      offset: 0,
      async read(length) {
        const end = Math.min(file.size, this.offset + length);
        const chunk = new Uint8Array(await file.slice(this.offset, end).arrayBuffer());
        this.offset = end;
        return chunk;
      },
    };
    const { manifest, headerEnd } = await parseBundleHeader(source, file.size);
    let offset = headerEnd;
    const entries = [];
    for (const photo of manifest.photos) {
      const size = validatePhotoMeta(photo, file.size, offset);
      entries.push({ photo, blob: file.slice(offset, offset + size, photo.contentType) });
      offset += size;
    }
    if (offset !== file.size) throw new Error("Unexpected media backup content");
    return { manifest, entries };
  }

  async function parseBundleStream(source, fileSize) {
    const { manifest, headerEnd } = await parseBundleHeader({ read: length => source.read(length) }, fileSize);
    let offset = headerEnd;
    const entries = [];
    for (const photo of manifest.photos) {
      const size = validatePhotoMeta(photo, fileSize, offset);
      offset += size;
      entries.push({
        photo,
        async readBlob() {
          const bytes = await readExact(source, size);
          return new Blob([bytes], { type: photo.contentType || "application/octet-stream" });
        },
      });
    }
    if (offset !== fileSize) throw new Error("Unexpected media backup content");
    return { manifest, entries };
  }

  async function parseBundlePreview(source, fileSize) {
    const { manifest, entries } = await parseBundleStream(source, fileSize);
    // Validate all advertised bytes before the restore can replace any records.
    for (const entry of entries) await entry.readBlob();
    return manifest;
  }

  root.LifeLedgerMediaBackup = {
    NAMES_MISSING: true, // takes `empty`; ui/backup.js exports only with a core that does
    FORMAT,
    MAGIC_TEXT,
    STREAM_CHUNK_BYTES,
    VERSION,
    createBundle,
    writeBundle,
    parseBundle,
    parseBundleStream,
    parseBundlePreview,
    isBundle,
  };
})(window);
